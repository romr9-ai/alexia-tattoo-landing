import { NextResponse } from "next/server";
import { Resend } from "resend";

type FormPayload = {
  client_name?: string;
  email?: string;
  instagram_handle?: string;
  phone_country?: string;
  phone_number?: string;
  tattoo_concept?: string;
  body_zone?: string;
  size_category?: string;
  tattoo_style?: string;
  availability_note?: string;
  chosen_package?: string;
  reference_images?: string[];
};

const resend = new Resend(process.env.RESEND_API_KEY);

const safeValue = (value?: string) => value?.trim() || "No especificado";

const renderClientEmail = (name: string) => `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <h2 style="margin: 0 0 12px;">Hola ${name},</h2>
    <p style="margin: 0 0 12px;">
      Gracias por compartir tu idea con Lidia Ipsum. Tu solicitud ha sido recibida y
      estaremos respondiendo en un plazo de 1 a 3 días hábiles.
    </p>
    <p style="margin: 0;">
      Mientras tanto, si deseas agregar más detalles puedes contestar este correo.
    </p>
    <p style="margin: 24px 0 0;">Con cariño,<br />Lidia Ipsum</p>
  </div>
`;

const renderLidiaEmail = (data: FormPayload) => `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <h2 style="margin: 0 0 16px;">Nueva solicitud de tatuaje</h2>
    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Nombre</td>
        <td style="padding: 6px 0;">${safeValue(data.client_name)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Email</td>
        <td style="padding: 6px 0;">${safeValue(data.email)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Instagram</td>
        <td style="padding: 6px 0;">${safeValue(data.instagram_handle)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Teléfono</td>
        <td style="padding: 6px 0;">${safeValue(
          data.phone_country && data.phone_number
            ? `${data.phone_country} ${data.phone_number}`
            : data.phone_number
        )}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Zona</td>
        <td style="padding: 6px 0;">${safeValue(data.body_zone)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Tamaño</td>
        <td style="padding: 6px 0;">${safeValue(data.size_category)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Estilo</td>
        <td style="padding: 6px 0;">${safeValue(data.tattoo_style)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Idea</td>
        <td style="padding: 6px 0;">${safeValue(data.tattoo_concept)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Disponibilidad</td>
        <td style="padding: 6px 0;">${safeValue(data.availability_note)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Paquete</td>
        <td style="padding: 6px 0;">${safeValue(data.chosen_package)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Referencias</td>
        <td style="padding: 6px 0;">
          ${
            data.reference_images?.length
              ? data.reference_images
                  .map((url) => `<div><a href="${url}">${url}</a></div>`)
                  .join("")
              : "No especificado"
          }
        </td>
      </tr>
    </table>
  </div>
`;

export async function POST(request: Request) {
  try {
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { ok: false, error: "Falta RESEND_API_KEY en el entorno." },
        { status: 500 }
      );
    }

    const data = (await request.json()) as FormPayload;
    const clientName = safeValue(data.client_name);
    const clientEmail = data.email?.trim();

    if (!clientEmail) {
      return NextResponse.json(
        { ok: false, error: "Email del cliente es requerido." },
        { status: 400 }
      );
    }

    await resend.emails.send({
      from: "Lidia Ipsum <hola@lidiaipsum.com>",
      to: clientEmail,
      subject: "Tu solicitud ha sido recibida - Lidia Ipsum",
      html: renderClientEmail(clientName),
    });

    await resend.emails.send({
      from: "Lidia Ipsum <hola@lidiaipsum.com>",
      to: "hola@lidiaipsum.com",
      subject: `NUEVA SOLICITUD: ${clientName}`,
      html: renderLidiaEmail(data),
      replyTo: clientEmail,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo enviar el correo.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
