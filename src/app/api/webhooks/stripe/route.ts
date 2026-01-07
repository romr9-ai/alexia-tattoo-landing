import Stripe from "stripe";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

const requireEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
};

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ ok: false, error: "Missing signature." }, { status: 400 });
  }

  const stripeSecretKey = requireEnv("STRIPE_SECRET_KEY").trim();
  const stripeWebhookSecret = requireEnv("STRIPE_WEBHOOK_SECRET").trim();
  const stripe = new Stripe(stripeSecretKey);

  const payload = Buffer.from(await request.arrayBuffer());

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, stripeWebhookSecret);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid signature.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const clientReferenceId = session.client_reference_id?.trim();
    const sessionId = session.id;
    const paymentIntentId =
      typeof session.payment_intent === "string" ? session.payment_intent : undefined;
    const bookingCode = session.metadata?.booking_code?.trim().toUpperCase();

    const supabaseAdmin = getSupabaseAdmin();

    const updateReservation = async () => {
      if (clientReferenceId) {
        return supabaseAdmin
          .from("reservations")
          .update({
            status: "paid",
            stripe_session_id: sessionId,
            stripe_payment_intent_id: paymentIntentId,
            stripe_customer_id:
              typeof session.customer === "string" ? session.customer : undefined,
          })
          .eq("id", clientReferenceId)
          .in("status", ["pending", "checkout_created"])
          .select("id, application_id");
      }

      if (bookingCode) {
        return supabaseAdmin
          .from("reservations")
          .update({
            status: "paid",
            stripe_session_id: sessionId,
            stripe_payment_intent_id: paymentIntentId,
            stripe_customer_id:
              typeof session.customer === "string" ? session.customer : undefined,
          })
          .eq("booking_code", bookingCode)
          .in("status", ["pending", "checkout_created"])
          .select("id, application_id");
      }

      return supabaseAdmin
        .from("reservations")
        .update({
          status: "paid",
          stripe_session_id: sessionId,
          stripe_payment_intent_id: paymentIntentId,
          stripe_customer_id:
            typeof session.customer === "string" ? session.customer : undefined,
        })
        .eq("stripe_session_id", sessionId)
        .in("status", ["pending", "checkout_created"])
        .select("id, application_id");
    };

    const { data, error } = await updateReservation();

    if (error) {
      console.error("Stripe webhook update reservation failed:", error.message);
    } else if (!data || data.length === 0) {
      console.error("Stripe webhook update reservation: no rows updated.", {
        clientReferenceId,
        bookingCode,
      });
    } else {
      const reservation = Array.isArray(data) ? data[0] : data;
      if (reservation?.application_id) {
        const { error: applicationError } = await supabaseAdmin
          .from("applications")
          .update({ status: "paid" })
          .eq("id", reservation.application_id)
          .eq("status", "approved");
        if (applicationError) {
          console.error("Stripe webhook update application failed:", applicationError.message);
        }
      }
      console.log("Stripe webhook update reservation: ok.", {
        reservationId: reservation?.id,
      });
    }
  } else if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    const clientReferenceId = session.client_reference_id?.trim();
    const sessionId = session.id;

    const supabaseAdmin = getSupabaseAdmin();

    const resetReservation = async () => {
      if (clientReferenceId) {
        return supabaseAdmin
          .from("reservations")
          .update({ status: "pending" })
          .eq("id", clientReferenceId)
          .eq("status", "checkout_created")
          .select("id");
      }

      return supabaseAdmin
        .from("reservations")
        .update({ status: "pending" })
        .eq("stripe_session_id", sessionId)
        .eq("status", "checkout_created")
        .select("id");
    };

    const { data, error } = await resetReservation();

    if (error) {
      console.error("Stripe webhook expire reset failed:", error.message);
    } else if (!data || data.length === 0) {
      console.error("Stripe webhook expire reset: no rows updated.", {
        clientReferenceId,
        sessionId,
      });
    } else {
      const reservation = Array.isArray(data) ? data[0] : data;
      console.log("Stripe webhook expire reset: ok.", {
        reservationId: reservation?.id,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
