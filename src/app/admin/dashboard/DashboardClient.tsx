"use client";

import { useState, useTransition } from "react";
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
  status: "pending" | "approved" | "paid" | "rejected" | null;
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

export default function DashboardClient({
  applications,
  isHistory,
}: DashboardClientProps) {
  const [selectedApplication, setSelectedApplication] =
    useState<ApplicationRow | null>(null);
  const [rejectingId, setRejectingId] = useState<string | number | null>(null);
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleReject = (applicationId: string | number) => {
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

  return (
    <>
      <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {applications.map((application) => (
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
                    <p className="mt-2 text-sm text-white/80">
                      {application.body_zone ?? "Sin zona especificada"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                      Estilo
                    </p>
                    <p className="mt-2 text-sm text-white/80">
                      {application.tattoo_style ?? "Sin estilo especificado"}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                    Paquete/Medida Cliente
                  </p>
                  <p className="mt-2 text-sm text-white/80">
                    {application.chosen_package ?? "Sin paquete indicado"}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                  Referencias
                </p>
                {application.reference_images?.length ? (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {application.reference_images.map((url) => (
                      <div
                        key={url}
                        className="overflow-hidden rounded-xl border border-white/10 bg-black/40"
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
                {!isHistory && (
                  <button
                    type="button"
                    onClick={() => handleReject(application.id)}
                    disabled={isPending && rejectingId === application.id}
                    className="rounded-full border border-red-400/30 px-4 py-2 text-[11px] uppercase tracking-[0.25em] text-red-200 transition hover:border-red-300/60 hover:text-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isPending && rejectingId === application.id
                      ? "Rechazando..."
                      : "Rechazar"}
                  </button>
                )}
              </div>

              {rejectError && (
                <p className="rounded-2xl border border-red-400/40 bg-red-400/10 px-3 py-2 text-[11px] text-red-200">
                  {rejectError}
                </p>
              )}

              {isHistory ? (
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
              ) : (
                <ApproveButton
                  applicationId={application.id}
                  currentSize={application.assigned_size}
                />
              )}
            </div>
          </article>
        ))}
      </div>

      {selectedApplication && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6 py-10"
          onClick={() => setSelectedApplication(null)}
        >
          <div
            className="w-full max-w-xl rounded-3xl border border-white/10 bg-[#0c0b12] p-8 text-white shadow-[0_24px_80px_rgba(0,0,0,0.6)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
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

            <div className="mt-6 grid gap-4 text-sm text-white/80">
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
            </div>
          </div>
        </div>
      )}
    </>
  );
}
