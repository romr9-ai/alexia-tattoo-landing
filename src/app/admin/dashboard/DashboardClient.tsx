"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ApproveButton from "@/components/ApproveButton";
import { rejectApplication } from "./actions";

type ApplicationRow = {
  id: string | number;
  client_name: string | null;
  email: string | null;
  instagram_handle: string | null;
  phone_country: string | null;
  phone_number: string | null;
  availability_note: string | null;
  tattoo_concept: string | null;
  body_zone: string | null;
  tattoo_style: string | null;
  chosen_package: string | null;
  reference_images: string[] | null;
  assigned_size: "small" | "medium" | "large" | null;
  status: "pending" | "approved" | "paid" | "rejected" | "needs_info" | null;
  created_at?: string | null;
  quoted_price: number | null;
  total_price: number | null;
  quote_notes: string | null;
  quoted_at: string | null;
  info_request_note: string | null;
};

type DashboardClientProps = {
  applications: ApplicationRow[];
  isHistory: boolean;
};

const formatInstagramLink = (handle?: string | null) => {
  const cleaned = handle?.trim().replace(/^@/, "");
  return cleaned ? `https://instagram.com/${cleaned}` : null;
};

const formatPhone = (country?: string | null, number?: string | null) => {
  if (!number?.trim()) {
    return "No especificado";
  }
  const dial =
    country?.toUpperCase() === "MX"
      ? "+52"
      : country?.toUpperCase() === "US"
        ? "+1"
        : "";
  return `${dial}${dial ? " " : ""}${number}`;
};

const formatQuoteAmount = (amount?: number | null) => {
  if (typeof amount !== "number" || Number.isNaN(amount)) {
    return null;
  }
  const formatted = new Intl.NumberFormat("es-MX", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
  return `$${formatted} MXN`;
};

const formatQuoteDate = (value?: string | null) => {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getDisplayQuoteValue = (application: ApplicationRow) => {
  const quoted =
    typeof application.quoted_price === "number" &&
    !Number.isNaN(application.quoted_price)
      ? application.quoted_price
      : null;
  if (quoted !== null) {
    return quoted;
  }
  const total =
    typeof application.total_price === "number" &&
    !Number.isNaN(application.total_price)
      ? application.total_price
      : null;
  return total;
};

export default function DashboardClient({
  applications,
  isHistory,
}: DashboardClientProps) {
  const router = useRouter();
  const now = new Date();
  const todayCount = applications.filter((application) => {
    if (
      (application.status !== "pending" && application.status !== "needs_info") ||
      !application.created_at
    ) {
      return false;
    }
    return new Date(application.created_at).toDateString() === now.toDateString();
  }).length;
  const weekCount = applications.filter((application) => {
    if (application.status !== "pending" && application.status !== "needs_info") {
      return false;
    }
    if (!application.created_at) {
      return true;
    }
    const ageMs = now.getTime() - new Date(application.created_at).getTime();
    return ageMs / (1000 * 60 * 60 * 24) < 7;
  }).length;

  const [selectedApplication, setSelectedApplication] =
    useState<ApplicationRow | null>(null);
  const [localNote, setLocalNote] = useState("");
  const [rejectingId, setRejectingId] = useState<string | number | null>(null);
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejectDialogId, setRejectDialogId] = useState<string | number | null>(null);
  const [rejectReason, setRejectReason] = useState("agenda_llena");
  const [rejectOtherReason, setRejectOtherReason] = useState("");
  const [infoDialogId, setInfoDialogId] = useState<string | number | null>(null);
  const [infoRequestNote, setInfoRequestNote] = useState("");
  const [infoRequestError, setInfoRequestError] = useState<string | null>(null);
  const [isRequestingInfo, setIsRequestingInfo] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [resendState, setResendState] = useState<{
    id: string | number;
    status: "loading" | "success" | "error";
    message?: string;
  } | null>(null);
  const infoDialogApplication =
    infoDialogId === null
      ? null
      : applications.find((application) => application.id === infoDialogId) ?? null;
  const selectedQuoteValue = selectedApplication
    ? getDisplayQuoteValue(selectedApplication)
    : null;
  const selectedQuoteAmount = selectedApplication
    ? formatQuoteAmount(selectedQuoteValue)
    : null;
  const selectedQuoteDate = selectedApplication
    ? formatQuoteDate(selectedApplication.quoted_at)
    : null;

  useEffect(() => {
    setLocalNote("");
  }, [selectedApplication]);

  useEffect(() => {
    if (applications.length === 0) {
      return;
    }
    console.log(
      "[AdminDashboard] quote values sent to UI",
      applications.map((application) => ({
        id: application.id,
        quoted_price: application.quoted_price,
        total_price: application.total_price,
        status: application.status,
        display_quote: getDisplayQuoteValue(application),
      }))
    );
  }, [applications]);

  const handleReject = (applicationId: string | number, reason?: string) => {
    setRejectError(null);
    setRejectingId(applicationId);
    startTransition(async () => {
      const result = await rejectApplication(applicationId);
      if (!result.ok) {
        setRejectError(result.error ?? "No se pudo rechazar la solicitud.");
      } else if (selectedApplication?.id === applicationId) {
        setSelectedApplication(null);
      }
      setRejectingId(null);
    });
  };

  const handleResendEmail = async (applicationId: string | number) => {
    setResendState({ id: applicationId, status: "loading" });

    try {
      const response = await fetch("/api/applications/resend-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: String(applicationId) }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(errorBody || "No se pudo reenviar el correo.");
      }

      setResendState({
        id: applicationId,
        status: "success",
        message: "Correo reenviado.",
      });
      window.alert("Correo reenviado.");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo reenviar el correo.";
      setResendState({ id: applicationId, status: "error", message });
      window.alert(message);
    }
  };

  const handleRequestInfo = async (applicationId: string | number) => {
    const trimmedNote = infoRequestNote.trim();
    if (!trimmedNote) {
      setInfoRequestError("Escribe la informacion que necesitas.");
      return;
    }

    setInfoRequestError(null);
    setIsRequestingInfo(true);

    try {
      const response = await fetch("/api/applications/request-info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: String(applicationId),
          info_request_note: trimmedNote,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(errorBody || "No se pudo solicitar informacion.");
      }

      setInfoDialogId(null);
      setInfoRequestNote("");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo solicitar informacion.";
      setInfoRequestError(message);
    } finally {
      setIsRequestingInfo(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-4 text-white/70">
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs uppercase tracking-[0.2em]">
          Pendientes hoy: {todayCount}
        </span>
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs uppercase tracking-[0.2em]">
          Pendientes esta semana: {weekCount}
        </span>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {applications.map((application) => {
          const badges: { label: string; className: string }[] = [];
          const bodyZone = application.body_zone?.toLowerCase() ?? "";
          const concept = application.tattoo_concept?.trim() ?? "";
          const displayQuoteValue = getDisplayQuoteValue(application);
          const quoteAmount = formatQuoteAmount(displayQuoteValue);
          const hasQuote = typeof displayQuoteValue === "number";

          if (application.reference_images?.length) {
            badges.push({
              label: "Buena referencia",
              className: "bg-emerald-400/15 text-emerald-200",
            });
          }
          if (bodyZone.includes("espalda") || bodyZone.includes("pierna") || bodyZone.includes("toda")) {
            badges.push({
              label: "Sesion grande",
              className: "bg-purple-400/15 text-purple-200",
            });
          }
          if (!concept || concept.length < 15) {
            badges.push({
              label: "Idea poco clara",
              className: "bg-amber-400/15 text-amber-200",
            });
          }
          if (bodyZone.includes("torso") || bodyZone.includes("espalda")) {
            badges.push({
              label: "Zona compleja",
              className: "bg-blue-400/15 text-blue-200",
            });
          }

          return (
            <article
              key={application.id}
              className="flex h-full flex-col justify-between rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_18px_60px_rgba(0,0,0,0.35)]"
            >
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                  Nombre
                </p>
                <p className="mt-2 text-lg font-semibold text-white">
                  {application.client_name ?? "Sin nombre"}
                </p>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                    Idea
                  </p>
                  <p className="mt-2 text-sm text-white/80">
                    {application.tattoo_concept ?? "Sin descripcion"}
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                      Zona
                    </p>
                    <p className="mt-2 text-base font-medium text-white">
                      {application.body_zone ?? "Sin zona especificada"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                      Estilo
                    </p>
                    <p className="mt-2 text-base font-medium text-white">
                      {application.tattoo_style ?? "Sin estilo especificado"}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/40">
                    Paquete/Medida Cliente
                  </p>
                  <p className="mt-2 text-xs text-white/50 italic">
                    {application.chosen_package ?? "Sin paquete indicado"}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-white/50">
                  Referencias
                </p>
                {application.reference_images?.length ? (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {application.reference_images.map((url) => (
                      <div
                        key={url}
                        className="overflow-hidden rounded-xl border border-white/20 bg-black/40"
                      >
                        <img
                          src={url}
                          alt="Referencia"
                          className="h-20 w-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-white/60">
                    Sin imagenes de referencia.
                  </p>
                )}
              </div>
              {badges.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {badges.map((badge) => (
                    <span
                      key={badge.label}
                      className={`rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.2em] ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedApplication(application)}
                  className="rounded-full border border-white/20 px-4 py-2 text-[11px] uppercase tracking-[0.25em] text-white/80 transition hover:border-white/40 hover:text-white"
                >
                  Ver Detalles
                </button>
                {!isHistory &&
                  (application.status === "pending" ||
                    application.status === "needs_info") && (
                  <button
                    type="button"
                    onClick={() => {
                      setInfoDialogId(application.id);
                      setInfoRequestNote(application.info_request_note ?? "");
                      setInfoRequestError(null);
                    }}
                    className="rounded-full border border-blue-300/40 px-4 py-2 text-[11px] uppercase tracking-[0.25em] text-blue-100 transition hover:border-blue-200/70 hover:text-blue-50"
                  >
                    {application.status === "needs_info"
                      ? "Reenviar solicitud"
                      : "Pedir mas informacion"}
                  </button>
                )}
                {!isHistory && (
                  <button
                    type="button"
                    onClick={() => {
                      setRejectDialogId(application.id);
                      setRejectReason("agenda_llena");
                      setRejectOtherReason("");
                    }}
                    disabled={isPending && rejectingId === application.id}
                    className="rounded-full border border-yellow-400/30 px-4 py-2 text-[11px] uppercase tracking-[0.25em] text-yellow-200 transition hover:border-yellow-300/60 hover:text-yellow-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isPending && rejectingId === application.id
                      ? "Rechazando..."
                      : "No disponible ahora"}
                  </button>
                )}
              </div>

              {application.status === "needs_info" && (
                <div className="space-y-2 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-xs text-amber-100">
                  <span className="inline-flex items-center rounded-full bg-amber-400/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-100">
                    Falta informacion
                  </span>
                  <p className="text-[11px] text-amber-100/90">
                    {application.info_request_note?.trim() ||
                      "Solicitud marcada como falta informacion."}
                  </p>
                </div>
              )}

              {rejectError && (
                <p className="rounded-2xl border border-red-400/40 bg-red-400/10 px-3 py-2 text-[11px] text-red-200">
                  {rejectError}
                </p>
              )}

              {isHistory ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex items-center rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] ${
                      application.status === "paid"
                        ? "bg-blue-500/15 text-blue-200"
                        : application.status === "approved"
                          ? "bg-emerald-400/15 text-emerald-200"
                          : "bg-red-400/15 text-red-200"
                    }`}
                  >
                    {application.status === "paid"
                      ? "Pago registrado"
                      : application.status === "approved"
                        ? "Aprobada"
                        : "Rechazada"}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] ${
                      hasQuote
                        ? "bg-amber-400/15 text-amber-200"
                        : "bg-white/10 text-white/60"
                    }`}
                  >
                    {hasQuote && quoteAmount
                      ? `Cotizacion enviada: ${quoteAmount}`
                      : "Sin cotización"}
                  </span>
                  {application.status === "approved" && (
                    <button
                      type="button"
                      onClick={() => handleResendEmail(application.id)}
                      disabled={
                        resendState?.id === application.id &&
                        resendState.status === "loading"
                      }
                      className="rounded-full border border-emerald-300/40 px-4 py-2 text-[11px] uppercase tracking-[0.25em] text-emerald-100 transition hover:border-emerald-200/70 hover:text-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {resendState?.id === application.id &&
                      resendState.status === "loading"
                        ? "Reenviando..."
                        : "Reenviar correo"}
                    </button>
                  )}
                </div>
              ) : (
                <ApproveButton
                  applicationId={application.id}
                  currentSize={application.assigned_size}
                  disabled={application.status === "needs_info"}
                />
              )}
              {resendState?.id === application.id &&
                resendState.status === "error" && (
                  <p className="rounded-2xl border border-red-400/40 bg-red-400/10 px-3 py-2 text-[11px] text-red-200">
                    {resendState.message}
                  </p>
                )}
              {resendState?.id === application.id &&
                resendState.status === "success" && (
                  <p className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-[11px] text-emerald-200">
                    {resendState.message}
                  </p>
                )}
            </div>
          </article>
          );
        })}
      </div>

      {rejectDialogId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6 py-10"
          onClick={() => setRejectDialogId(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0c0b12] p-6 text-white shadow-[0_24px_80px_rgba(0,0,0,0.6)]"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="text-xs uppercase tracking-[0.3em] text-white/60">
              Motivo (opcional):
            </p>
            <div className="mt-4 space-y-3 text-sm text-white/80">
              <label className="flex items-center gap-3">
                <input
                  type="radio"
                  name="reject-reason"
                  value="agenda_llena"
                  checked={rejectReason === "agenda_llena"}
                  onChange={(event) => setRejectReason(event.target.value)}
                />
                Agenda llena
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="radio"
                  name="reject-reason"
                  value="no_es_mi_estilo"
                  checked={rejectReason === "no_es_mi_estilo"}
                  onChange={(event) => setRejectReason(event.target.value)}
                />
                No es mi estilo
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="radio"
                  name="reject-reason"
                  value="idea_poco_clara"
                  checked={rejectReason === "idea_poco_clara"}
                  onChange={(event) => setRejectReason(event.target.value)}
                />
                Idea poco clara
              </label>
              <label className="flex flex-col gap-2">
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="reject-reason"
                    value="otro"
                    checked={rejectReason === "otro"}
                    onChange={(event) => setRejectReason(event.target.value)}
                  />
                  Otro
                </span>
                <input
                  type="text"
                  value={rejectOtherReason}
                  onChange={(event) => setRejectOtherReason(event.target.value)}
                  placeholder="Especifica el motivo"
                  className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-2 text-sm text-white outline-none transition focus:border-white/40"
                  disabled={rejectReason !== "otro"}
                />
              </label>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  const reason =
                    rejectReason === "otro" ? rejectOtherReason.trim() : rejectReason;
                  handleReject(rejectDialogId, reason);
                  setRejectDialogId(null);
                }}
                className="rounded-full border border-yellow-400/30 px-4 py-2 text-[11px] uppercase tracking-[0.25em] text-yellow-200 transition hover:border-yellow-300/60 hover:text-yellow-100"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setRejectDialogId(null)}
                className="rounded-full border border-white/20 px-4 py-2 text-[11px] uppercase tracking-[0.25em] text-white/70 transition hover:text-white"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {infoDialogId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6 py-10"
          onClick={() => setInfoDialogId(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0c0b12] p-6 text-white shadow-[0_24px_80px_rgba(0,0,0,0.6)]"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="text-xs uppercase tracking-[0.3em] text-white/60">
              {infoDialogApplication?.status === "needs_info"
                ? "Reenviar solicitud"
                : "Pedir mas informacion"}
            </p>
            <textarea
              className="mt-4 min-h-[140px] w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none transition focus:border-white/40"
              placeholder="Ej: Para poder cotizar necesito referencias visuales y confirmar el tamaño aproximado del tatuaje."
              value={infoRequestNote}
              onChange={(event) => setInfoRequestNote(event.target.value)}
            />
            {infoRequestError && (
              <p className="mt-3 rounded-2xl border border-red-400/40 bg-red-400/10 px-3 py-2 text-[11px] text-red-200">
                {infoRequestError}
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => infoDialogId && handleRequestInfo(infoDialogId)}
                disabled={isRequestingInfo}
                className="rounded-full border border-blue-300/40 px-4 py-2 text-[11px] uppercase tracking-[0.25em] text-blue-100 transition hover:border-blue-200/70 hover:text-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isRequestingInfo ? "Enviando..." : "Enviar solicitud"}
              </button>
              <button
                type="button"
                onClick={() => setInfoDialogId(null)}
                className="rounded-full border border-white/20 px-4 py-2 text-[11px] uppercase tracking-[0.25em] text-white/70 transition hover:text-white"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedApplication && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6 py-10"
          onClick={() => setSelectedApplication(null)}
        >
          <div
            className="flex w-full max-w-xl flex-col rounded-3xl border border-white/10 bg-[#0c0b12] p-8 text-white shadow-[0_24px_80px_rgba(0,0,0,0.6)] max-h-[90vh]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-shrink-0 items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Detalles de la solicitud
                </p>
                <h2 className="mt-3 text-2xl font-semibold">
                  {selectedApplication.client_name ?? "Sin nombre"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApplication(null)}
                className="rounded-full border border-white/20 px-3 py-2 text-xs uppercase tracking-[0.3em] text-white/70 transition hover:text-white"
              >
                Cerrar
              </button>
            </div>

            <div className="mt-6 grid flex-1 gap-4 overflow-y-auto pr-2 text-sm text-white/80">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Email
                </p>
                <p className="mt-2">{selectedApplication.email ?? "No especificado"}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Instagram
                </p>
                {formatInstagramLink(selectedApplication.instagram_handle) ? (
                  <a
                    href={formatInstagramLink(selectedApplication.instagram_handle) ?? "#"}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex text-sm text-blue-300 underline"
                  >
                    @{selectedApplication.instagram_handle?.replace(/^@/, "")}
                  </a>
                ) : (
                  <p className="mt-2">No especificado</p>
                )}
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Telefono
                </p>
                <p className="mt-2">
                  {formatPhone(
                    selectedApplication.phone_country,
                    selectedApplication.phone_number
                  )}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Disponibilidad
                </p>
                <p className="mt-2">
                  {selectedApplication.availability_note ?? "No especificado"}
                </p>
              </div>
              {selectedApplication.status === "needs_info" && (
                <div className="rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-amber-100">
                  <p className="text-xs uppercase tracking-[0.3em] text-amber-100/80">
                    Falta informacion
                  </p>
                  <p className="mt-2 text-sm">
                    {selectedApplication.info_request_note?.trim() ||
                      "Esta solicitud esta marcada como falta informacion."}
                  </p>
                </div>
              )}
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Cotización
                </p>
                {typeof selectedQuoteValue === "number" ? (
                  <div className="mt-2 space-y-2">
                    <p className="text-base font-semibold text-white">
                      {selectedQuoteAmount
                        ? `Cotizacion enviada: ${selectedQuoteAmount}`
                        : "Monto no disponible"}
                    </p>
                    {selectedApplication.quote_notes?.trim() && (
                      <p className="text-sm text-white/80">
                        {selectedApplication.quote_notes}
                      </p>
                    )}
                    {selectedQuoteDate && (
                      <p className="text-xs text-white/60">
                        Enviada: {selectedQuoteDate}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-white/70">
                    Esta solicitud aún no ha sido cotizada.
                  </p>
                )}
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Concepto / Idea
                </p>
                <p className="mt-2 text-sm text-white/80">
                  {selectedApplication.tattoo_concept ?? "Sin descripcion"}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Zona elegida
                </p>
                <p className="mt-2 text-sm text-white/80">
                  {selectedApplication.body_zone ?? "Sin zona especificada"}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Referencias ampliadas
                </p>
                {selectedApplication.reference_images?.length ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {selectedApplication.reference_images.map((url) => (
                      <div
                        key={url}
                        className="overflow-hidden rounded-2xl border border-white/20 bg-black/40"
                      >
                        <img
                          src={url}
                          alt="Referencia"
                          className="h-32 w-full object-cover sm:h-40"
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-white/60">
                    Sin imagenes de referencia.
                  </p>
                )}
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">
                  Notas internas
                </p>
                <textarea
                  className="mt-2 w-full rounded-lg bg-black/30 px-3 py-2 text-sm text-white placeholder-white/50"
                  placeholder="Agregar nota..."
                  value={localNote}
                  onChange={(event) => setLocalNote(event.target.value)}
                  onClick={(event) => event.stopPropagation()}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
