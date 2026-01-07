import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type LookupPayload = {
  email?: string;
  booking_code?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LookupPayload;
    const email = body.email?.trim().toLowerCase();
    const bookingCode = body.booking_code?.trim().toUpperCase();

    if (!email || !bookingCode) {
      return NextResponse.json(
        { ok: false, error: "Email y booking_code son requeridos." },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin
      .from("applications")
      .select("id, client_name, email, status, assigned_size, appointment_booked")
      .eq("email", email)
      .eq("booking_code", bookingCode)
      .single();

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, data });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo consultar la solicitud.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
