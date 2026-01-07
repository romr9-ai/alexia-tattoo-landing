import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createSupabaseServerClient } from "../../../../lib/supabaseServer";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type ApprovalPayload = {
  applicationId?: string;
  size?: string;
};

const resend = new Resend(process.env.RESEND_API_KEY);

const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

const baseUrl =
  process.env.NODE_ENV === "production"
    ? "https://lidiaipsum.com"
    : "http://localhost:3000";

const PORTAL_LINK = `${baseUrl}/my-tattoo`;

const renderApprovalEmail = (
  name: string,
  concept?: string,
  bookingCode?: string,
  portalLink?: string
) => `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <h2 style="margin: 0 0 12px;">Hola ${name},</h2>
    <p style="margin: 0 0 12px;">
      ¡Buenas noticias! Tu idea${concept ? ` (${concept})` : ""} ha sido aprobada.
      Para asegurar tu espacio en la agenda, es necesario realizar un anticipo de
      $500 MXN (mas un pequeno cargo por servicio de plataforma). Este anticipo se
      descontara del precio total de tu tatuaje el dia de la cita.
    </p>
    <p style="margin: 0 0 12px; font-weight: 600;">
      Tu Clave de Reservación: ${bookingCode ?? "Pendiente"}
    </p>
    <p style="margin: 0 0 12px;">
      Para continuar con tu reservacion ingresa al portal:
    </p>
    <p style="margin: 0 0 16px;">
      <a href="${portalLink ?? PORTAL_LINK}" style="color: #111827; font-weight: 600;">
        Portal de seguimiento
      </a>
    </p>
    <p style="margin: 0;">Con carino,<br />Lidia Ipsum</p>
  </div>
`;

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
    const supabaseAdmin = getSupabaseAdmin();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "No autorizado." },
        { status: 401 }
      );
    }

    if (user.email?.toLowerCase() !== adminEmail) {
      return NextResponse.json(
        { ok: false, error: "Acceso restringido." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as ApprovalPayload;
    const applicationId = body.applicationId?.trim();
    const size = body.size?.trim();

    if (!applicationId) {
      return NextResponse.json(
        { ok: false, error: "applicationId es requerido." },
        { status: 400 }
      );
    }

    if (!size) {
      return NextResponse.json(
        {
          ok: false,
          error: "Debes asignar una medida tecnica antes de aprobar",
        },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("applications")
      .update({ assigned_size: size, status: "approved" })
      .eq("id", applicationId)
      .eq("status", "pending")
      .select("id, client_name, email, tattoo_concept");

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    const updatedRow = Array.isArray(data) ? data[0] : data;

    if (!updatedRow) {
      return NextResponse.json(
        { ok: false, error: "Solicitud no encontrada." },
        { status: 404 }
      );
    }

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
        { ok: false, error: reservationLookupError.message },
        { status: 500 }
      );
    }

    const bookingCode =
      existingReservation?.booking_code ?? (await createReservation());
    const portalLink = `${PORTAL_LINK}?booking_code=${encodeURIComponent(
      bookingCode
    )}&email=${encodeURIComponent(clientEmail)}`;

    await resend.emails.send({
      from: "Lidia Ipsum <hola@lidiaipsum.com>",
      to: clientEmail,
      subject: "¡Buenas noticias! Tu idea ha sido aprobada - Lidia Ipsum",
      html: renderApprovalEmail(
        clientName,
        updatedRow.tattoo_concept ?? undefined,
        bookingCode,
        portalLink
      ),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo aprobar la solicitud.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
