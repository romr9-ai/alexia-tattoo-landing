"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AdminSizeSelector from "./AdminSizeSelector";

type ApproveButtonProps = {
  applicationId: string | number;
  currentSize?: "small" | "medium" | "large" | null;
  disabled?: boolean;
};

export default function ApproveButton({
  applicationId,
  currentSize,
  disabled = false,
}: ApproveButtonProps) {
  const router = useRouter();
  const [selectedSize, setSelectedSize] = useState<
    "small" | "medium" | "large" | ""
  >(currentSize ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isApproved, setIsApproved] = useState(false);
  const [selectedPrice, setSelectedPrice] = useState<number | "">("");

  const priceGroups = [
    { label: "Pequenas", values: [1000, 1300, 1500] },
    { label: "Medianas", values: [1800, 2000, 2500] },
    { label: "Grandes", values: [3000, 3500] },
  ];
  const isPriceSelected = typeof selectedPrice === "number";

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
          total_price: selectedPrice,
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
      <label className="block text-xs uppercase tracking-[0.3em] text-white/60">
        Precio total
        <select
          value={selectedPrice === "" ? "" : String(selectedPrice)}
          onChange={(event) => {
            const value = event.target.value;
            setSelectedPrice(value ? Number(value) : "");
          }}
          className="mt-2 w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none transition focus:border-white/40"
        >
          <option value="" disabled>
            Selecciona un precio
          </option>
          {priceGroups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.values.map((value) => (
                <option key={value} value={value} className="text-slate-900">
                  {value}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={handleApprove}
        disabled={
          disabled || !selectedSize || !isPriceSelected || isSubmitting || isApproved
        }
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
