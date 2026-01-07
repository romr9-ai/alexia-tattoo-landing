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
      .from("reservations")
      .select(
        "id, booking_code, status, scheduled_at, used_at, stripe_session_id, applications (id, client_name, email, status, assigned_size)"
      )
      .eq("booking_code", bookingCode)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, error: error?.message ?? "Reserva no encontrada." },
        { status: 404 }
      );
    }

    const application = Array.isArray(data.applications)
      ? data.applications[0]
      : data.applications;

    if (!application || application.email?.toLowerCase() !== email) {
      return NextResponse.json(
        { ok: false, error: "Email o booking_code invalidos." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      data: {
        application,
        reservation: {
          id: data.id,
          booking_code: data.booking_code,
          status: data.status,
          scheduled_at: data.scheduled_at,
          used_at: data.used_at,
          stripe_session_id: data.stripe_session_id,
        },
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo consultar la solicitud.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
