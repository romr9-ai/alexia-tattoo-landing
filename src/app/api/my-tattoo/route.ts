import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  getSafeErrorMessage,
  getZodErrorMessage,
  myTattooLookupSchema,
} from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const payload = myTattooLookupSchema.safeParse(body);

    if (!payload.success) {
      return NextResponse.json(
        { ok: false, error: getZodErrorMessage(payload.error) },
        { status: 400 }
      );
    }

    const { email, booking_code: bookingCode } = payload.data;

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
        {
          ok: false,
          error: getSafeErrorMessage(error, "Reserva no encontrada."),
        },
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
    return NextResponse.json(
      {
        ok: false,
        error: getSafeErrorMessage(
          error,
          "No se pudo consultar la solicitud."
        ),
      },
      { status: 500 }
    );
  }
}
