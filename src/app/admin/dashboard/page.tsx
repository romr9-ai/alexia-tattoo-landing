import ApproveButton from "../../../components/ApproveButton";
import AdminSizeSelector from "../../../components/AdminSizeSelector";
import { createSupabaseServerClient } from "../../../lib/supabaseServer";
import { updateApplicationSize } from "./actions";
import Link from "next/link";

type ApplicationRow = {
  id: string | number;
  client_name: string | null;
  tattoo_concept: string | null;
  body_zone: string | null;
  tattoo_style: string | null;
  chosen_package: string | null;
  reference_images: string[] | null;
  assigned_size: "small" | "medium" | "large" | null;
  status: "pending" | "approved" | "paid" | null;
};

type DashboardProps = {
  searchParams: Promise<{ view?: string }>;
};

export default async function AdminDashboardPage(props: DashboardProps) {
  const params = await props.searchParams;
  const view = params?.view;
  const isHistory = view === "history";

  const supabase = await createSupabaseServerClient();
  const query = supabase
    .from("applications")
    .select(
      "id, client_name, tattoo_concept, body_zone, tattoo_style, chosen_package, reference_images, assigned_size, status"
    )
    .order("created_at", { ascending: false });
  const { data, error } = isHistory
    ? await query.in("status", ["approved", "paid"])
    : await query.eq("status", "pending");

  const applications = (data ?? []) as ApplicationRow[];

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

                <AdminSizeSelector
                  applicationId={application.id}
                  currentSize={application.assigned_size}
                  onAssign={updateApplicationSize}
                />
              </div>

              <div className="mt-6">
                {isHistory ? (
                  <span
                    className={`inline-flex items-center rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] ${
                      application.status === "paid"
                        ? "bg-blue-500/15 text-blue-200"
                        : "bg-emerald-400/15 text-emerald-200"
                    }`}
                  >
                    {application.status === "paid"
                      ? "💰 Pagada"
                      : "✅ Aprobada"}
                  </span>
                ) : (
                  <ApproveButton applicationId={application.id} />
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
