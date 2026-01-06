import Stripe from "stripe";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabaseServer";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

if (!stripeSecretKey || !stripeWebhookSecret) {
  throw new Error("Missing Stripe environment variables.");
}

const stripe = new Stripe(stripeSecretKey, {
  apiVersion: "2025-12-15.clove",
});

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

    const supabase = await createSupabaseServerClient();

    if (clientReferenceId) {
      await supabase
        .from("applications")
        .update({ status: "paid" })
        .eq("id", clientReferenceId);
    } else if (customerEmail) {
      await supabase
        .from("applications")
        .update({ status: "paid" })
        .eq("email", customerEmail);
    }
  }

  return NextResponse.json({ ok: true });
}
