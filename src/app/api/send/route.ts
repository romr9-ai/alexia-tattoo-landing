import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";
import {
  SendPayload,
  getSafeErrorMessage,
  getZodErrorMessage,
  sendPayloadSchema,
} from "@/lib/validation";

type FormPayload = {
  client_name?: string;
  email?: string;
  instagram_handle?: string;
  phone_country?: string;
  phone_number?: string;
  tattoo_concept?: string;
  body_zone?: string;
  body_zone_details?: string;
  size_category?: string;
  tattoo_style?: string;
  availability_note?: string;
  chosen_package?: string;
  reference_images?: string[];
};

const resend = new Resend(process.env.RESEND_API_KEY);

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing Supabase environment variables.");
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

const safeValue = (value?: string) => value?.trim() || "No especificado";

const baseUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://www.lidiaipsum.com"
    : "http://localhost:3000");

const defaultPortalLink = `${baseUrl}/my-tattoo`;

const sizeCategoryLabels: Record<string, string> = {
  small_1000: "Piezas pequeñas",
  medium_3000: "Media sesión",
  large_5000: "Sesión completa",
};

const phoneCountryLabels: Record<string, string> = {
  MX: "México",
  US: "Estados Unidos",
};

const translateSizeCategory = (value?: string) =>
  value ? sizeCategoryLabels[value] ?? value : undefined;

const translatePhoneCountry = (value?: string) =>
  value ? phoneCountryLabels[value] ?? value : undefined;

const insertApplication = async (payload: FormPayload) => {
  let insertPayload: Record<string, unknown> = { ...payload };
  const maxAttempts = Object.keys(insertPayload).length + 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const { error } = await supabase
      .from("applications")
      .insert(insertPayload as FormPayload);
    if (!error) {
      return;
    }
    const isMissingColumn =
      "code" in error && typeof error.code === "string" && error.code === "42703";
    if (!isMissingColumn) {
      throw error;
    }
    const missingColumnMatch = /column "([^"]+)"/.exec(error.message ?? "");
    const missingColumn = missingColumnMatch?.[1];
    if (!missingColumn || !(missingColumn in insertPayload)) {
      throw error;
    }
    delete insertPayload[missingColumn];
  }

  throw new Error("No se pudo guardar la solicitud en la base de datos.");
};

const renderClientEmail = (name: string, concept?: string) => `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <h2 style="margin: 0 0 12px;">Hola ${name},</h2>
    <p style="margin: 0 0 12px;">
      Gracias por compartir tu idea con Lidia Ipsum. Hemos recibido tu solicitud${
        concept ? ` sobre: ${safeValue(concept)}` : ""
      } y te responderemos en un plazo de 1 a 3 d&iacute;as h&aacute;biles.
    </p>
    <p style="margin: 0;">
      Mientras tanto, si deseas agregar más detalles puedes contestar este correo.
    </p>
    <p style="margin: 24px 0 0;">Con cariño,<br />Lidia Ipsum</p>
  </div>
`;

const renderApprovalEmail = (portalLink: string, totalPrice: number) => {
  const remainingBalance = totalPrice - 500;

  return `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <p style="margin: 0 0 12px;">
      ¡Hola! He revisado tu propuesta y me encantaría trabajar en ella. Por la
      complejidad y el estilo de tu diseño, el costo total estimado será de
      ${totalPrice} MXN.
    </p>
    <p style="margin: 0 0 8px;">Para asegurar tu lugar en la agenda:</p>
    <ul style="margin: 0 0 12px 18px; padding: 0;">
      <li>Anticipo: Es necesario realizar un pago de $500 MXN (+ comisión de plataforma).</li>
      <li>Transparencia: Estos $500 se descuentan íntegramente de tu total.</li>
      <li>
        Saldo restante: Los ${remainingBalance} MXN restantes se liquidarán el día de tu
        cita, ya sea en efectivo o con tarjeta. El anticipo de $500 se descuenta del
        total final, que se confirma segun el diseño definitivo.
      </li>
    </ul>
    <p style="margin: 0 0 16px;">
      Haz clic en el botón de abajo para realizar tu pago seguro y elegir tu fecha
      en el calendario:
    </p>
    <div style="text-align: center; margin: 0 0 16px;">
      <a
        href="${portalLink}"
        style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 22px; border-radius: 999px;"
      >
        Pagar anticipo y agendar mi cita
      </a>
    </div>
    <p style="margin: 24px 0 0; font-size: 12px; color: #6b7280;">
      Nota: El anticipo asegura el tiempo de diseño y la exclusividad de tu cita,
      por lo que no es reembolsable en caso de inasistencia o cancelación con menos
      de 1 a 3 dias habiles de anticipación.
    </p>
  </div>
`;
};

const renderNeedsInfoEmail = (name: string, note: string) => `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <p style="margin: 0 0 12px;">Hola ${name},</p>
    <p style="margin: 0 0 12px;">
      Gracias por tu solicitud. Para poder cotizar correctamente tu tatuaje,
      necesito un poco mas de informacion:
    </p>
    <p style="margin: 0 0 12px; padding: 12px 16px; background: #f3f4f6; border-radius: 12px;">
      &ldquo;${note}&rdquo;
    </p>
    <p style="margin: 0 0 12px;">
      Puedes responder este correo o volver a enviar tu solicitud con los detalles faltantes.
    </p>
    <p style="margin: 24px 0 0;">Lidia</p>
  </div>
`;

const renderPaymentConfirmedEmail = (
  name: string,
  bookingCode: string,
  portalLink: string
) => `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <h2 style="margin: 0 0 12px;">Hola ${name},</h2>
    <p style="margin: 0 0 12px;">
      Tu anticipo ha sido recibido correctamente. El siguiente paso es seleccionar tu
      fecha en el calendario para confirmar tu cita.
    </p>
    <p style="margin: 0 0 12px; font-weight: 600;">
      Tu clave de reservacion: ${bookingCode}
    </p>
    <p style="margin: 0 0 12px;">
      Entra al portal y elige tu fecha:
    </p>
    <p style="margin: 0 0 16px;">
      <a
        href="${portalLink}"
        style="display: inline-block; background: #3b82f6; color: #ffffff; text-decoration: underline; font-weight: 600; padding: 10px 18px; border-radius: 999px;"
      >
        Ver mi Portal de Seguimiento
      </a>
    </p>
    <p style="margin: 0;">Con carino,<br />Lidia Ipsum</p>
  </div>
`;

const renderRecoveryEmail = (
  name: string,
  bookingCode: string,
  portalLink: string
) => `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <h2 style="margin: 0 0 12px;">Hola ${name},</h2>
    <p style="margin: 0 0 12px;">
      Aqui esta tu codigo de reservacion para volver a tu portal.
    </p>
    <p style="margin: 0 0 12px; font-weight: 600;">
      Tu clave de reservacion: ${bookingCode}
    </p>
    <p style="margin: 0 0 12px;">
      Entra al portal con tu correo para ver tu avance:
    </p>
    <p style="margin: 0 0 16px;">
      <a
        href="${portalLink}"
        style="display: inline-block; background: #3b82f6; color: #ffffff; text-decoration: underline; font-weight: 600; padding: 10px 18px; border-radius: 999px;"
      >
        Ver mi Portal de Seguimiento
      </a>
    </p>
    <p style="margin: 0;">Con carino,<br />Lidia Ipsum</p>
  </div>
`;

const renderLidiaEmail = (data: FormPayload) => {
  const phoneCountry = translatePhoneCountry(data.phone_country);
  const phoneValue = data.phone_number
    ? `${phoneCountry ? `${phoneCountry} ` : ""}${data.phone_number}`
    : undefined;
  const sizeCategory = translateSizeCategory(data.size_category);

  return `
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
        <td style="padding: 6px 0;">${safeValue(phoneValue)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Zona</td>
        <td style="padding: 6px 0;">${safeValue(data.body_zone)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Detalle zona</td>
        <td style="padding: 6px 0;">${safeValue(data.body_zone_details)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-weight: 600;">Tamaño</td>
        <td style="padding: 6px 0;">${safeValue(sizeCategory)}</td>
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
                  .map(
                    (url) =>
                      `<div style="margin-bottom: 8px;"><img src="${url}" width="200" alt="Referencia" /></div>`
                  )
                  .join("")
              : "No especificado"
          }
        </td>
      </tr>
    </table>
  </div>
`;
};

export async function POST(request: Request) {
  try {
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { ok: false, error: "Falta RESEND_API_KEY en el entorno." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const payload = sendPayloadSchema.safeParse(body);

    if (!payload.success) {
      return NextResponse.json(
        { ok: false, error: getZodErrorMessage(payload.error) },
        { status: 400 }
      );
    }

    const data: SendPayload = payload.data;
    const type = data.type ?? "application_received";
    const clientName = safeValue(data.client_name);
    const clientEmail = data.email;

    if (type === "application_received") {
      const applicationPayload: FormPayload = {
        client_name: data.client_name,
        email: data.email,
        instagram_handle: data.instagram_handle,
        phone_country: data.phone_country,
        phone_number: data.phone_number,
        tattoo_concept: data.tattoo_concept,
        body_zone: data.body_zone,
        body_zone_details: data.body_zone_details,
        size_category: data.size_category,
        tattoo_style: data.tattoo_style,
        availability_note: data.availability_note,
        chosen_package: data.chosen_package,
        reference_images: data.reference_images,
      };

      await insertApplication(applicationPayload);

      await resend.emails.send({
        from: "Lidia Ipsum <hola@lidiaipsum.com>",
        to: clientEmail,
        subject: "Tu solicitud ha sido recibida - Lidia Ipsum",
        html: renderClientEmail(clientName, data.tattoo_concept),
      });

      await resend.emails.send({
        from: "Lidia Ipsum <hola@lidiaipsum.com>",
        to: "hola@lidiaipsum.com",
        subject: `NUEVA SOLICITUD: ${clientName}`,
        html: renderLidiaEmail(data),
        replyTo: clientEmail,
      });
    } else if (type === "application_approved") {
      const bookingCode = data.booking_code?.trim().toUpperCase();
      if (!bookingCode) {
        return NextResponse.json(
          { ok: false, error: "booking_code es requerido." },
          { status: 400 }
        );
      }
      const totalPrice = data.total_price;
      if (!totalPrice) {
        return NextResponse.json(
          { ok: false, error: "total_price es requerido." },
          { status: 400 }
        );
      }
      const portalLink =
        data.portal_link?.trim() ||
        `${defaultPortalLink}?booking_code=${encodeURIComponent(
          bookingCode
        )}&email=${encodeURIComponent(clientEmail)}`;

      await resend.emails.send({
        from: "Lidia Ipsum <hola@lidiaipsum.com>",
        to: clientEmail,
        subject: "¡Tu propuesta ha sido aprobada! 🖤 Pasos para agendar tu cita",
        html: renderApprovalEmail(portalLink, totalPrice),
      });
    } else if (type === "application_needs_info") {
      const infoNote = data.info_request_note?.trim();
      if (!infoNote) {
        return NextResponse.json(
          { ok: false, error: "info_request_note es requerido." },
          { status: 400 }
        );
      }

      await resend.emails.send({
        from: "Lidia Ipsum <hola@lidiaipsum.com>",
        to: clientEmail,
        subject: "Necesitamos un poco mas de informacion sobre tu tatuaje",
        html: renderNeedsInfoEmail(clientName, infoNote),
      });
    } else if (type === "payment_confirmed") {
      const bookingCode = data.booking_code?.trim().toUpperCase();
      if (!bookingCode) {
        return NextResponse.json(
          { ok: false, error: "booking_code es requerido." },
          { status: 400 }
        );
      }
      const portalLink =
        data.portal_link?.trim() ||
        `${defaultPortalLink}?booking_code=${encodeURIComponent(
          bookingCode
        )}&email=${encodeURIComponent(clientEmail)}`;

      await resend.emails.send({
        from: "Lidia Ipsum <hola@lidiaipsum.com>",
        to: clientEmail,
        subject: "Pago confirmado - Lidia Ipsum",
        html: renderPaymentConfirmedEmail(clientName, bookingCode, portalLink),
      });
    } else if (type === "booking_code_recovery") {
      const bookingCode = data.booking_code?.trim().toUpperCase();
      if (!bookingCode) {
        return NextResponse.json(
          { ok: false, error: "booking_code es requerido." },
          { status: 400 }
        );
      }
      const portalLink =
        data.portal_link?.trim() ||
        `${defaultPortalLink}?booking_code=${encodeURIComponent(
          bookingCode
        )}&email=${encodeURIComponent(clientEmail)}`;

      await resend.emails.send({
        from: "Lidia Ipsum <hola@lidiaipsum.com>",
        to: clientEmail,
        subject: "Recupera tu codigo de reservacion - Lidia Ipsum",
        html: renderRecoveryEmail(clientName, bookingCode, portalLink),
      });
    } else {
      return NextResponse.json(
        { ok: false, error: "Tipo de envio no soportado." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error enviando solicitud de tatuaje:", error);
    return NextResponse.json(
      {
        ok: false,
        error: getSafeErrorMessage(error, "No se pudo enviar el correo."),
      },
      { status: 500 }
    );
  }
}
