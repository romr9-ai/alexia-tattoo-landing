import Stripe from "stripe";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  checkoutPayloadSchema,
  getSafeErrorMessage,
  getZodErrorMessage,
} from "@/lib/validation";

const requireEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
};

const normalizeBaseUrl = (value?: string) => {
  if (!value) {
    return value;
  }
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) {
    return trimmed;
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const defaultBaseUrl =
  process.env.NODE_ENV === "production"
    ? "https://www.lidiaipsum.com"
    : "http://localhost:3000";

const getBaseUrl = () => {
  const normalized = normalizeBaseUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (!normalized) {
    return defaultBaseUrl;
  }
  try {
    const url = new URL(normalized);
    if (!url.hostname.endsWith("lidiaipsum.com")) {
      return defaultBaseUrl;
    }
    return normalized;
  } catch {
    return defaultBaseUrl;
  }
};

const baseUrl = getBaseUrl();

export async function POST(request: Request) {
  try {
    const stripeSecretKey = requireEnv("STRIPE_SECRET_KEY").trim();
    const stripeDepositPriceId = requireEnv("STRIPE_DEPOSIT_PRICE_ID").trim();
    const stripe = new Stripe(stripeSecretKey);

    const body = await request.json();
    const payload = checkoutPayloadSchema.safeParse(body);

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
        "id, status, stripe_session_id, applications (id, email, client_name)"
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

    if (data.status === "paid" || data.status === "scheduled") {
      return NextResponse.json(
        { ok: false, error: "Esta reserva ya fue utilizada." },
        { status: 409 }
      );
    }

    if (data.stripe_session_id && data.status === "checkout_created") {
      const existingSession = await stripe.checkout.sessions.retrieve(
        data.stripe_session_id
      );
      if (existingSession.url) {
        return NextResponse.json({ ok: true, url: existingSession.url });
      }
    }

    const successUrl = `${baseUrl}/my-tattoo?booking_code=${encodeURIComponent(
      bookingCode
    )}&email=${encodeURIComponent(email)}&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${baseUrl}/my-tattoo?booking_code=${encodeURIComponent(
      bookingCode
    )}&email=${encodeURIComponent(email)}`;

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price: stripeDepositPriceId, quantity: 1 }],
      client_reference_id: data.id,
      customer_email: email,
      metadata: {
        booking_code: bookingCode,
        application_id: application.id,
      },
      success_url: successUrl,
      cancel_url: cancelUrl,
    });

    await supabaseAdmin
      .from("reservations")
      .update({ status: "checkout_created", stripe_session_id: session.id })
      .eq("id", data.id);

    return NextResponse.json({ ok: true, url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Checkout session create failed:", message);
    return NextResponse.json(
      {
        ok: false,
        error: getSafeErrorMessage(error, "No se pudo crear la sesion de pago."),
      },
      { status: 500 }
    );
  }
}
