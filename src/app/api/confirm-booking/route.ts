import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  confirmBookingPayloadSchema,
  getSafeErrorMessage,
  getZodErrorMessage,
} from "@/lib/validation";

const normalizeOptional = (value?: string | null) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const queryEmail = url.searchParams.get("email");
    const queryCode = url.searchParams.get("booking_code");
    const body = await request.json().catch(() => ({}));
    const payload = confirmBookingPayloadSchema.safeParse({
      email: body.email ?? queryEmail ?? "",
      booking_code: body.booking_code ?? queryCode ?? "",
      calendly_event_uri: normalizeOptional(body.calendly_event_uri),
      calendly_invitee_uri: normalizeOptional(body.calendly_invitee_uri),
    });

    if (!payload.success) {
      return NextResponse.json(
        { ok: false, error: getZodErrorMessage(payload.error) },
        { status: 400 }
      );
    }

    const { email, booking_code: bookingCode, calendly_event_uri, calendly_invitee_uri } =
      payload.data;

    const supabaseAdmin = getSupabaseAdmin();
    const { data: reservation, error: lookupError } = await supabaseAdmin
      .from("reservations")
      .select("id, status, used_at, applications (email)")
      .eq("booking_code", bookingCode)
      .maybeSingle();

    if (lookupError || !reservation) {
      return NextResponse.json(
        {
          ok: false,
          error: getSafeErrorMessage(lookupError, "Reserva no encontrada."),
        },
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
        calendly_event_uri: calendly_event_uri ?? null,
        calendly_invitee_uri: calendly_invitee_uri ?? null,
        scheduled_at: new Date().toISOString(),
      })
      .eq("id", reservation.id)
      .eq("status", "paid")
      .is("used_at", null)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: getSafeErrorMessage(error, "No se pudo confirmar la cita."),
        },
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
    return NextResponse.json(
      {
        ok: false,
        error: getSafeErrorMessage(error, "No se pudo confirmar la cita."),
      },
      { status: 500 }
    );
  }
}
