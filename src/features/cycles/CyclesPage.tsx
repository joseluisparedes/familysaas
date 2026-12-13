import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  History,
  Link2,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";
import { formatPen } from "@/lib/exportCycle";

export function CyclesPage() {
  const {
    ciclos,
    itemsCiclo,
    lugares,
    createCiclo,
    closeCiclo,
    deleteCiclo,
    session,
  } = useHogar();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState("");
  const [lugarId, setLugarId] = useState("");
  const [copyFrom, setCopyFrom] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [closingCycleId, setClosingCycleId] = useState<string | null>(null);
  const [deletingCycle, setDeletingCycle] = useState<{
    id: string;
    nombre: string;
  } | null>(null);
  const [transferMode, setTransferMode] = useState<"none" | "new" | "existing">(
    "new",
  );

  const canCreate =
    session.usuario?.rol === "propietario" ||
    session.usuario?.rol === "comprador" ||
    session.usuario?.rol === "solicitante";

  const activeCycles = ciclos.filter((c) => c.estado !== "cerrado");
  const closedCycles = ciclos.filter((c) => c.estado === "cerrado");

  const getShareUrl = (shareToken: string) => {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#/compartir/${shareToken}`;
  };

  const handleCopyShareLink = async (cicloId: string, shareToken: string) => {
    const url = getShareUrl(shareToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(cicloId);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      window.prompt("Copia este enlace para el comprador:", url);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-lg font-extrabold text-main tabular-nums">
          Listas ({activeCycles.length})
        </h1>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="tap-press inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 font-display text-xs font-semibold text-primary-fg hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {showNewForm ? "Cerrar" : "Nueva"}
          </button>
        )}
      </div>

      {canCreate && showNewForm && (
        <div className="card-ui">
          <div className="grid gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="ej. Mercado quincena / Expendedora"
              className="input-ui min-w-0 w-full px-3 text-base sm:col-span-5"
            />
            <select
              aria-label="Lugar de compra"
              value={lugarId}
              onChange={(e) => setLugarId(e.target.value)}
              className="input-ui min-w-0 w-full truncate px-3 text-base sm:col-span-4"
            >
              <option value="">Lugar (opcional)</option>
              {lugares.map((l) => (
                <option key={l.id} value={l.id}>
                  📍 {l.nombre}
                </option>
              ))}
            </select>
            <select
              aria-label="Repetir productos de una lista anterior"
              value={copyFrom}
              onChange={(e) => setCopyFrom(e.target.value)}
              className="input-ui min-w-0 w-full truncate px-3 text-base sm:col-span-3"
            >
              <option value="">Empezar vacía</option>
              {ciclos.map((c) => (
                <option key={c.id} value={c.id}>
                  Repetir: {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={!nombre.trim()}
              onClick={() => {
                const created = createCiclo({
                  nombre,
                  tipo: "general",
                  lugarId: lugarId || undefined,
                  copyFromCicloId: copyFrom || undefined,
                });
                setNombre("");
                setLugarId("");
                setCopyFrom("");
                navigate(`/que-falta?lista=${created.id}`);
              }}
              className="tap-press btn-primary-ui flex items-center justify-center gap-1.5 px-5 text-sm disabled:opacity-50"
            >
              {copyFrom ? (
                <Copy className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              )}
              Crear y armar pedido
            </button>
          </div>
        </div>
      )}

      <section className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          {activeCycles.map((c) => {
            const items = itemsCiclo.filter((i) => i.ciclo_id === c.id);
            const total = items.length;
            const comprados = items.filter(
              (i) => i.estado === "comprado",
            ).length;
            const noDisponibles = items.filter(
              (i) => i.estado === "no_encontrado",
            ).length;
            const pendientes = total - comprados - noDisponibles;
            const pct =
              total > 0
                ? Math.round(((comprados + noDisponibles) / total) * 100)
                : 0;
            const allDone = total > 0 && pendientes === 0;

            const listLugar = lugares.find((l) => l.id === c.lugar_id);
            return (
              <article
                key={c.id}
                onClick={() => navigate(`/que-falta?lista=${c.id}`)}
                className="tap-press card-ui flex min-w-0 cursor-pointer flex-col justify-between gap-2.5 overflow-hidden hover:border-primary/50"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-base font-extrabold text-main">
                        {c.nombre}
                      </h3>
                      {listLugar && (
                        <p className="truncate text-xs text-muted">
                          📍 {listLugar.nombre}
                        </p>
                      )}
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-display text-[11px] font-semibold ${
                        allDone
                          ? "alert-success-ui"
                          : c.estado === "en_compra"
                            ? "bg-primary-soft text-primary"
                            : "bg-secondary-soft text-secondary"
                      }`}
                    >
                      {allDone && (
                        <CheckCircle2
                          className="h-3 w-3 text-success"
                          aria-hidden="true"
                        />
                      )}
                      {allDone
                        ? "Lista"
                        : c.estado === "en_compra"
                          ? "Comprando"
                          : "Abierta"}
                    </span>
                  </div>

                  {/* Barra de progreso + acciones compactas */}
                  <div className="mt-3 flex items-center gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tabular-nums">
                        <span className="text-success">
                          {comprados}/{total}
                        </span>
                        {pendientes > 0 && (
                          <span className="text-secondary">
                            {pendientes} faltan
                          </span>
                        )}
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-alt">
                        <div
                          className="h-full rounded-full bg-primary transition-[width] duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(c.id, c.share_token)}
                        aria-label={`Copiar link de ${c.nombre}`}
                        title="Copiar link"
                        className={`tap-press flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-semibold ${
                          copiedId === c.id
                            ? "bg-success text-white"
                            : "bg-primary-soft text-primary hover:bg-primary hover:text-primary-fg"
                        }`}
                      >
                        {copiedId === c.id ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedId === c.id ? "Copiado" : "Link"}</span>
                      </button>

                      {canCreate && (
                        <>
                          <button
                            type="button"
                            onClick={() => setClosingCycleId(c.id)}
                            aria-label={`Cerrar ${c.nombre}`}
                            title="Cerrar lista"
                            className="tap-press flex h-9 w-9 items-center justify-center rounded-full bg-surface-alt text-muted hover:text-main"
                          >
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeletingCycle({ id: c.id, nombre: c.nombre })
                            }
                            aria-label={`Eliminar lista ${c.nombre}`}
                            title="Eliminar lista"
                            className="tap-press flex h-9 w-9 items-center justify-center rounded-full bg-surface-alt text-muted hover:bg-danger/18 hover:text-danger"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {closedCycles.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-main">
            <History className="h-4 w-4 text-muted" aria-hidden="true" />
            Historial
          </h2>
          <div className="space-y-2.5">
            {closedCycles.map((c) => {
              const items = itemsCiclo.filter((i) => i.ciclo_id === c.id);
              const total = items.reduce(
                (acc, it) => acc + (it.precio_centimos ?? 0),
                0,
              );
              return (
                <div key={c.id} className="card-ui py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 font-display text-sm font-bold text-main">
                      <Lock
                        className="h-3.5 w-3.5 text-muted"
                        aria-hidden="true"
                      />
                      {c.nombre}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-muted tabular-nums">
                        {items.length} ítems
                        {total > 0 ? ` · ${formatPen(total)}` : ""}
                      </span>
                      {canCreate && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const created = createCiclo({
                                nombre: `${c.nombre} (nueva)`,
                                tipo: c.tipo,
                                copyFromCicloId: c.id,
                              });
                              navigate(`/que-falta?lista=${created.id}`);
                            }}
                            className="tap-press inline-flex min-h-11 items-center gap-1 rounded-xl bg-primary-soft px-3 font-display text-xs font-semibold text-primary"
                          >
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            Repetir
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeletingCycle({ id: c.id, nombre: c.nombre })
                            }
                            aria-label={`Eliminar lista ${c.nombre}`}
                            title="Eliminar lista"
                            className="tap-press inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-danger/18 hover:text-danger"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal cerrar lista */}
      {closingCycleId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="card-ui w-full max-w-md p-5">
            <h3 className="font-display text-lg font-extrabold text-main">
              Cerrar lista de compra
            </h3>
            <p className="mt-1 text-xs text-muted">
              Si quedaron productos pendientes o no disponibles, ¿qué deseas
              hacer con ellos?
            </p>
            <div className="mt-3 space-y-2">
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-border p-3 text-sm text-main">
                <input
                  type="radio"
                  name="transferMode"
                  checked={transferMode === "new"}
                  onChange={() => setTransferMode("new")}
                />
                <span>Pasarlos a una nueva lista</span>
              </label>
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-border p-3 text-sm text-main">
                <input
                  type="radio"
                  name="transferMode"
                  checked={transferMode === "none"}
                  onChange={() => setTransferMode("none")}
                />
                <span>Solo cerrar (sin transferir)</span>
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClosingCycleId(null)}
                className="min-h-11 rounded-xl border border-border px-4 text-xs font-bold text-muted hover:text-main"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  closeCiclo(closingCycleId, transferMode);
                  setClosingCycleId(null);
                }}
                className="btn-primary-ui px-4 text-xs"
              >
                Confirmar cierre
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal eliminar lista */}
      {deletingCycle && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="card-ui w-full max-w-sm p-5">
            <h3 className="font-display text-lg font-extrabold text-main">
              ¿Eliminar lista?
            </h3>
            <p className="mt-1 text-xs text-muted">
              Se eliminará{" "}
              <span className="font-bold text-main">
                {deletingCycle.nombre}
              </span>{" "}
              y su link compartido dejará de funcionar. Esta acción no se puede
              deshacer.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCycle(null)}
                className="min-h-11 rounded-xl border border-border px-4 text-xs font-bold text-muted hover:text-main"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCiclo(deletingCycle.id);
                  setDeletingCycle(null);
                }}
                className="min-h-11 rounded-xl bg-danger px-4 font-display text-xs font-semibold text-white"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
