import { ArrowRight, ClipboardList } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";

export function ModulesHubPage() {
  const {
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
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-lg font-extrabold text-main">
          Espacio
        </h1>
        {availableAccountsForSession.length > 1 && (
          <select
            aria-label="Cambiar de espacio u hogar"
            value={session.usuario?.id ?? ""}
            onChange={(e) => selectHouseholdAccount(e.target.value)}
            className="h-10 rounded-full border border-border bg-card px-3.5 text-base font-semibold text-main focus:border-primary focus:outline-none"
          >
            {availableAccountsForSession.map(({ hogar, usuario: u }) => (
              <option key={u.id} value={u.id}>
                {hogar.nombre} ({u.rol})
              </option>
            ))}
          </select>
        )}
      </div>

      <section className="grid gap-3 sm:grid-cols-2">
        <div
          role={comprasHabilitado ? "button" : undefined}
          tabIndex={comprasHabilitado ? 0 : undefined}
          onClick={() => comprasHabilitado && navigate("/ciclos")}
          onKeyDown={(e) => {
            if (comprasHabilitado && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              navigate("/ciclos");
            }
          }}
          className={`tap-press rounded-2xl border border-border bg-card p-4 transition-colors ${
            comprasHabilitado
              ? "cursor-pointer hover:border-primary/50"
              : "opacity-60"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-fg">
                <ClipboardList className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-base font-extrabold text-main">
                  Listas de Mercado
                </h2>
                {comprasHabilitado ? (
                  <p className="text-xs text-muted tabular-nums">
                    {activeLists.length} listas ·{" "}
                    <span className="font-semibold text-secondary">
                      {pendingItemsCount} pendientes
                    </span>{" "}
                    · {boughtItemsCount} listos
                  </p>
                ) : (
                  <p className="text-xs text-muted">Desactivado</p>
                )}
              </div>
            </div>

            {comprasHabilitado && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-alt text-main">
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </div>

          {comprasHabilitado && (
            <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate("/que-falta");
                }}
                className="tap-press rounded-full bg-primary-soft px-3.5 py-1.5 font-display text-xs font-semibold text-primary hover:bg-primary hover:text-primary-fg"
              >
                + Armar pedido
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate("/comprar");
                }}
                className="tap-press rounded-full bg-surface-alt px-3.5 py-1.5 font-display text-xs font-semibold text-main hover:bg-border"
              >
                Ir a comprar
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
