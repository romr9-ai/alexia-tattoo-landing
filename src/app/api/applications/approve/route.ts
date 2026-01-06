import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createSupabaseServerClient } from "../../../../lib/supabaseServer";

type ApprovalPayload = {
  applicationId?: string;
};

const resend = new Resend(process.env.RESEND_API_KEY);

const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

const renderApprovalEmail = (name: string, concept?: string) => `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <h2 style="margin: 0 0 12px;">Hola ${name},</h2>
    <p style="margin: 0 0 12px;">
      ¡Buenas noticias! Tu idea${concept ? ` (${concept})` : ""} ha sido aprobada.
    </p>
    <p style="margin: 0 0 12px;">
      En breve te compartire las instrucciones para el deposito. Mientras tanto,
      puedes apartar tu lugar en el siguiente enlace:
    </p>
    <p style="margin: 0 0 16px;">
      <a href="https://pago-placeholder.lidiaipsum.com" style="color: #111827; font-weight: 600;">
        Link de pago (placeholder)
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

    if (!applicationId) {
      return NextResponse.json(
        { ok: false, error: "applicationId es requerido." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("applications")
      .update({ status: "approved" })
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

    await resend.emails.send({
      from: "Lidia Ipsum <hola@lidiaipsum.com>",
      to: clientEmail,
      subject: "¡Buenas noticias! Tu idea ha sido aprobada - Lidia Ipsum",
      html: renderApprovalEmail(clientName, updatedRow.tattoo_concept ?? undefined),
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
