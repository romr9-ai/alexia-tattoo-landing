import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type ConfirmPayload = {
  email?: string;
  booking_code?: string;
  calendly_event_uri?: string;
  calendly_invitee_uri?: string;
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

    const supabaseAdmin = getSupabaseAdmin();
    const { data: reservation, error: lookupError } = await supabaseAdmin
      .from("reservations")
      .select("id, status, used_at, applications (email)")
      .eq("booking_code", bookingCode)
      .maybeSingle();

    if (lookupError || !reservation) {
      return NextResponse.json(
        { ok: false, error: lookupError?.message ?? "Reserva no encontrada." },
        { status: 404 }
      );
    }

    const application = Array.isArray(reservation.applications)
      ? reservation.applications[0]
      : reservation.applications;

    if (!application || application.email?.toLowerCase() !== email) {
      return NextResponse.json(
        { ok: false, error: "Email o booking_code invalidos." },
        { status: 404 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("reservations")
      .update({
        status: "scheduled",
        used_at: new Date().toISOString(),
        calendly_event_uri: body.calendly_event_uri?.trim() || null,
        calendly_invitee_uri: body.calendly_invitee_uri?.trim() || null,
        scheduled_at: new Date().toISOString(),
      })
      .eq("id", reservation.id)
      .eq("status", "paid")
      .is("used_at", null)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { ok: false, error: "Reserva ya utilizada o no pagada." },
        { status: 409 }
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
