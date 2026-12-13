import {
  AlertTriangle,
  Check,
  Link2,
  Lock,
  MessageSquarePlus,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";
import { findDuplicateByName, findSimilarProducts } from "@/lib/duplicateCheck";

export function QueFaltaPage() {
  const {
    ciclos,
    categorias,
    productos,
    lugares,
    itemsCiclo,
    toggleItemFalta,
    updateItemNote,
    addProducto,
  } = useHogar();

  const [searchParams] = useSearchParams();
  const listaParam = searchParams.get("lista");

  const openCycles = ciclos.filter((c) => c.estado !== "cerrado");
  const [selectedCycleId, setSelectedCycleId] = useState<string>(
    listaParam || openCycles[0]?.id || "",
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [search, setSearch] = useState("");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState("");

  // Modal nuevo producto
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    const onQuickAdd = () => setShowAddModal(true);
    window.addEventListener("hogar:quick-add", onQuickAdd);
    return () => window.removeEventListener("hogar:quick-add", onQuickAdd);
  }, []);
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

  const buyerAddedItems = useMemo(() => {
    if (!activeCycle) return [];
    const catMap = new Map(categorias.map((c) => [c.id, c]));
    const prodMap = new Map(productos.map((p) => [p.id, p]));
    return itemsCiclo
      .filter(
        (it) => it.ciclo_id === activeCycle.id && it.agregado_por_comprador,
      )
      .map((item) => {
        const producto = prodMap.get(item.producto_id);
        if (!producto) return null;
        const cat = catMap.get(producto.categoria_id);
        return {
          item,
          producto,
          categoriaNombre: cat?.nombre ?? "Otros",
        };
      })
      .filter(
        (
          entry,
        ): entry is {
          item: (typeof itemsCiclo)[number];
          producto: (typeof productos)[number];
          categoriaNombre: string;
        } => entry !== null,
      );
  }, [activeCycle, itemsCiclo, productos, categorias]);

  const duplicates = useMemo(
    () => findSimilarProducts(newName, productos),
    [newName, productos],
  );
  const exactDuplicate = useMemo(
    () => findDuplicateByName(newName, productos),
    [newName, productos],
  );

  const activeLugar = lugares.find((l) => l.id === activeCycle?.lugar_id);

  const filteredByCategory = useMemo(() => {
    const q = search.trim().toLowerCase();
    const customCatOrder = activeLugar?.orden_categorias ?? [];
    const customProdOrder = activeLugar?.orden_productos ?? [];

    const orderedCats = [...categorias].sort((a, b) => {
      if (customCatOrder.length > 0) {
        const idxA = customCatOrder.indexOf(a.id);
        const idxB = customCatOrder.indexOf(b.id);
        const rankA = idxA >= 0 ? idxA : 1000 + a.orden;
        const rankB = idxB >= 0 ? idxB : 1000 + b.orden;
        return rankA - rankB;
      }
      return a.orden - b.orden;
    });

    return orderedCats
      .map((cat) => {
        const prods = productos
          .filter(
            (p) =>
              p.categoria_id === cat.id &&
              (!q || p.nombre.toLowerCase().includes(q)),
          )
          .sort((a, b) => {
            if (customProdOrder.length > 0) {
              const idxA = customProdOrder.indexOf(a.id);
              const idxB = customProdOrder.indexOf(b.id);
              if (idxA >= 0 || idxB >= 0) {
                return (idxA >= 0 ? idxA : 10000) - (idxB >= 0 ? idxB : 10000);
              }
            }
            return b.uso_count - a.uso_count;
          });
        return { cat, prods };
      })
      .filter((group) => group.prods.length > 0);
  }, [categorias, productos, search, activeLugar]);

  if (!activeCycle) {
    return (
      <div className="card-ui p-8 text-center">
        <p className="font-display text-lg font-bold text-main">
          No hay ciclos abiertos
        </p>
        <p className="mt-1 text-sm text-muted">
          Pide al Propietario o Comprador abrir un ciclo en la pestaña Ciclos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Cabecera flotante compacta */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            {openCycles.length === 1 ? (
              <h1 className="truncate font-display text-lg font-extrabold text-main">
                {activeLugar ? `📍 ${activeLugar.nombre}` : activeCycle.nombre}
              </h1>
            ) : (
              <select
                aria-label="Seleccionar ciclo abierto"
                value={activeCycle.id}
                onChange={(e) => setSelectedCycleId(e.target.value)}
                className="h-10 w-full min-w-0 truncate rounded-full border border-border bg-card px-3.5 font-display text-base font-bold text-main focus:border-primary focus:outline-none"
              >
                {openCycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="inline-flex h-9 items-center rounded-full bg-secondary-soft px-3 font-display text-xs font-extrabold text-secondary tabular-nums">
              {requestedCount}
            </span>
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
              aria-label="Compartir link"
              className="tap-press flex h-9 items-center gap-1 rounded-full bg-primary-soft px-3 font-display text-xs font-semibold text-primary hover:bg-primary hover:text-primary-fg"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copiado
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Link
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto..."
              className="h-11 w-full rounded-full border border-border bg-card pr-4 pl-10 text-base text-main focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="tap-press hidden h-11 shrink-0 items-center gap-1 rounded-full bg-primary px-4 font-display text-xs font-semibold text-primary-fg hover:bg-primary-hover md:flex"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nuevo</span>
          </button>
        </div>
      </div>

      {/* Módulo diferencial: productos agregados por el comprador */}
      {buyerAddedItems.length > 0 && (
        <section className="rounded-2xl border border-primary/30 bg-primary-soft/60 p-3">
          <h2 className="mb-2 font-display text-sm font-extrabold text-primary">
            🛒 Agregado por comprador ({buyerAddedItems.length})
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {buyerAddedItems.map(({ item, producto, categoriaNombre }) => {
              const isBought = item.estado === "comprado";
              const isUnavailable = item.estado === "no_encontrado";
              return (
                <div
                  key={item.id}
                  className="flex items-start gap-2 rounded-xl border border-primary/20 bg-card p-2.5"
                >
                  <span className="text-xl leading-none" aria-hidden="true">
                    {producto.icono}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-xs font-bold text-main">
                      {producto.nombre}
                    </p>
                    <p className="truncate text-[10px] text-muted">
                      {categoriaNombre} ·{" "}
                      <span
                        className={
                          isBought
                            ? "font-bold text-success"
                            : isUnavailable
                              ? "font-bold text-danger"
                              : "font-bold text-primary"
                        }
                      >
                        {isBought
                          ? "Comprado"
                          : isUnavailable
                            ? "No hay"
                            : "En lista"}
                      </span>
                    </p>
                    {item.nota && (
                      <p className="mt-0.5 truncate text-[10px] font-medium text-main">
                        {item.nota}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Cuadrícula por categoría */}
      <div className="space-y-6">
        {filteredByCategory.map(({ cat, prods }) => (
          <section key={cat.id} className="space-y-2.5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-main">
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
                    className={`relative flex min-h-[96px] flex-col justify-between rounded-2xl border p-2.5 transition-colors ${
                      isLocked
                        ? "border-success bg-success/18"
                        : isSelected
                          ? "border-secondary bg-secondary-soft ring-2 ring-secondary/25"
                          : "border-border bg-card"
                    }`}
                  >
                    {item && !isLocked && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingItemId(item.id);
                          setNoteInput(item.nota ?? "");
                        }}
                        aria-label={
                          item.nota
                            ? `Editar observación de ${prod.nombre}`
                            : `Agregar observación a ${prod.nombre}`
                        }
                        title={
                          item.nota
                            ? "Editar observación"
                            : "Agregar observación"
                        }
                        className={`tap-press absolute right-9 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                          item.nota
                            ? "border-secondary bg-secondary text-white"
                            : "border-border bg-card/90 text-muted hover:text-secondary"
                        }`}
                      >
                        <MessageSquarePlus
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => toggleItemFalta(activeCycle.id, prod.id)}
                      className="tap-press flex min-h-11 flex-1 flex-col items-start text-left"
                    >
                      <div className="flex w-full items-start justify-between">
                        <span
                          className="text-2xl leading-none"
                          aria-hidden="true"
                        >
                          {prod.icono}
                        </span>
                        {isLocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success px-2 py-0.5 font-display text-[10px] font-bold text-white">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Comprado
                          </span>
                        ) : isSelected ? (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-white">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 font-display text-sm font-bold leading-snug text-main">
                        {prod.nombre}
                      </p>
                      {item?.agregado_por_comprador && (
                        <span className="mt-0.5 inline-block rounded-md bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-primary">
                          Agregado por comprador
                        </span>
                      )}
                      {item?.nota ? (
                        <p className="mt-0.5 line-clamp-1 text-[11px] font-semibold text-secondary">
                          {item.nota}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-[11px] text-muted">
                          {prod.unidad_defecto}
                        </p>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Modal editar observación opcional */}
      {editingItemId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center">
          <div className="card-ui w-full max-w-md p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-main">
                Observación del pedido
              </h3>
              <button
                type="button"
                onClick={() => setEditingItemId(null)}
                aria-label="Cerrar"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-surface-alt"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="edit-note"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  Observación (opcional)
                </label>
                <input
                  id="edit-note"
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="ej. maduras, marca de siempre, sin sal"
                  className="input-ui w-full px-3 text-base"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  updateItemNote(editingItemId, "", noteInput.trim());
                  setEditingItemId(null);
                }}
                className="tap-press btn-primary-ui w-full"
              >
                Guardar observación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal agregar producto nuevo (RF-1.9 + RF-1.10 duplicados) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center">
          <div className="card-ui w-full max-w-md p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-main">
                + Agregar producto nuevo
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Cerrar"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-surface-alt"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="new-prod-name"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  Nombre del producto *
                </label>
                <input
                  id="new-prod-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="ej. Palta fuerte"
                  className="input-ui w-full px-3 text-base"
                />
              </div>

              {duplicates.length > 0 && (
                <div className="alert-warning-ui rounded-xl p-3 text-xs">
                  <p className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle
                      className="h-4 w-4 text-warning"
                      aria-hidden="true"
                    />
                    Posible duplicado encontrado:
                  </p>
                  <p className="mt-1 text-muted">
                    {duplicates.map((d) => d.nombre).join(", ")}
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="new-prod-cat"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  Categoría *
                </label>
                <select
                  id="new-prod-cat"
                  value={newCatId}
                  onChange={(e) => setNewCatId(e.target.value)}
                  className="input-ui w-full px-3 text-base"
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
                    className="mb-1 block text-xs font-semibold text-muted"
                  >
                    Ícono
                  </label>
                  <input
                    id="new-prod-icon"
                    type="text"
                    value={newIcon}
                    onChange={(e) => setNewIcon(e.target.value)}
                    className="input-ui w-full px-3 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-prod-unit"
                    className="mb-1 block text-xs font-semibold text-muted"
                  >
                    Unidad
                  </label>
                  <input
                    id="new-prod-unit"
                    type="text"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="input-ui w-full px-3 text-base"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={
                  !newName.trim() || !newCatId || Boolean(exactDuplicate)
                }
                onClick={() => {
                  if (exactDuplicate) return;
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
                className="tap-press btn-primary-ui w-full disabled:opacity-50"
              >
                Guardar y marcar como falta
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
