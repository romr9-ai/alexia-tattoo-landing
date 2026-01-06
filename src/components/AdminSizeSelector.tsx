"use client";

import { useEffect, useMemo, useState } from "react";

type SizeValue = "small" | "medium" | "large" | "";

type AdminSizeSelectorProps = {
  applicationId: string | number;
  currentSize?: "small" | "medium" | "large" | null;
  onAssign?: (args: { applicationId: string | number; size: SizeValue }) => Promise<void> | void;
};

const sizeOptions: { label: string; value: SizeValue }[] = [
  { label: "Medida Pequena (10x10)", value: "small" },
  { label: "Medida Mediana (20x20)", value: "medium" },
  { label: "Medida Grande (30x30)", value: "large" },
];

export default function AdminSizeSelector({
  applicationId,
  currentSize,
  onAssign,
}: AdminSizeSelectorProps) {
  const normalizedCurrent = useMemo<SizeValue>(() => {
    if (currentSize === "small" || currentSize === "medium" || currentSize === "large") {
      return currentSize;
    }
    return "";
  }, [currentSize]);

  const [selectedSize, setSelectedSize] = useState<SizeValue>(normalizedCurrent);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSize(normalizedCurrent);
  }, [normalizedCurrent]);

  const hasChanged = selectedSize !== normalizedCurrent;

  const handleSave = async () => {
    if (!onAssign || !hasChanged) {
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      await onAssign({ applicationId, size: selectedSize });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo guardar la medida.";
      setErrorMessage(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <label className="block text-xs uppercase tracking-[0.3em] text-white/60">
        Medida tecnica
        <select
          value={selectedSize}
          onChange={(event) => setSelectedSize(event.target.value as SizeValue)}
          className="mt-2 w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none transition focus:border-white/40"
        >
          <option value="" disabled>
            Selecciona una medida
          </option>
          {sizeOptions.map((option) => (
            <option key={option.value} value={option.value} className="text-slate-900">
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={handleSave}
        disabled={!hasChanged || isSaving}
        className="w-full rounded-full bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSaving ? "Guardando..." : "Guardar medida"}
      </button>

      {errorMessage && (
        <p className="rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-2 text-xs text-red-300">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
