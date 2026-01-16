"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import CalendlyWidget from "@/components/CalendlyWidget";

type ApplicationRow = {
  id: string;
  client_name: string | null;
  email: string | null;
  status: "pending" | "approved" | "paid" | "needs_info" | null;
  assigned_size: string | null;
};

type ReservationRow = {
  id: string;
  booking_code: string;
  status:
    | "pending"
    | "checkout_created"
    | "paid"
    | "scheduled"
    | "cancelled"
    | "expired"
    | null;
  scheduled_at: string | null;
  used_at: string | null;
  stripe_session_id: string | null;
};

const statusLabels: Record<string, string> = {
  pending: "Solicitud en revision",
  needs_info: "Necesitamos mas informacion para continuar con tu cotizacion",
  approved: "Solicitud aprobada. Siguiente paso: pagar anticipo",
  paid: "Anticipo confirmado. Siguiente paso: elegir fecha en el calendario",
};

export default function MyTattooClient() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [application, setApplication] = useState<ApplicationRow | null>(null);
  const [reservation, setReservation] = useState<ReservationRow | null>(null);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const hasCalendlyParams = useMemo(() => {
    return Boolean(
      searchParams.get("event_type_uuid") || searchParams.get("assigned_to")
    );
  }, [searchParams]);

  const sessionIdFromParams = useMemo(() => {
    return searchParams.get("session_id")?.trim() ?? "";
  }, [searchParams]);

  const fetchReservation = useCallback(
    async (lookupEmail: string, bookingCode: string) => {
      const response = await fetch("/api/my-tattoo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: lookupEmail, booking_code: bookingCode }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const payload = (await response.json()) as {
        ok: boolean;
        data?: { application: ApplicationRow; reservation: ReservationRow };
        error?: string;
      };

      if (!payload.ok || !payload.data) {
        throw new Error(payload.error || "No se encontro la solicitud.");
      }

      setApplication(payload.data.application);
      setReservation(payload.data.reservation);
    },
    []
  );

  const confirmBooking = useCallback(
    async (details?: { email?: string; bookingCode?: string }) => {
      const cleanedEmail = (details?.email ?? email).trim().toLowerCase();
      const bookingCode = (details?.bookingCode ?? code).trim().toUpperCase();

      if (!cleanedEmail || !bookingCode) {
        return;
      }
      if (reservation?.used_at || reservation?.status === "scheduled") {
        return;
      }
      if (reservation && reservation.status !== "paid") {
        return;
      }

      const response = await fetch("/api/confirm-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanedEmail, booking_code: bookingCode }),
      });

      if (response.ok) {
        setReservation((prev) =>
          prev ? { ...prev, status: "scheduled", used_at: new Date().toISOString() } : prev
        );
        setSuccessMessage(
          "Cita confirmada! Tu espacio ha sido reservado. Revisa tu correo."
        );
        try {
          await fetchReservation(cleanedEmail, bookingCode);
        } catch {
          // Ignore fetch errors; local state update already happened when available.
        }
      }
    },
    [code, email, reservation, fetchReservation]
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setPendingMessage(null);
    setRecoveryMessage(null);
    setRecoveryError(null);
    setIsLoading(true);
    setApplication(null);
    setReservation(null);

    try {
      const cleanedEmail = email.trim();
      const bookingCode = code.trim().toUpperCase();

      await fetchReservation(cleanedEmail, bookingCode);
    } catch {
      setErrorMessage("Codigo o correo incorrectos.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const emailFromParams = searchParams.get("email") || "";
    const codeFromParams = searchParams.get("booking_code") || "";

    if (!emailFromParams || !codeFromParams) {
      return;
    }
    if (application || reservation || isLoading) {
      return;
    }

    setEmail((prev) => (prev.trim() ? prev : emailFromParams));
    setCode((prev) => (prev.trim() ? prev : codeFromParams.toUpperCase()));
    setErrorMessage(null);
    setSuccessMessage(null);
    setPendingMessage(null);
    setRecoveryMessage(null);
    setRecoveryError(null);
    setIsLoading(true);

    const loadFromParams = async () => {
      try {
        await fetchReservation(emailFromParams.toLowerCase(), codeFromParams.toUpperCase());
      } catch {
        setErrorMessage("Codigo o correo incorrectos.");
      } finally {
        setIsLoading(false);
      }
    };

    void loadFromParams();
  }, [application, reservation, isLoading, searchParams, fetchReservation]);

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

      await confirmBooking({ email: cleanedEmail, bookingCode });
    };

    void confirmAppointment();
  }, [hasCalendlyParams, confirmBooking, email, code, searchParams]);

  useEffect(() => {
    if (!sessionIdFromParams) {
      return;
    }

    const verifyPayment = async () => {
      setIsVerifyingPayment(true);
      try {
        const response = await fetch(
          `/api/checkout/verify?session_id=${encodeURIComponent(sessionIdFromParams)}`
        );

        if (!response.ok) {
          return;
        }

        const payload = (await response.json()) as {
          ok: boolean;
          data?: { status?: ReservationRow["status"] };
        };

        if (!payload.ok || !payload.data?.status) {
          return;
        }

        if (payload.data.status === "paid") {
          setPendingMessage(null);
          const emailFromParams = (searchParams.get("email") ?? "")
            .trim()
            .toLowerCase();
          const codeFromParams = (searchParams.get("booking_code") ?? "")
            .trim()
            .toUpperCase();

          if (emailFromParams && codeFromParams) {
            try {
              await fetchReservation(emailFromParams, codeFromParams);
              return;
            } catch {
              // Fall back to a local state update if the reload fails.
            }
          }

          setReservation((prev) => (prev ? { ...prev, status: "paid" } : prev));
        } else if (payload.data.status === "checkout_created") {
          setPendingMessage("Pago en proceso. Espera unos segundos y actualiza.");
        }
      } finally {
        setIsVerifyingPayment(false);
      }
    };

    void verifyPayment();
  }, [sessionIdFromParams, searchParams, fetchReservation]);

  const handleCalendlyScheduled = useCallback(async () => {
    const cleanedEmail = email.trim().toLowerCase();
    const bookingCode = code.trim().toUpperCase();

    if (!cleanedEmail || !bookingCode) {
      return;
    }

    try {
      await confirmBooking({ email: cleanedEmail, bookingCode });
    } finally {
      try {
        await fetchReservation(cleanedEmail, bookingCode);
      } catch {
        // Ignore refetch errors; confirmBooking updates local state when possible.
      }
    }
  }, [email, code, confirmBooking, fetchReservation]);

  const handleRecoverCode = async () => {
    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail) {
      setRecoveryError("Ingresa tu email para recuperar el codigo.");
      return;
    }

    setRecoveryError(null);
    setRecoveryMessage(null);
    setIsRecovering(true);

    try {
      const response = await fetch("/api/my-tattoo/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanedEmail }),
      });

      const payload = (await response.json()) as { ok: boolean; error?: string };

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "No se pudo recuperar el codigo.");
      }

      setRecoveryMessage("Te enviamos tu codigo al correo.");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo recuperar el codigo.";
      setRecoveryError(message);
    } finally {
      setIsRecovering(false);
    }
  };

  const handleStartPayment = async () => {
    setErrorMessage(null);
    setPendingMessage(null);
    setIsPaying(true);

    try {
      const cleanedEmail = email.trim().toLowerCase();
      const bookingCode = code.trim().toUpperCase();
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanedEmail, booking_code: bookingCode }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const payload = (await response.json()) as {
        ok: boolean;
        url?: string;
        error?: string;
      };
      if (!payload.ok || !payload.url) {
        throw new Error(payload.error || "No se pudo iniciar el pago.");
      }

      window.location.href = payload.url;
    } catch {
      setErrorMessage("No se pudo iniciar el pago. Intenta de nuevo.");
    } finally {
      setIsPaying(false);
    }
  };

  const reservationStatusLabel =
    reservation?.status === "scheduled"
      ? "Cita agendada"
      : reservation?.status === "paid"
        ? "Anticipo confirmado. Siguiente paso: elegir fecha en el calendario"
        : statusLabels[application?.status ?? "pending"];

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
          {pendingMessage && (
            <p className="mt-4 rounded-2xl border border-blue-300/40 bg-blue-500/10 px-4 py-3 text-xs text-blue-200">
              {pendingMessage}
            </p>
          )}
          {isVerifyingPayment && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-xs text-white/80">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white/80" />
              Sincronizando con Stripe...
            </div>
          )}
          {recoveryMessage && (
            <p className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
              {recoveryMessage}
            </p>
          )}
          {recoveryError && (
            <p className="mt-4 rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
              {recoveryError}
            </p>
          )}
        </form>

        <button
          type="button"
          onClick={handleRecoverCode}
          disabled={isRecovering || !email.trim()}
          className="mt-4 text-xs uppercase tracking-[0.25em] text-white/60 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isRecovering ? "Enviando..." : "Olvide mi codigo"}
        </button>

        {application && (
          <div className="mt-10 w-full px-4 py-8 sm:px-6 md:max-w-4xl mx-auto rounded-3xl border border-white/10 bg-white/5 text-left shadow-[0_18px_60px_rgba(0,0,0,0.35)]">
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
                  {reservationStatusLabel}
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
            {application.status === "needs_info" && (
              <p className="mt-6 text-sm text-white/70">
                Revisamos tu solicitud y necesitamos un poco mas de informacion.
                Revisa tu correo para ver los detalles.
              </p>
            )}

            {application.status === "approved" &&
              reservation?.status !== "paid" &&
              reservation?.status !== "scheduled" && (
                <div className="mt-6 space-y-2 sm:space-y-3 text-sm text-white/70">
                  <p>
                    Tu solicitud ha sido aprobada. Por favor, realiza el pago de tu
                    anticipo para desbloquear el calendario de citas.
                  </p>
                  <p className="text-xs text-white/60">
                    Una vez realizado el anticipo, podras elegir tu fecha disponible en
                    el calendario. Las fechas se muestran en tiempo real segun
                    disponibilidad.
                  </p>
                  <button
                    type="button"
                    onClick={handleStartPayment}
                    disabled={isPaying}
                    className="mt-4 inline-flex items-center rounded-full bg-emerald-400/90 px-5 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-900 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isPaying ? "Iniciando pago..." : "Pagar anticipo"}
                  </button>
                  <a
                    href="mailto:hola@lidiaipsum.com"
                    className="mt-2 block text-xs text-white/50 transition hover:text-white/70"
                  >
                    ¿Tienes algún problema con el pago? Escríbenos.
                  </a>
                </div>
              )}

            {reservation?.status === "scheduled" && (
              <div className="mt-6 w-full sm:max-w-md mx-auto rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 sm:p-6">
                <p className="font-medium text-emerald-400">Cita confirmada!</p>
                <p className="mt-1 text-sm text-white/70">
                  Ya tenemos tu fecha reservada. Te enviamos los detalles a tu correo.
                </p>
              </div>
            )}

            {reservation?.status === "paid" && (
              <div className="mt-6 space-y-2 sm:space-y-3">
                <p className="text-xs text-white/60">
                  Elige con calma tu fecha. Una vez confirmada, no podra modificarse
                  desde el portal. Para casos extraordinarios, puedes contactarnos a
                  hola@lidiaipsum.com.
                </p>
                <p className="text-sm text-white/70">
                  Pago confirmado! Ya puedes elegir tu fecha.
                </p>
                <div className="w-full sm:max-w-md mx-auto rounded-3xl border border-white/10 bg-black/30 p-2 sm:p-4">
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
                    onEventScheduled={handleCalendlyScheduled}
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
