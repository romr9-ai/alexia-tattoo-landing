"use client";

import { useEffect, useMemo, useState } from "react";

type SizeValue = "small" | "medium" | "large" | "";

type AdminSizeSelectorProps = {
  applicationId: string | number;
  currentSize?: "small" | "medium" | "large" | null;
  onChange?: (args: { applicationId: string | number; size: SizeValue }) => void;
};

const sizeOptions: { label: string; value: SizeValue }[] = [
  { label: "Medida Pequena (10x10)", value: "small" },
  { label: "Medida Mediana (20x20)", value: "medium" },
  { label: "Medida Grande (30x30)", value: "large" },
];

export default function AdminSizeSelector({
  applicationId,
  currentSize,
  onChange,
}: AdminSizeSelectorProps) {
  const normalizedCurrent = useMemo<SizeValue>(() => {
    if (currentSize === "small" || currentSize === "medium" || currentSize === "large") {
      return currentSize;
    }
    return "";
  }, [currentSize]);

  const [selectedSize, setSelectedSize] = useState<SizeValue>(normalizedCurrent);
  useEffect(() => {
    setSelectedSize(normalizedCurrent);
  }, [normalizedCurrent]);

  return (
    <div className="space-y-3">
      <label className="block text-xs uppercase tracking-[0.3em] text-white/60">
        Medida tecnica
        <select
          value={selectedSize}
          onChange={(event) => {
            const nextValue = event.target.value as SizeValue;
            setSelectedSize(nextValue);
            onChange?.({ applicationId, size: nextValue });
          }}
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
    </div>
  );
}
