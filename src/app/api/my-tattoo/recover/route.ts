import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type RecoverPayload = {
  email?: string;
};

const baseUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://www.lidiaipsum.com"
    : "http://localhost:3000");

const sendEmail = async (payload: {
  type: "booking_code_recovery";
  client_name: string;
  email: string;
  booking_code: string;
  portal_link: string;
}) => {
  const response = await fetch(`${baseUrl}/api/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Error ${response.status} enviando correo: ${errorBody}`);
  }
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RecoverPayload;
    const email = body.email?.trim().toLowerCase();

    if (!email) {
      return NextResponse.json(
        { ok: false, error: "Email es requerido." },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: application, error: applicationError } = await supabaseAdmin
      .from("applications")
      .select("id, email, client_name")
      .eq("email", email)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (applicationError || !application) {
      return NextResponse.json(
        { ok: false, error: "No encontramos una solicitud con ese correo." },
        { status: 404 }
      );
    }

    const { data: reservation, error: reservationError } = await supabaseAdmin
      .from("reservations")
      .select("booking_code")
      .eq("application_id", application.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (reservationError || !reservation?.booking_code) {
      return NextResponse.json(
        { ok: false, error: "No encontramos un codigo de reservacion." },
        { status: 404 }
      );
    }

    const bookingCode = reservation.booking_code.trim().toUpperCase();
    const clientEmail = application.email?.trim().toLowerCase() || email;
    const portalLink = `${baseUrl}/my-tattoo?booking_code=${encodeURIComponent(
      bookingCode
    )}&email=${encodeURIComponent(clientEmail)}`;

    await sendEmail({
      type: "booking_code_recovery",
      client_name: application.client_name?.trim() || "Hola",
      email: clientEmail,
      booking_code: bookingCode,
      portal_link: portalLink,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo recuperar el codigo.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
