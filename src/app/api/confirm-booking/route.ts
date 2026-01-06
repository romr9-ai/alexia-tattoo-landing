import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabaseServer";

type ConfirmPayload = {
  email?: string;
  booking_code?: string;
};

const normalize = (value?: string | null) => value?.trim() ?? "";

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const queryEmail = url.searchParams.get("email");
    const queryCode = url.searchParams.get("booking_code");
    const body = (await request.json().catch(() => ({}))) as ConfirmPayload;

    const email = normalize(body.email ?? queryEmail).toLowerCase();
    const bookingCode = normalize(body.booking_code ?? queryCode).toUpperCase();

    if (!email || !bookingCode) {
      return NextResponse.json(
        { ok: false, error: "Email y booking_code son requeridos." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("applications")
      .update({ appointment_booked: true })
      .eq("email", email)
      .eq("booking_code", bookingCode);

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo confirmar la cita.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
