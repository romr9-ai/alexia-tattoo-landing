import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("session_id")?.trim();

    if (!sessionId) {
      return NextResponse.json(
        { ok: false, error: "session_id es requerido." },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin
      .from("reservations")
      .select("id, status, booking_code, stripe_session_id")
      .eq("stripe_session_id", sessionId)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, error: error?.message ?? "Reserva no encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      data: {
        id: data.id,
        status: data.status,
        booking_code: data.booking_code,
        stripe_session_id: data.stripe_session_id,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo verificar el pago.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
