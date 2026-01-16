import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabaseServer";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  approvePayloadSchema,
  getSafeErrorMessage,
  getZodErrorMessage,
} from "@/lib/validation";

const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

const normalizeBaseUrl = (value?: string) => {
  if (!value) {
    return value;
  }
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) {
    return trimmed;
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const defaultBaseUrl =
  process.env.NODE_ENV === "production"
    ? "https://www.lidiaipsum.com"
    : "http://localhost:3000";

const getBaseUrl = () => {
  const normalized = normalizeBaseUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (!normalized) {
    return defaultBaseUrl;
  }
  try {
    const url = new URL(normalized);
    if (!url.hostname.endsWith("lidiaipsum.com")) {
      return defaultBaseUrl;
    }
    return normalized;
  } catch {
    return defaultBaseUrl;
  }
};

const baseUrl = getBaseUrl();

const PORTAL_LINK = `${baseUrl}/my-tattoo`;

const sendEmail = async (
  payload: {
    type: "application_approved";
    client_name: string;
    email: string;
    booking_code: string;
    portal_link: string;
    total_price: number;
  },
  origin: string
) => {
  const sendUrl = new URL("/api/send", origin).toString();
  const response = await fetch(sendUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(
      "Approval email send failed:",
      response.status,
      errorBody,
      "url:",
      sendUrl
    );
    throw new Error(`Error ${response.status} enviando correo: ${errorBody}`);
  }
};

export async function POST(request: Request) {
  try {
    if (!adminEmail) {
      return NextResponse.json(
        { ok: false, error: "ADMIN_EMAIL no esta configurado." },
        { status: 500 }
      );
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { ok: false, error: "Falta RESEND_API_KEY en el entorno." },
        { status: 500 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || user.email?.toLowerCase() !== adminEmail) {
      return NextResponse.json(
        { ok: false, error: "No autorizado." },
        { status: 401 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const body = await request.json();
    const payload = approvePayloadSchema.safeParse(body);

    if (!payload.success) {
      return NextResponse.json(
        { ok: false, error: getZodErrorMessage(payload.error) },
        { status: 400 }
      );
    }

    const { applicationId, size, total_price } = payload.data;
    const quotedAt = new Date().toISOString();

    console.log("[ApproveApplication] payload", {
      applicationId,
      total_price,
      size,
    });

    let { data, error } = await supabaseAdmin
      .from("applications")
      .update({
        assigned_size: size,
        status: "approved",
        total_price,
        quoted_price: total_price,
        quoted_at: quotedAt,
      })
      .eq("id", applicationId)
      .eq("status", "pending")
      .select("id, status, client_name, email, tattoo_concept");

    if (error && "code" in error && error.code === "42703") {
      ({ data, error } = await supabaseAdmin
        .from("applications")
        .update({
          assigned_size: size,
          status: "approved",
          quoted_price: total_price,
          quoted_at: quotedAt,
        })
        .eq("id", applicationId)
        .eq("status", "pending")
        .select("id, client_name, email, tattoo_concept"));
    }

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: getSafeErrorMessage(error, "No se pudo aprobar la solicitud."),
        },
        { status: 500 }
      );
    }

    let updatedRow = Array.isArray(data) ? data[0] : data;

    if (!updatedRow) {
      const { data: existingApplication, error: lookupError } = await supabaseAdmin
        .from("applications")
        .select("id, status, client_name, email, tattoo_concept")
        .eq("id", applicationId)
        .maybeSingle();

      if (lookupError) {
        return NextResponse.json(
          {
            ok: false,
            error: getSafeErrorMessage(lookupError, "Solicitud no encontrada."),
          },
          { status: 500 }
        );
      }

      if (!existingApplication) {
        return NextResponse.json(
          { ok: false, error: "Solicitud no encontrada." },
          { status: 404 }
        );
      }

      if (existingApplication.status !== "approved") {
        return NextResponse.json(
          { ok: false, error: "Solicitud ya fue procesada." },
          { status: 409 }
        );
      }

      updatedRow = existingApplication;
    }

    console.log("[ApproveApplication] update result", {
      applicationId,
      status: updatedRow?.status ?? null,
      total_price,
      quoted_at: quotedAt,
    });

    const clientEmail = updatedRow.email?.trim();
    if (!clientEmail) {
      return NextResponse.json(
        { ok: false, error: "Email del cliente no encontrado." },
        { status: 400 }
      );
    }

    const clientName = updatedRow.client_name?.trim() || "Hola";

    const generateBookingCode = () => {
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      let code = "";
      for (let i = 0; i < 6; i += 1) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }
      return code;
    };

    const createReservation = async () => {
      const maxAttempts = 5;

      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        const bookingCode = generateBookingCode();
        const { data: reservation, error: reservationError } =
          await supabaseAdmin
            .from("reservations")
            .insert({
              application_id: updatedRow.id,
              booking_code: bookingCode,
              status: "pending",
            })
            .select("booking_code")
            .single();

        if (!reservationError && reservation) {
          return reservation.booking_code as string;
        }

        const isDuplicate =
          reservationError &&
          "code" in reservationError &&
          reservationError.code === "23505";

        if (!isDuplicate) {
          if (reservationError) {
            console.error(
              "Reservation insert failed:",
              reservationError.code ?? "unknown",
              reservationError.message ?? "unknown error"
            );
          }
          throw reservationError;
        }
      }

      throw new Error("No se pudo generar un booking_code unico.");
    };

    const { data: existingReservation, error: reservationLookupError } =
      await supabaseAdmin
        .from("reservations")
        .select("booking_code")
        .eq("application_id", updatedRow.id)
        .maybeSingle();

    if (reservationLookupError) {
      return NextResponse.json(
        {
          ok: false,
          error: getSafeErrorMessage(
            reservationLookupError,
            "No se pudo generar el booking_code."
          ),
        },
        { status: 500 }
      );
    }

    const bookingCode =
      existingReservation?.booking_code ?? (await createReservation());
    const portalLink = `${PORTAL_LINK}?booking_code=${encodeURIComponent(
      bookingCode
    )}&email=${encodeURIComponent(clientEmail)}`;

    const origin = new URL(request.url).origin;
    await sendEmail(
      {
        type: "application_approved",
        client_name: clientName,
        email: clientEmail,
        booking_code: bookingCode,
        portal_link: portalLink,
        total_price,
      },
      origin
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Approve application failed:", message);
    return NextResponse.json(
      {
        ok: false,
        error: getSafeErrorMessage(error, "No se pudo aprobar la solicitud."),
      },
      { status: 500 }
    );
  }
}
