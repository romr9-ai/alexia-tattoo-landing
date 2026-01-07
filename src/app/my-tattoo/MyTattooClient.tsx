"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCalendlyEventListener } from "react-calendly";
import CalendlyWidget from "@/components/CalendlyWidget";

const DEPOSIT_LINK = "https://buy.stripe.com/test_dRm3cufPSajK8JAaTOaEE00";

type ApplicationRow = {
  id: string;
  client_name: string | null;
  email: string | null;
  status: "pending" | "approved" | "paid" | null;
  assigned_size: string | null;
  appointment_booked: boolean | null;
};

const statusLabels: Record<string, string> = {
  pending: "Pendiente",
  approved: "Aprobado",
  paid: "Pagado",
};

export default function MyTattooClient() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [application, setApplication] = useState<ApplicationRow | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const confirmBooking = useCallback(
    async (details?: { email?: string; bookingCode?: string }) => {
      const cleanedEmail = (details?.email ?? email).trim().toLowerCase();
      const bookingCode = (details?.bookingCode ?? code).trim().toUpperCase();

      if (!cleanedEmail || !bookingCode) {
        return;
      }
      if (application?.appointment_booked) {
        return;
      }
      if (application && application.status !== "paid") {
        return;
      }

      const response = await fetch("/api/confirm-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanedEmail, booking_code: bookingCode }),
      });

      if (response.ok) {
        setApplication((prev) =>
          prev ? { ...prev, appointment_booked: true } : prev
        );
        setSuccessMessage(
          "A­Cita confirmada! Tu espacio ha sido reservado. Revisa tu correo."
        );
      }
    },
    [application, code, email]
  );

  const hasCalendlyParams = useMemo(() => {
    return Boolean(
      searchParams.get("event_type_uuid") || searchParams.get("assigned_to")
    );
  }, [searchParams]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsLoading(true);
    setApplication(null);

    try {
      const cleanedEmail = email.trim();
      const bookingCode = code.trim().toUpperCase();

      const response = await fetch("/api/my-tattoo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanedEmail, booking_code: bookingCode }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const payload = (await response.json()) as {
        ok: boolean;
        data?: ApplicationRow;
        error?: string;
      };

      if (!payload.ok || !payload.data) {
        throw new Error(payload.error || "No se encontro la solicitud.");
      }

      setApplication(payload.data);
    } catch {
      setErrorMessage("Codigo o correo incorrectos.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const confirmAppointment = async () => {
      if (!hasCalendlyParams) {
        return;
      }

      const emailFromParams =
        searchParams.get("invitee_email") || searchParams.get("email") || "";
      const codeFromParams =
        searchParams.get("booking_code") || searchParams.get("code") || "";

      if (!email.trim() && emailFromParams) {
        setEmail(emailFromParams);
      }
      if (!code.trim() && codeFromParams) {
        setCode(codeFromParams.toUpperCase());
      }

      const cleanedEmail = (email.trim() || emailFromParams).toLowerCase();
      const bookingCode = (code.trim() || codeFromParams).toUpperCase();

      if (!cleanedEmail || !bookingCode) {
        return;
      }

      if (application?.appointment_booked) {
        return;
      }
      if (application && application.status !== "paid") {
        return;
      }

      console.log("Confirm booking payload", {
        email: cleanedEmail,
        booking_code: bookingCode,
      });

      const response = await fetch("/api/confirm-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanedEmail, booking_code: bookingCode }),
      });

      if (response.ok) {
        setApplication((prev) =>
          prev ? { ...prev, appointment_booked: true } : prev
        );
        setSuccessMessage(
          "¡Cita confirmada! Tu espacio ha sido reservado. Revisa tu correo."
        );
      }
    };

    void confirmAppointment();
  }, [hasCalendlyParams, application, email, code, searchParams]);

  useCalendlyEventListener({
    onEventScheduled: async () => {
      await confirmBooking();
    },
  });

  return (
    <main className="min-h-screen bg-[#07060a] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#201a2e_0%,transparent_60%)] opacity-80" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center px-6 py-16">
        <div className="w-full text-center">
          <p className="text-xs uppercase tracking-[0.4em] text-white/60">
            Portal de seguimiento
          </p>
          <h1 className="mt-4 font-serif text-3xl tracking-tight">
            Tu tatuaje, paso a paso
          </h1>
          <p className="mt-3 text-sm text-white/70">
            Ingresa el correo y tu codigo de reservacion para ver el avance.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-10 w-full rounded-3xl border border-white/10 bg-white/5 p-8 shadow-[0_18px_60px_rgba(0,0,0,0.35)] backdrop-blur"
        >
          <div className="grid gap-6 md:grid-cols-2">
            <label className="block space-y-2 text-xs uppercase tracking-[0.3em] text-white/60">
              Email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none transition focus:border-white/40"
                placeholder="correo@ejemplo.com"
                required
              />
            </label>
            <label className="block space-y-2 text-xs uppercase tracking-[0.3em] text-white/60">
              Codigo de Reservacion (6 digitos)
              <input
                type="text"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none transition focus:border-white/40"
                placeholder="L2K8X1"
                maxLength={6}
                required
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="mt-6 w-full rounded-full bg-white/10 px-6 py-3 text-xs font-semibold uppercase tracking-[0.35em] text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? "Buscando..." : "Consultar estado"}
          </button>

          {errorMessage && (
            <p className="mt-4 rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
              {errorMessage}
            </p>
          )}
          {successMessage && (
            <p className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
              {successMessage}
            </p>
          )}
        </form>

        {application && (
          <div className="mt-10 w-full rounded-3xl border border-white/10 bg-white/5 p-8 text-left shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Cliente
                </p>
                <p className="mt-2 text-lg font-semibold text-white">
                  {application.client_name ?? "Sin nombre"}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Estado
                </p>
                <p className="mt-2 text-sm text-white/80">
                  {statusLabels[application.status ?? "pending"]}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Medida tecnica
                </p>
                <p className="mt-2 text-sm text-white/80">
                  {application.assigned_size ?? "Pendiente"}
                </p>
              </div>
            </div>

            {application.status === "pending" && (
              <p className="mt-6 text-sm text-white/70">
                Tu solicitud esta siendo revisada por Lidia.
              </p>
            )}

            {application.status === "approved" && (
              <div className="mt-6 space-y-4 text-sm text-white/70">
                <p>
                  Tu solicitud ha sido aprobada. Por favor, realiza el pago de tu
                  anticipo para desbloquear el calendario de citas.
                </p>
                <a
                  href={`${DEPOSIT_LINK}?client_reference_id=${application.id}`}
                  className="inline-flex items-center rounded-full bg-emerald-400/90 px-5 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-900 transition hover:bg-emerald-300"
                >
                  Pagar anticipo
                </a>
              </div>
            )}

            {application.status === "paid" &&
              application.appointment_booked === true && (
                <div className="mt-6 space-y-4">
                  <p className="text-sm text-white/70">
                    ¡Cita Agendada! Ya hemos recibido tu reservacion. Revisa tu
                    correo para los detalles de la fecha.
                  </p>
                </div>
              )}

            {application.status === "paid" &&
              application.appointment_booked !== true && (
                <div className="mt-6 space-y-4">
                  <p className="text-sm text-white/70">
                    ¡Pago confirmado! Ya puedes elegir tu fecha.
                  </p>
                  <div className="overflow-hidden rounded-3xl border border-white/10 bg-black/30 p-2">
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
                </div>
              )}
          </div>
        )}
      </div>
    </main>
  );
}
