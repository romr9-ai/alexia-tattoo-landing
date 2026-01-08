import { redirect } from "next/navigation";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import Stripe from "stripe";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import CalendlyWidget from "@/components/CalendlyWidget";

type BookingPageProps = {
  searchParams: Promise<{ session_id?: string }>;
};

export default async function BookingPage(props: BookingPageProps) {
  const params = await props.searchParams;
  const sessionId = params?.session_id?.trim();

  if (!sessionId) {
    redirect("/");
  }

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY.");
  }

  const stripe = new Stripe(stripeSecretKey);
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const supabaseAdmin = getSupabaseAdmin();
  const reservationId = session.client_reference_id?.trim();
  const { data, error } = await supabaseAdmin
    .from("reservations")
    .update({
      status: "paid",
      stripe_session_id: sessionId,
      stripe_payment_intent_id:
        typeof session.payment_intent === "string" ? session.payment_intent : null,
      stripe_customer_id:
        typeof session.customer === "string" ? session.customer : null,
    })
    .eq(reservationId ? "id" : "stripe_session_id", reservationId ?? sessionId)
    .select("applications (id, status, assigned_size, client_name, email)")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  const application = Array.isArray(data?.applications)
    ? data?.applications[0]
    : data?.applications;

  if (!application) {
    throw new Error("No se encontro la reserva asociada.");
  }

  const { error: applicationError } = await supabaseAdmin
    .from("applications")
    .update({ status: "paid" })
    .eq("id", application.id)
    .eq("status", "approved");

  if (applicationError) {
    throw new Error(applicationError.message);
  }

  return (
    <main className="min-h-screen bg-[#07060a] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#201a2e_0%,transparent_60%)] opacity-80" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center px-6 py-14">
        <div className="flex max-w-3xl flex-col items-center text-center">
          <CheckCircle2 className="h-16 w-16 text-emerald-400" />
          <h1 className="mt-4 font-serif text-3xl tracking-tight">
            Pago procesado con exito
          </h1>
          <p className="mt-3 text-sm text-white/70">
            Tu anticipo ha sido recibido. Selecciona abajo la fecha para tu
            tatuaje.
          </p>
        </div>

        <div className="mt-10 w-full max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-2 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
          <p className="px-4 pt-4 text-xs text-white/60">
            Elige con calma tu fecha. Una vez confirmada, no podra modificarse
            desde el portal.
          </p>
          <CalendlyWidget
            name={application.client_name}
            email={application.email}
            size={
              application.assigned_size === "large" ||
              application.assigned_size === "medium" ||
              application.assigned_size === "small"
                ? application.assigned_size
                : "small"
            }
          />
        </div>

        <Link
          href="/"
          className="mt-10 rounded-full border border-white/15 bg-white/5 px-6 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-white/70 transition hover:text-white"
        >
          Volver al Inicio
        </Link>
      </div>
    </main>
  );
}
