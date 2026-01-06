"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { InlineWidget } from "react-calendly";
import { CheckCircle2 } from "lucide-react";

export default function BookingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");

  useEffect(() => {
    if (!sessionId) {
      router.push("/");
    }
  }, [router, sessionId]);

  if (!sessionId) {
    return null;
  }

  return (
    <main className="min-h-screen bg-[#07060a] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#201a2e_0%,transparent_60%)] opacity-80" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center px-6 py-14">
        <div className="flex max-w-3xl flex-col items-center text-center">
          <CheckCircle2 className="h-16 w-16 text-emerald-400" />
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">
            ¡Pago Confirmado!
          </h1>
          <p className="mt-3 text-sm text-white/70">
            Tu anticipo ha sido recibido. Selecciona abajo la fecha para tu
            tatuaje.
          </p>
        </div>

        <div className="mt-10 w-full max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-2 shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
          <InlineWidget
            url="https://calendly.com/lidia-ipsum/cita"
            styles={{ height: "650px", minHeight: "650px", width: "100%" }}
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
