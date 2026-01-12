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

const baseUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://www.lidiaipsum.com"
    : "http://localhost:3000");

const sendEmail = async (payload: {
  type: "payment_confirmed";
  client_name: string;
  email: string;
  booking_code: string;
  portal_link?: string;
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
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ ok: false, error: "Missing signature." }, { status: 400 });
  }

  const stripeSecretKey = requireEnv("STRIPE_SECRET_KEY").trim();
  const stripeWebhookSecret = requireEnv("STRIPE_WEBHOOK_SECRET").trim();
  const stripe = new Stripe(stripeSecretKey);

  // Stripe requires the raw body to validate the signature.
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, stripeWebhookSecret);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid signature.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }

  // Always ack valid events to prevent Stripe retries; log and handle errors internally.
  try {
    console.log("Stripe webhook received:", { id: event.id, type: event.type });

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const clientReferenceId = session.client_reference_id?.trim();
      const sessionId = session.id;
      const paymentIntentId =
        typeof session.payment_intent === "string" ? session.payment_intent : undefined;
      const bookingCode = session.metadata?.booking_code?.trim().toUpperCase();
      const customerEmail =
        session.customer_details?.email?.trim().toLowerCase() ??
        session.customer_email?.trim().toLowerCase();
      const customerName = session.customer_details?.name?.trim() || "Hola";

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
            .select("id, application_id, booking_code");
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
            .select("id, application_id, booking_code");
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
          .select("id, application_id, booking_code");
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
            console.error(
              "Stripe webhook update application failed:",
              applicationError.message
            );
          }
        }

        const resolvedBookingCode =
          bookingCode ||
          reservation?.booking_code ||
          (await (async () => {
            if (clientReferenceId) {
              const { data: reservationLookup } = await supabaseAdmin
                .from("reservations")
                .select("booking_code")
                .eq("id", clientReferenceId)
                .maybeSingle();
              return reservationLookup?.booking_code?.trim().toUpperCase();
            }
            const { data: reservationLookup } = await supabaseAdmin
              .from("reservations")
              .select("booking_code")
              .eq("stripe_session_id", sessionId)
              .maybeSingle();
            return reservationLookup?.booking_code?.trim().toUpperCase();
          })());

        if (customerEmail && resolvedBookingCode) {
          const portalLink = `${baseUrl}/my-tattoo?email=${encodeURIComponent(
            customerEmail
          )}&booking_code=${encodeURIComponent(resolvedBookingCode)}`;

          try {
            await sendEmail({
              type: "payment_confirmed",
              client_name: customerName,
              email: customerEmail,
              booking_code: resolvedBookingCode,
              portal_link: portalLink,
            });
          } catch (emailError) {
            const message =
              emailError instanceof Error ? emailError.message : String(emailError);
            console.error("Stripe webhook payment email failed:", message);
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
    } else {
      console.log("Stripe webhook ignored event type:", event.type);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Stripe webhook handler error:", message);
  }

  return new NextResponse("OK", { status: 200 });
}
