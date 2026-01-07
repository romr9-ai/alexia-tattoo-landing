import Stripe from "stripe";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

const requireEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
};

const stripeSecretKey = requireEnv("STRIPE_SECRET_KEY");
const stripeWebhookSecret = requireEnv("STRIPE_WEBHOOK_SECRET");

const stripe = new Stripe(stripeSecretKey);

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ ok: false, error: "Missing signature." }, { status: 400 });
  }

  const payload = await request.text();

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
    const customerEmail = session.customer_details?.email?.trim();
    const sessionId = session.id;

    const supabaseAdmin = getSupabaseAdmin();

    if (clientReferenceId) {
      await supabaseAdmin
        .from("applications")
        .update({ status: "paid", session_id: sessionId })
        .eq("id", clientReferenceId);
    } else if (customerEmail) {
      await supabaseAdmin
        .from("applications")
        .update({ status: "paid", session_id: sessionId })
        .eq("email", customerEmail);
    }
  }

  return NextResponse.json({ ok: true });
}
