import ApplicationForm from "../components/ApplicationForm";
import { Manrope, Playfair_Display } from "next/font/google";

const serif = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
});

export default function Home() {
  return (
    <main
      className={`${serif.variable} ${sans.variable} min-h-screen bg-[linear-gradient(180deg,#a78bfa_0%,#f472b6_52%,#7dd3fc_100%)] font-[var(--font-sans)] text-slate-900`}
    >
      <div className="relative min-h-screen overflow-hidden">
        <div className="pointer-events-none absolute -top-32 left-10 h-72 w-72 rounded-full bg-white/40 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-white/30 blur-3xl" />
        <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col items-center justify-center px-6 py-16">
          <header className="mb-10 text-center text-white">
            <p className="text-xs uppercase tracking-[0.45em] text-white/80">
              Studio privado
            </p>
            <h1 className="mt-3 font-[var(--font-serif)] text-3xl font-semibold tracking-[0.2em] md:text-4xl">
              LIDIA - Tattoo Artist
            </h1>
          </header>
          <ApplicationForm />
        </div>
      </div>
    </main>
  );
}
