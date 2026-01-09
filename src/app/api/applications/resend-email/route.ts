import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabaseServer";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  getSafeErrorMessage,
  getZodErrorMessage,
  resendApprovalPayloadSchema,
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
      "Resend approval email failed:",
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

    const body = await request.json();
    const payload = resendApprovalPayloadSchema.safeParse(body);

    if (!payload.success) {
      return NextResponse.json(
        { ok: false, error: getZodErrorMessage(payload.error) },
        { status: 400 }
      );
    }

    const { applicationId } = payload.data;
    const supabaseAdmin = getSupabaseAdmin();

    const { data: application, error: applicationError } = await supabaseAdmin
      .from("applications")
      .select("id, status, client_name, email, total_price")
      .eq("id", applicationId)
      .maybeSingle();

    if (applicationError) {
      console.error("Resend lookup failed:", applicationError);
      return NextResponse.json(
        {
          ok: false,
          error: getSafeErrorMessage(applicationError, "Solicitud no encontrada."),
        },
        { status: 500 }
      );
    }

    if (!application) {
      return NextResponse.json(
        { ok: false, error: "Solicitud no encontrada." },
        { status: 404 }
      );
    }

    if (application.status !== "approved") {
      return NextResponse.json(
        { ok: false, error: "Solicitud no aprobada." },
        { status: 409 }
      );
    }

    const clientEmail = application.email?.trim();
    if (!clientEmail) {
      return NextResponse.json(
        { ok: false, error: "Email del cliente no encontrado." },
        { status: 400 }
      );
    }

    const totalPrice = application.total_price;
    if (!totalPrice) {
      return NextResponse.json(
        { ok: false, error: "total_price no encontrado para la solicitud." },
        { status: 400 }
      );
    }

    const { data: reservation, error: reservationError } = await supabaseAdmin
      .from("reservations")
      .select("booking_code")
      .eq("application_id", application.id)
      .maybeSingle();

    if (reservationError) {
      console.error("Resend reservation lookup failed:", reservationError);
      return NextResponse.json(
        {
          ok: false,
          error: getSafeErrorMessage(
            reservationError,
            "No se pudo obtener la reservacion."
          ),
        },
        { status: 500 }
      );
    }

    if (!reservation?.booking_code) {
      return NextResponse.json(
        { ok: false, error: "Reserva asociada no encontrada." },
        { status: 404 }
      );
    }

    const portalLink = `${PORTAL_LINK}?booking_code=${encodeURIComponent(
      reservation.booking_code
    )}&email=${encodeURIComponent(clientEmail)}`;
    const clientName = application.client_name?.trim() || "Hola";
    const origin = new URL(request.url).origin;

    await sendEmail(
      {
        type: "application_approved",
        client_name: clientName,
        email: clientEmail,
        booking_code: reservation.booking_code,
        portal_link: portalLink,
        total_price: totalPrice,
      },
      origin
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Resend approval failed:", message);
    return NextResponse.json(
      {
        ok: false,
        error: getSafeErrorMessage(error, "No se pudo reenviar el correo."),
      },
      { status: 500 }
    );
  }
}
