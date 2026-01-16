import { createSupabaseServerClient } from "../../../lib/supabaseServer";
import Link from "next/link";
import DashboardClient from "./DashboardClient";

type ApplicationRow = {
  id: string | number;
  client_name: string | null;
  tattoo_concept: string | null;
  body_zone: string | null;
  tattoo_style: string | null;
  chosen_package: string | null;
  reference_images: string[] | null;
  email: string | null;
  instagram_handle: string | null;
  phone_country: string | null;
  phone_number: string | null;
  availability_note: string | null;
  assigned_size: "small" | "medium" | "large" | null;
  status: "pending" | "approved" | "paid" | "rejected" | "needs_info" | null;
  quoted_price: number | null;
  total_price: number | null;
  quote_notes: string | null;
  quoted_at: string | null;
  info_request_note: string | null;
};

type DashboardProps = {
  searchParams: Promise<{ view?: string }>;
};

export default async function AdminDashboardPage(props: DashboardProps) {
  const params = await props.searchParams;
  const view = params?.view;
  const isHistory = view === "history";

  const supabase = await createSupabaseServerClient();
  const baseSelect =
    "id, client_name, tattoo_concept, body_zone, tattoo_style, chosen_package, reference_images, assigned_size, status, email, instagram_handle, phone_country, phone_number, availability_note";
  const totalPriceSelect = `${baseSelect}, total_price`;
  const quoteSelect = `${baseSelect}, quoted_price, total_price, quote_notes, quoted_at, info_request_note`;
  const fetchApplications = async (selectFields: string) => {
    const query = supabase
      .from("applications")
      .select(selectFields)
      .order("created_at", { ascending: false });
    return isHistory
      ? await query.in("status", ["approved", "paid", "rejected"])
      : await query.in("status", ["pending", "needs_info"]);
  };

  let { data, error } = await fetchApplications(quoteSelect);
  const missingQuoteColumns =
    error?.message &&
    ["quoted_price", "total_price", "quote_notes", "quoted_at", "info_request_note"].some(
      (column) => error?.message?.includes(column)
    );
  if (missingQuoteColumns) {
    ({ data, error } = await fetchApplications(totalPriceSelect));
    if (error) {
      ({ data, error } = await fetchApplications(baseSelect));
    }
  }

  const rows = Array.isArray(data) ? data : [];
  const parseNumber = (value: unknown) => {
    if (typeof value === "number" && !Number.isNaN(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      return Number.isNaN(parsed) ? null : parsed;
    }
    return null;
  };
  if (rows.length > 0) {
    console.log(
      "[AdminDashboard] raw quote values",
      rows.map((row) => ({
        id: (row as { id?: unknown }).id ?? "unknown",
        quoted_price: (row as { quoted_price?: unknown }).quoted_price ?? null,
        total_price: (row as { total_price?: unknown }).total_price ?? null,
        status: (row as { status?: unknown }).status ?? null,
      }))
    );
  }
  const applications = rows.map((row) => {
    const record = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
    return {
      ...(record as ApplicationRow),
      quoted_price: parseNumber(record.quoted_price),
      total_price: parseNumber(record.total_price),
      quote_notes: typeof record.quote_notes === "string" ? record.quote_notes : null,
      quoted_at: typeof record.quoted_at === "string" ? record.quoted_at : null,
      info_request_note:
        typeof record.info_request_note === "string" ? record.info_request_note : null,
    };
  }) as ApplicationRow[];

  return (
    <main className="min-h-screen bg-[#07060a] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#201a2e_0%,transparent_60%)] opacity-80" />
      <section className="relative mx-auto w-full max-w-6xl px-6 py-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs uppercase tracking-[0.4em] text-white/60">
              Panel admin
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">
              {isHistory ? "Historial de solicitudes" : "Solicitudes pendientes"}
            </h1>
            <p className="mt-2 text-sm text-white/70">
              {isHistory
                ? "Consulta solicitudes aprobadas y pagos registrados."
                : "Revisa cada idea y aprueba cuando estes lista para avanzar."}
            </p>
          </div>
          <div className="rounded-full border border-white/10 bg-white/5 px-5 py-2 text-xs uppercase tracking-[0.25em] text-white/70">
            {applications.length} {isHistory ? "en historial" : "pendientes"}
          </div>
        </div>

        <div className="mt-8 flex items-center gap-4 text-xs uppercase tracking-[0.3em]">
          <Link
            href="/admin/dashboard"
            className={`rounded-full border border-white/10 px-4 py-2 transition ${
              isHistory
                ? "text-white/50 hover:text-white"
                : "bg-white/10 text-white"
            }`}
          >
            Pendientes
          </Link>
          <Link
            href="/admin/dashboard?view=history"
            className={`rounded-full border border-white/10 px-4 py-2 transition ${
              isHistory
                ? "bg-white/10 text-white"
                : "text-white/50 hover:text-white"
            }`}
          >
            Historial
          </Link>
        </div>

        {error && (
          <div className="mt-8 rounded-2xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-200">
            No pudimos cargar las solicitudes. Intenta mas tarde.
          </div>
        )}

        {!error && applications.length === 0 && (
          <div className="mt-10 rounded-3xl border border-white/10 bg-white/5 p-10 text-center text-sm text-white/70">
            {isHistory
              ? "No hay solicitudes en el historial."
              : "No hay solicitudes pendientes por ahora."}
          </div>
        )}

        {!error && applications.length > 0 && (
          <DashboardClient applications={applications} isHistory={isHistory} />
        )}
      </section>
    </main>
  );
}
