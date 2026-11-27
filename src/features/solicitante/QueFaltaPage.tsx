import {
  AlertTriangle,
  ArrowRight,
  Check,
  ExternalLink,
  Link2,
  Lock,
  MessageSquarePlus,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";
import { findSimilarProducts } from "@/lib/duplicateCheck";

export function QueFaltaPage() {
  const {
    ciclos,
    categorias,
    productos,
    itemsCiclo,
    toggleItemFalta,
    updateItemNote,
    addProducto,
  } = useHogar();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const listaParam = searchParams.get("lista");

  const openCycles = ciclos.filter((c) => c.estado !== "cerrado");
  const [selectedCycleId, setSelectedCycleId] = useState<string>(
    listaParam || openCycles[0]?.id || "",
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [search, setSearch] = useState("");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [qtyInput, setQtyInput] = useState("");
  const [noteInput, setNoteInput] = useState("");

  // Modal nuevo producto
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCatId, setNewCatId] = useState(categorias[0]?.id ?? "");
  const [newIcon, setNewIcon] = useState("🛒");
  const [newUnit, setNewUnit] = useState("unidad");

  const activeCycle =
    openCycles.find((c) => c.id === selectedCycleId) ?? openCycles[0];

  const cycleItemsMap = useMemo(() => {
    const map = new Map(
      itemsCiclo
        .filter((it) => it.ciclo_id === activeCycle?.id)
        .map((it) => [it.producto_id, it]),
    );
    return map;
  }, [itemsCiclo, activeCycle?.id]);

  const requestedCount = cycleItemsMap.size;

  const duplicates = useMemo(
    () => findSimilarProducts(newName, productos),
    [newName, productos],
  );

  const filteredByCategory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categorias
      .map((cat) => {
        const prods = productos
          .filter(
            (p) =>
              p.categoria_id === cat.id &&
              (!q || p.nombre.toLowerCase().includes(q)),
          )
          .sort((a, b) => b.uso_count - a.uso_count);
        return { cat, prods };
      })
      .filter((group) => group.prods.length > 0);
  }, [categorias, productos, search]);

  if (!activeCycle) {
    return (
      <div className="rounded-2xl border border-border-subtle bg-surface p-8 text-center">
        <p className="font-display text-lg font-bold text-ink">
          No hay ciclos abiertos
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          Pide al Propietario o Comprador abrir un ciclo en la pestaña Ciclos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Cabecera de ciclo y resumen */}
      <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
              ¿Qué falta?
            </p>
            {openCycles.length === 1 ? (
              <h1 className="font-display text-xl font-extrabold text-ink">
                {activeCycle.nombre}
              </h1>
            ) : (
              <select
                aria-label="Seleccionar ciclo abierto"
                value={activeCycle.id}
                onChange={(e) => setSelectedCycleId(e.target.value)}
                className="mt-0.5 rounded-xl border border-border-subtle bg-canvas px-3 py-1.5 font-display text-base font-bold text-ink"
              >
                {openCycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} (
                    {c.estado === "en_compra" ? "En compra" : "Abierto"})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const url = `${window.location.origin}${window.location.pathname}#/compartir/${activeCycle.share_token}`;
                try {
                  await navigator.clipboard.writeText(url);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                } catch {
                  window.prompt("Copia este link para el comprador:", url);
                }
              }}
              className="tap-press flex min-h-10 items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-soft px-3 text-xs font-bold text-brand"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Link copiado
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Compartir link
                </>
              )}
            </button>

            <div className="rounded-xl bg-falta-soft px-3.5 py-2 text-right">
              <p className="text-xs font-semibold text-falta">Resumen</p>
              <p className="font-display text-sm font-extrabold text-falta">
                Has pedido {requestedCount}{" "}
                {requestedCount === 1 ? "producto" : "productos"}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto..."
              className="min-h-12 w-full rounded-xl border border-border-subtle bg-canvas pr-3 pl-10 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="tap-press flex min-h-12 items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nuevo</span>
          </button>
        </div>
      </div>

      {/* Cuadrícula por categoría */}
      <div className="space-y-6">
        {filteredByCategory.map(({ cat, prods }) => (
          <section key={cat.id} className="space-y-2.5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <span aria-hidden="true">{cat.icono}</span>
              <span>{cat.nombre}</span>
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {prods.map((prod) => {
                const item = cycleItemsMap.get(prod.id);
                const isSelected = Boolean(item);
                const isLocked = item?.estado === "comprado";

                return (
                  <div
                    key={prod.id}
                    className={`relative flex min-h-[116px] flex-col justify-between rounded-2xl border p-3 transition-colors ${
                      isLocked
                        ? "border-comprado bg-comprado-soft"
                        : isSelected
                          ? "border-falta bg-falta-soft ring-2 ring-falta/25"
                          : "border-border-subtle bg-surface"
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => toggleItemFalta(activeCycle.id, prod.id)}
                      className="tap-press flex flex-1 flex-col items-start text-left"
                    >
                      <div className="flex w-full items-start justify-between">
                        <span
                          className="text-3xl leading-none"
                          aria-hidden="true"
                        >
                          {prod.icono}
                        </span>
                        {isLocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-comprado px-2 py-0.5 text-[10px] font-bold text-white">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Comprado
                          </span>
                        ) : isSelected ? (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-falta text-white">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2.5 font-display text-sm font-bold leading-snug text-ink">
                        {prod.nombre}
                      </p>
                      {item?.cantidad_solicitada || item?.nota ? (
                        <p className="mt-1 line-clamp-1 text-xs font-medium text-ink-muted">
                          {[item.cantidad_solicitada, item.nota]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-[11px] text-ink-muted">
                          {prod.unidad_defecto}
                        </p>
                      )}
                    </button>

                    {item && !isLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItemId(item.id);
                          setQtyInput(item.cantidad_solicitada ?? "");
                          setNoteInput(item.nota ?? "");
                        }}
                        className="mt-2 flex min-h-8 w-full items-center justify-center gap-1 rounded-lg bg-surface/80 text-xs font-semibold text-falta hover:bg-surface"
                      >
                        <MessageSquarePlus
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        {item?.nota || item?.cantidad_solicitada
                          ? "Editar detalle"
                          : "Cantidad / nota"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Modal editar cantidad/nota opcional */}
      {editingItemId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-surface p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                Detalle opcional del pedido
              </h3>
              <button
                type="button"
                onClick={() => setEditingItemId(null)}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="edit-qty"
                  className="mb-1 block text-xs font-semibold text-ink-muted"
                >
                  Cantidad (opcional)
                </label>
                <input
                  id="edit-qty"
                  type="text"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  placeholder="ej. 2 kg, 6 latas"
                  className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-note"
                  className="mb-1 block text-xs font-semibold text-ink-muted"
                >
                  Nota (opcional)
                </label>
                <input
                  id="edit-note"
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="ej. maduras, la marca de siempre"
                  className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  updateItemNote(editingItemId, qtyInput, noteInput);
                  setEditingItemId(null);
                }}
                className="tap-press min-h-12 w-full rounded-xl bg-brand font-bold text-white"
              >
                Guardar detalle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal agregar producto nuevo (RF-1.9 + RF-1.10 duplicados) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-surface p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                + Agregar producto nuevo
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="new-prod-name"
                  className="mb-1 block text-xs font-semibold text-ink-muted"
                >
                  Nombre del producto *
                </label>
                <input
                  id="new-prod-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="ej. Palta fuerte"
                  className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                />
              </div>

              {duplicates.length > 0 && (
                <div className="rounded-xl border border-pendiente/40 bg-pendiente-soft p-3 text-xs text-pendiente">
                  <p className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    Posible duplicado encontrado:
                  </p>
                  <p className="mt-1">
                    {duplicates.map((d) => d.nombre).join(", ")}
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="new-prod-cat"
                  className="mb-1 block text-xs font-semibold text-ink-muted"
                >
                  Categoría *
                </label>
                <select
                  id="new-prod-cat"
                  value={newCatId}
                  onChange={(e) => setNewCatId(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                >
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icono} {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="new-prod-icon"
                    className="mb-1 block text-xs font-semibold text-ink-muted"
                  >
                    Ícono
                  </label>
                  <input
                    id="new-prod-icon"
                    type="text"
                    value={newIcon}
                    onChange={(e) => setNewIcon(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-prod-unit"
                    className="mb-1 block text-xs font-semibold text-ink-muted"
                  >
                    Unidad
                  </label>
                  <input
                    id="new-prod-unit"
                    type="text"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={!newName.trim() || !newCatId}
                onClick={() => {
                  const created = addProducto({
                    nombre: newName,
                    categoriaId: newCatId,
                    icono: newIcon,
                    unidad: newUnit,
                  });
                  toggleItemFalta(activeCycle.id, created.id);
                  setNewName("");
                  setShowAddModal(false);
                }}
                className="tap-press min-h-12 w-full rounded-xl bg-brand font-bold text-white disabled:opacity-50"
              >
                Guardar y marcar como falta
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Barra de siguiente paso cuando ya hay productos seleccionados */}
      {requestedCount > 0 && (
        <div className="sticky bottom-16 z-20 rounded-2xl border border-brand/30 bg-surface/95 p-3.5 shadow-lg backdrop-blur-sm md:bottom-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display text-sm font-extrabold text-ink">
                Lista lista con {requestedCount}{" "}
                {requestedCount === 1 ? "producto" : "productos"}
              </p>
              <p className="text-xs text-ink-muted">
                Envía el link a quien va a comprar o haz seguimiento en Listas.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const url = `${window.location.origin}${window.location.pathname}#/compartir/${activeCycle.share_token}`;
                  try {
                    await navigator.clipboard.writeText(url);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  } catch {
                    window.prompt("Copia este link para el comprador:", url);
                  }
                }}
                className="tap-press flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
              >
                {copiedLink ? (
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
                href={`#/compartir/${activeCycle.share_token}`}
                target="_blank"
                rel="noreferrer"
                className="tap-press flex min-h-10 items-center gap-1.5 rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-bold text-ink hover:bg-surface-subtle"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Probar link
              </a>
              <button
                type="button"
                onClick={() => navigate("/ciclos")}
                className="tap-press flex min-h-10 items-center gap-1 rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-bold text-ink hover:bg-surface-subtle"
              >
                Ver estatus
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
