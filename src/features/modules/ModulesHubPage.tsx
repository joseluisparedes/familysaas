import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Lock,
  PackageCheck,
  Receipt,
  Sparkles,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";

export function ModulesHubPage() {
  const {
    hogarActivo,
    comprasHabilitado,
    ciclos,
    itemsCiclo,
    session,
    availableAccountsForSession,
    selectHouseholdAccount,
  } = useHogar();
  const navigate = useNavigate();

  const activeLists = ciclos.filter((c) => c.estado !== "cerrado");
  const pendingItemsCount = itemsCiclo.filter(
    (it) =>
      activeLists.some((c) => c.id === it.ciclo_id) &&
      it.estado === "pendiente_de_comprar",
  ).length;
  const boughtItemsCount = itemsCiclo.filter(
    (it) =>
      activeLists.some((c) => c.id === it.ciclo_id) && it.estado === "comprado",
  ).length;

  return (
    <div className="space-y-6">
      {/* Cabecera de bienvenida SaaS */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Espacio activo · {hogarActivo.nombre}
            </span>
            <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-ink">
              Tus módulos
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Hola, <span className="font-semibold text-ink">{session.usuario?.nombre}</span>.
              Selecciona el módulo con el que deseas trabajar hoy.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {availableAccountsForSession.length > 1 && (
              <select
                aria-label="Cambiar de espacio u hogar"
                value={session.usuario?.id ?? ""}
                onChange={(e) => selectHouseholdAccount(e.target.value)}
                className="min-h-10 rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-bold text-ink"
              >
                {availableAccountsForSession.map(({ hogar, usuario: u }) => (
                  <option key={u.id} value={u.id}>
                    Espacio: {hogar.nombre} ({u.rol})
                  </option>
                ))}
              </select>
            )}
            {session.usuario?.rol === "propietario" && (
              <button
                type="button"
                onClick={() => navigate("/usuarios")}
                className="tap-press inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-subtle bg-canvas px-3.5 text-xs font-bold text-ink hover:bg-surface-subtle"
              >
                <Users className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                Administrar accesos
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Grilla de módulos */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Módulo 1: Listas de Mercado y Abastecimiento */}
        <article
          className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs ${
            comprasHabilitado
              ? "border-brand/30 bg-surface"
              : "border-border-subtle bg-surface-subtle/60 opacity-80"
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-white">
                <ClipboardList className="h-6 w-6" aria-hidden="true" />
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                  comprasHabilitado
                    ? "bg-comprado-soft text-comprado"
                    : "bg-surface-subtle text-ink-muted"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {comprasHabilitado ? "Activo" : "Desactivado"}
              </span>
            </div>

            <h2 className="mt-4 font-display text-lg font-extrabold text-ink">
              Listas de Mercado y Pedidos
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Crea listas reutilizables (mercado, máquina expendedora, reposición)
              y comparte un link directo para que compren sin necesitar cuenta.
            </p>

            {comprasHabilitado && (
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-canvas p-3 text-center">
                <div>
                  <p className="font-display text-lg font-extrabold text-ink tabular-nums-pen">
                    {activeLists.length}
                  </p>
                  <p className="text-[11px] font-medium text-ink-muted">
                    Listas activas
                  </p>
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold text-falta tabular-nums-pen">
                    {pendingItemsCount}
                  </p>
                  <p className="text-[11px] font-medium text-ink-muted">
                    Por comprar
                  </p>
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold text-comprado tabular-nums-pen">
                    {boughtItemsCount}
                  </p>
                  <p className="text-[11px] font-medium text-ink-muted">
                    Comprados
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-col gap-2">
            {comprasHabilitado ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/ciclos")}
                  className="tap-press flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover"
                >
                  Abrir módulo
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/que-falta")}
                  className="tap-press flex min-h-10 w-full items-center justify-center rounded-xl border border-border-subtle bg-canvas px-4 text-xs font-bold text-ink hover:bg-surface-subtle"
                >
                  Ir directo a armar pedido
                </button>
              </>
            ) : (
              <p className="text-center text-xs font-semibold text-ink-muted">
                Módulo no habilitado en tu suscripción actual.
              </p>
            )}
          </div>
        </article>

        {/* Módulos futuros (visión SaaS) */}
        <article className="flex flex-col justify-between rounded-2xl border border-dashed border-border-subtle bg-surface/60 p-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-subtle text-ink-muted">
                <Receipt className="h-6 w-6" aria-hidden="true" />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-xs font-bold text-ink-muted">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Próximamente
              </span>
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-ink">
              Control de Gastos y Presupuesto
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Consolida boletas, presupuestos mensuales por categoría y reportes
              automáticos de consumo.
            </p>
          </div>
          <p className="mt-5 text-xs font-semibold text-ink-muted">
            Disponible en próximas actualizaciones de la plataforma.
          </p>
        </article>

        <article className="flex flex-col justify-between rounded-2xl border border-dashed border-border-subtle bg-surface/60 p-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-subtle text-ink-muted">
                <PackageCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-xs font-bold text-ink-muted">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Próximamente
              </span>
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-ink">
              Stock e Inventario
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Control de stock mínimo en despensa o máquinas para generar listas
              de reposición automáticamente.
            </p>
          </div>
          <p className="mt-5 text-xs font-semibold text-ink-muted">
            Disponible en próximas actualizaciones de la plataforma.
          </p>
        </article>
      </section>
    </div>
  );
}
