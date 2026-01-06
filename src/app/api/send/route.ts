import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";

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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing Supabase environment variables.");
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

const safeValue = (value?: string) => value?.trim() || "No especificado";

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

const generateBookingCode = () => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

const insertApplication = async (payload: FormPayload) => {
  const maxAttempts = 5;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const bookingCode = generateBookingCode();
    const { error } = await supabase.from("applications").insert({
      ...payload,
      booking_code: bookingCode,
    });

    if (!error) {
      return bookingCode;
    }

    const isDuplicate =
      "code" in error && error.code === "23505"
        ? true
        : error.message.toLowerCase().includes("duplicate");

    if (!isDuplicate) {
      throw error;
    }
  }

  throw new Error("No se pudo generar un booking_code unico.");
};

const renderClientEmail = (name: string, concept?: string) => `
  <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
    <h2 style="margin: 0 0 12px;">Hola ${name},</h2>
    <p style="margin: 0 0 12px;">
      Gracias por compartir tu idea con Lidia Ipsum. Tu solicitud ha sido recibida y
      estaremos respondiendo en un plazo de 1 a 3 días hábiles.
    </p>
    <p style="margin: 0 0 12px;">
      Hemos recibido tu solicitud para: ${safeValue(concept)}.
    </p>
    <p style="margin: 0;">
      Mientras tanto, si deseas agregar más detalles puedes contestar este correo.
    </p>
    <p style="margin: 24px 0 0;">Con cariño,<br />Lidia Ipsum</p>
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

    const data = (await request.json()) as FormPayload;
    const clientName = safeValue(data.client_name);
    const clientEmail = data.email?.trim();

    if (!clientEmail) {
      return NextResponse.json(
        { ok: false, error: "Email del cliente es requerido." },
        { status: 400 }
      );
    }

    await insertApplication(data);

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

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo enviar el correo.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
