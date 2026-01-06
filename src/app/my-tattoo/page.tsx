import { Suspense } from "react";
import MyTattooClient from "./MyTattooClient";

export default function MyTattooPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07060a] text-white">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#201a2e_0%,transparent_60%)] opacity-80" />
          <div className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center justify-center px-6 text-center">
            <p className="text-xs uppercase tracking-[0.4em] text-white/60">
              Cargando portal
            </p>
            <h1 className="mt-4 font-serif text-3xl tracking-tight">
              Preparando tu experiencia
            </h1>
            <p className="mt-3 text-sm text-white/70">
              Un momento mientras cargamos tu informacion.
            </p>
          </div>
        </div>
      }
    >
      <MyTattooClient />
    </Suspense>
  );
}
