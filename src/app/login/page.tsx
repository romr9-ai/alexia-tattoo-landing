"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { Lock, Mail, Loader2 } from "lucide-react";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        throw error;
      }

      router.refresh();
      router.push("/admin/dashboard");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No pudimos iniciar sesion.";
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#111827] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#1f2937_0%,transparent_55%)] opacity-80" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-lg items-center px-6">
        <div className="w-full rounded-3xl border border-white/10 bg-white/5 p-8 shadow-[0_25px_70px_rgba(0,0,0,0.45)] backdrop-blur">
          <p className="text-xs uppercase tracking-[0.4em] text-white/60">
            Acceso admin
          </p>
          <h1 className="mt-3 text-3xl font-semibold">Iniciar sesion</h1>
          <p className="mt-2 text-sm text-white/70">
            Ingresa con tus credenciales para gestionar solicitudes.
          </p>

          <form onSubmit={handleLogin} className="mt-8 space-y-5">
            <label className="block space-y-2 text-xs uppercase tracking-[0.2em] text-white/60">
              Correo
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3">
                <Mail className="h-4 w-4 text-white/60" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full bg-transparent text-sm text-white outline-none placeholder:text-white/40"
                  placeholder="admin@correo.com"
                  required
                />
              </div>
            </label>

            <label className="block space-y-2 text-xs uppercase tracking-[0.2em] text-white/60">
              Contrasena
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3">
                <Lock className="h-4 w-4 text-white/60" />
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full bg-transparent text-sm text-white outline-none placeholder:text-white/40"
                  placeholder="••••••••"
                  required
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#7c3aed_0%,#4f46e5_100%)] px-6 py-3 text-xs font-semibold uppercase tracking-[0.35em] text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isLoading ? "Accediendo" : "Entrar"}
            </button>
          </form>

          {errorMessage && (
            <p className="mt-5 rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
              {errorMessage}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
