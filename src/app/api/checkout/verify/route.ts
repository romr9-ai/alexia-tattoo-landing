import Stripe from "stripe";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  checkoutVerifySchema,
  getSafeErrorMessage,
  getZodErrorMessage,
} from "@/lib/validation";

export const runtime = "nodejs";

const requireEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const payload = checkoutVerifySchema.safeParse({
      session_id: searchParams.get("session_id") ?? "",
    });

    if (!payload.success) {
      return NextResponse.json(
        { ok: false, error: getZodErrorMessage(payload.error) },
        { status: 400 }
      );
    }

    const { session_id: sessionId } = payload.data;

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin
      .from("reservations")
      .select("id, status, booking_code, stripe_session_id, application_id")
      .eq("stripe_session_id", sessionId)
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

    let reservation = data;

    if (reservation.status !== "paid") {
      const stripeSecretKey = requireEnv("STRIPE_SECRET_KEY").trim();
      const stripe = new Stripe(stripeSecretKey);
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      const isPaid =
        session.payment_status === "paid" || session.status === "complete";

      if (isPaid) {
        const paymentIntentId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : undefined;
        const customerId =
          typeof session.customer === "string" ? session.customer : undefined;

        const { data: updatedReservation, error: updateError } =
          await supabaseAdmin
            .from("reservations")
            .update({
              status: "paid",
              stripe_session_id: session.id,
              stripe_payment_intent_id: paymentIntentId,
              stripe_customer_id: customerId,
            })
            .eq("id", reservation.id)
            .select("id, status, booking_code, stripe_session_id, application_id")
            .maybeSingle();

        if (updateError || !updatedReservation) {
          return NextResponse.json(
            {
              ok: false,
              error: getSafeErrorMessage(updateError, "No se pudo actualizar."),
            },
            { status: 500 }
          );
        }

        reservation = updatedReservation;

        if (reservation.application_id) {
          await supabaseAdmin
            .from("applications")
            .update({ status: "paid" })
            .eq("id", reservation.application_id)
            .eq("status", "approved");
        }
      }
    }

    return NextResponse.json({
      ok: true,
      data: {
        id: reservation.id,
        status: reservation.status,
        booking_code: reservation.booking_code,
        stripe_session_id: reservation.stripe_session_id,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: getSafeErrorMessage(error, "No se pudo verificar el pago."),
      },
      { status: 500 }
    );
  }
}
