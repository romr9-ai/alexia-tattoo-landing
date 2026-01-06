import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createSupabaseServerClient } from "../../../../lib/supabaseServer";

type ApprovalPayload = {
  applicationId?: string;
  size?: string;
};

const resend = new Resend(process.env.RESEND_API_KEY);

const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

const resolveBaseUrl = () => {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    return siteUrl.replace(/\/+$/, "");
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/\/+$/, "")}`;
  }
  return "http://localhost:3000";
};

const baseUrl = resolveBaseUrl();
const DEPOSIT_LINK = `${baseUrl}/pay`;
const PORTAL_LINK = `${baseUrl}/my-tattoo`;

const renderApprovalEmail = (
  name: string,
  concept?: string,
  bookingCode?: string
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
      Puedes apartar tu lugar en el siguiente enlace:
    </p>
    <p style="margin: 0 0 16px;">
      <a href="${DEPOSIT_LINK}" style="color: #111827; font-weight: 600;">
        Link de pago
      </a>
    </p>
    <p style="margin: 0 0 16px;">
      <a href="${PORTAL_LINK}" style="color: #111827; font-weight: 600;">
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

    const { error: sizeError } = await supabase
      .from("applications")
      .update({ assigned_size: size })
      .eq("id", applicationId);

    if (sizeError) {
      return NextResponse.json(
        { ok: false, error: sizeError.message },
        { status: 500 }
      );
    }

    const { data, error } = await supabase
      .from("applications")
      .update({ status: "approved" })
      .eq("id", applicationId)
      .eq("status", "pending")
      .select("id, client_name, email, tattoo_concept, booking_code");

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

    await resend.emails.send({
      from: "Lidia Ipsum <hola@lidiaipsum.com>",
      to: clientEmail,
      subject: "¡Buenas noticias! Tu idea ha sido aprobada - Lidia Ipsum",
      html: renderApprovalEmail(
        clientName,
        updatedRow.tattoo_concept ?? undefined,
        updatedRow.booking_code ?? undefined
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
