import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  History,
  Link2,
  Lock,
  PencilLine,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";
import { formatPen } from "@/lib/exportCycle";

const TIPO_LABELS: Record<string, string> = {
  mercado: "Mercado / Despensa",
  maquina_expendedora: "Máquina expendedora",
  reposicion: "Reposición / Otro",
  semanal: "Mercado semanal",
};

export function CyclesPage() {
  const {
    ciclos,
    itemsCiclo,
    productos,
    lugares,
    tiposLista,
    addTipoLista,
    createCiclo,
    closeCiclo,
    deleteCiclo,
    session,
  } = useHogar();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState(tiposLista[0] ?? "Mercado / Despensa");
  const [lugarId, setLugarId] = useState("");
  const [showAddTipo, setShowAddTipo] = useState(false);
  const [newTipoInput, setNewTipoInput] = useState("");
  const [copyFrom, setCopyFrom] = useState("");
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
    <div className="space-y-6">
      {canCreate && (
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
          <h1 className="font-display text-lg font-extrabold text-ink">
            Nueva lista de compra
          </h1>
          <p className="mt-0.5 text-xs text-ink-muted">
            Crea una lista desde cero o repite una anterior (mercado, máquina
            expendedora, etc.) y compártela por link.
          </p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="ej. Mercado quincena / Expendedora"
              className="min-h-11 min-w-0 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm sm:col-span-4"
            />
            <div className="flex min-w-0 gap-1.5 sm:col-span-3">
              <select
                aria-label="Tipo de lista"
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
                className="min-h-11 min-w-0 w-full flex-1 truncate rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
              >
                {tiposLista.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <button
                type="button"
                title="Agregar nuevo tipo de lista"
                onClick={() => setShowAddTipo((prev) => !prev)}
                className="tap-press flex min-h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-canvas text-ink-muted hover:text-brand"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <select
              aria-label="Lugar de compra"
              value={lugarId}
              onChange={(e) => setLugarId(e.target.value)}
              className="min-h-11 min-w-0 w-full truncate rounded-xl border border-border-subtle bg-canvas px-3 text-sm sm:col-span-3"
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
              className="min-h-11 min-w-0 w-full truncate rounded-xl border border-border-subtle bg-canvas px-3 text-sm sm:col-span-2"
            >
              <option value="">Empezar vacía</option>
              {ciclos.map((c) => (
                <option key={c.id} value={c.id}>
                  Repetir: {c.nombre}
                </option>
              ))}
            </select>
          </div>
          {showAddTipo && (
            <div className="mt-2.5 flex gap-2 rounded-xl border border-border-subtle bg-canvas p-2.5">
              <input
                type="text"
                value={newTipoInput}
                onChange={(e) => setNewTipoInput(e.target.value)}
                placeholder="Nuevo tipo (ej. Farmacia, Oficina)..."
                className="min-h-10 flex-1 rounded-lg border border-border-subtle bg-surface px-3 text-sm"
              />
              <button
                type="button"
                disabled={!newTipoInput.trim()}
                onClick={() => {
                  const clean = newTipoInput.trim();
                  addTipoLista(clean);
                  setTipo(clean);
                  setNewTipoInput("");
                  setShowAddTipo(false);
                }}
                className="tap-press rounded-lg bg-brand px-3.5 text-xs font-bold text-white disabled:opacity-50"
              >
                Guardar tipo
              </button>
            </div>
          )}
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={!nombre.trim()}
              onClick={() => {
                const created = createCiclo({
                  nombre,
                  tipo,
                  lugarId: lugarId || undefined,
                  copyFromCicloId: copyFrom || undefined,
                });
                setNombre("");
                setLugarId("");
                setCopyFrom("");
                navigate(`/que-falta?lista=${created.id}`);
              }}
              className="tap-press flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-50"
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
        <h2 className="font-display text-base font-bold text-ink">
          Listas activas ({activeCycles.length})
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {activeCycles.map((c) => {
            const items = itemsCiclo.filter((i) => i.ciclo_id === c.id);
            const total = items.length;
            const comprados = items.filter((i) => i.estado === "comprado").length;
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
                className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                        {TIPO_LABELS[c.tipo] ?? c.tipo}
                        {listLugar ? ` · 📍 ${listLugar.nombre}` : ""}
                      </span>
                      <h3 className="font-display text-lg font-extrabold text-ink">
                        {c.nombre}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        allDone
                          ? "bg-comprado-soft text-comprado"
                          : c.estado === "en_compra"
                            ? "bg-brand-soft text-brand"
                            : "bg-falta-soft text-falta"
                      }`}
                    >
                      {allDone && (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {allDone
                        ? "Compra lista"
                        : c.estado === "en_compra"
                          ? "Comprando"
                          : "Abierta"}
                    </span>
                  </div>

                  {/* Estatus en tiempo real */}
                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-comprado">
                        {comprados} comprados
                      </span>
                      {noDisponibles > 0 && (
                        <span className="text-no-encontrado">
                          {noDisponibles} no disponibles
                        </span>
                      )}
                      <span className="text-falta">
                        {pendientes} pendientes
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className="h-full rounded-full bg-comprado transition-[width] duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Acciones de compartir y editar */}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
                  <button
                    type="button"
                    onClick={() => handleCopyShareLink(c.id, c.share_token)}
                    className="tap-press flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-bold text-white hover:bg-brand-hover"
                  >
                    {copiedId === c.id ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ¡Link copiado!
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar link comprador
                      </>
                    )}
                  </button>

                  <a
                    href={`#/compartir/${c.share_token}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir vista del comprador en nueva pestaña"
                    className="tap-press flex min-h-10 items-center justify-center gap-1 rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-bold text-ink hover:bg-surface-subtle"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    Probar link
                  </a>

                  <button
                    type="button"
                    onClick={() => navigate(`/que-falta?lista=${c.id}`)}
                    className="tap-press flex min-h-10 items-center justify-center gap-1 rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-bold text-ink hover:bg-surface-subtle"
                  >
                    <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                    Editar
                  </button>

                  {canCreate && (
                    <>
                      <button
                        type="button"
                        onClick={() => setClosingCycleId(c.id)}
                        className="tap-press flex min-h-10 items-center justify-center rounded-xl border border-border-subtle px-3 text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
                      >
                        Cerrar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeletingCycle({ id: c.id, nombre: c.nombre })
                        }
                        aria-label={`Eliminar lista ${c.nombre}`}
                        title="Eliminar lista"
                        className="tap-press flex min-h-10 w-10 items-center justify-center rounded-xl border border-border-subtle text-ink-muted hover:border-no-encontrado/40 hover:bg-no-encontrado-soft hover:text-no-encontrado"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="space-y-2.5">
        <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-ink">
          <History className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          Historial de listas cerradas (reutilizables)
        </h2>
        <div className="space-y-2.5">
          {closedCycles.map((c) => {
            const items = itemsCiclo.filter((i) => i.ciclo_id === c.id);
            const total = items.reduce(
              (acc, it) => acc + (it.precio_centimos ?? 0),
              0,
            );
            return (
              <div
                key={c.id}
                className="rounded-2xl border border-border-subtle bg-surface p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                    <Lock
                      className="h-3.5 w-3.5 text-ink-muted"
                      aria-hidden="true"
                    />
                    {c.nombre}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-ink-muted tabular-nums-pen">
                      {total > 0 ? formatPen(total) : `${items.length} ítems`}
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
                          className="tap-press inline-flex items-center gap-1 rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand"
                        >
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Repetir lista
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeletingCycle({ id: c.id, nombre: c.nombre })
                          }
                          aria-label={`Eliminar lista ${c.nombre}`}
                          title="Eliminar lista"
                          className="tap-press inline-flex items-center justify-center rounded-lg p-1.5 text-ink-muted hover:bg-no-encontrado-soft hover:text-no-encontrado"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {items.map((it) => {
                    const prod = productos.find((p) => p.id === it.producto_id);
                    return (
                      <span
                        key={it.id}
                        className="rounded-lg bg-surface-subtle px-2 py-0.5 text-xs text-ink-muted"
                      >
                        {prod?.icono} {prod?.nombre}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal cerrar lista */}
      {closingCycleId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-surface p-5 shadow-xl">
            <h3 className="font-display text-lg font-extrabold text-ink">
              Cerrar lista de compra
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Si quedaron productos pendientes o no disponibles, ¿qué deseas hacer
              con ellos?
            </p>
            <div className="mt-3 space-y-2">
              <label className="flex items-center gap-2 rounded-xl border border-border-subtle p-3 text-sm">
                <input
                  type="radio"
                  name="transferMode"
                  checked={transferMode === "new"}
                  onChange={() => setTransferMode("new")}
                />
                <span>Pasarlos a una nueva lista</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-border-subtle p-3 text-sm">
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
                className="min-h-10 rounded-xl border border-border-subtle px-4 text-xs font-bold text-ink-muted"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  closeCiclo(closingCycleId, transferMode);
                  setClosingCycleId(null);
                }}
                className="min-h-10 rounded-xl bg-brand px-4 text-xs font-bold text-white"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-surface p-5 shadow-xl">
            <h3 className="font-display text-lg font-extrabold text-ink">
              ¿Eliminar lista?
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Se eliminará{" "}
              <span className="font-bold text-ink">{deletingCycle.nombre}</span>{" "}
              y su link compartido dejará de funcionar. Esta acción no se puede
              deshacer.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCycle(null)}
                className="min-h-10 rounded-xl border border-border-subtle px-4 text-xs font-bold text-ink-muted"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCiclo(deletingCycle.id);
                  setDeletingCycle(null);
                }}
                className="min-h-10 rounded-xl bg-no-encontrado px-4 text-xs font-bold text-white"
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
