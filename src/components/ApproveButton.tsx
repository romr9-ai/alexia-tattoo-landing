"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AdminSizeSelector from "./AdminSizeSelector";

type ApproveButtonProps = {
  applicationId: string | number;
  currentSize?: "small" | "medium" | "large" | null;
};

export default function ApproveButton({
  applicationId,
  currentSize,
}: ApproveButtonProps) {
  const router = useRouter();
  const [selectedSize, setSelectedSize] = useState<
    "small" | "medium" | "large" | ""
  >(currentSize ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isApproved, setIsApproved] = useState(false);

  const handleApprove = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/applications/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: String(applicationId),
          size: selectedSize,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(errorBody || "No se pudo aprobar la solicitud.");
      }

      setIsApproved(true);
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo aprobar la solicitud.";
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-2">
      <AdminSizeSelector
        applicationId={applicationId}
        currentSize={currentSize}
        onChange={({ size }) => setSelectedSize(size)}
      />
      <button
        type="button"
        onClick={handleApprove}
        disabled={!selectedSize || isSubmitting || isApproved}
        className="w-full rounded-full bg-emerald-400/90 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-900 shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isApproved ? "Aprobada" : "Aprobar Solicitud"}
      </button>
      {errorMessage && (
        <p className="rounded-2xl border border-red-400/40 bg-red-400/10 px-3 py-2 text-[11px] text-red-200">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
