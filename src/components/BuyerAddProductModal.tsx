import { AlertTriangle, ArrowLeft, Check, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { findDuplicateByName, findSimilarProducts } from "@/lib/duplicateCheck";
import { semanticSearchProducts } from "@/lib/semanticSearch";
import type { Categoria, EstadoItem, Producto } from "@/types/hogar";

export interface NewBuyerProductInput {
  nombre: string;
  categoriaId: string;
  icono: string;
  unidad: string;
}

interface BuyerAddProductModalProps {
  open: boolean;
  onClose: () => void;
  productos: Producto[];
  categorias: Categoria[];
  existingProductIds: Set<string>;
  onAddProduct: (producto: Producto, estado: EstadoItem) => void;
  onCreateAndAddProduct?: (
    input: NewBuyerProductInput,
    estado: EstadoItem,
  ) => void | Promise<void>;
}

export function BuyerAddProductModal({
  open,
  onClose,
  productos,
  categorias,
  existingProductIds,
  onAddProduct,
  onCreateAndAddProduct,
}: BuyerAddProductModalProps) {
  const [query, setQuery] = useState("");
  const [selectedCatId, setSelectedCatId] = useState("all");
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCatId, setNewCatId] = useState("");
  const [newIcon, setNewIcon] = useState("📦");
  const [newUnit, setNewUnit] = useState("unidad");
  const [submittingNew, setSubmittingNew] = useState(false);

  const results = useMemo(
    () =>
      semanticSearchProducts({
        productos,
        categorias,
        query,
        categoriaId: selectedCatId,
      }),
    [productos, categorias, query, selectedCatId],
  );

  const similarProducts = useMemo(
    () => (creatingNew ? findSimilarProducts(newName, productos) : []),
    [creatingNew, newName, productos],
  );

  const exactDuplicate = useMemo(
    () => (creatingNew ? findDuplicateByName(newName, productos) : undefined),
    [creatingNew, newName, productos],
  );

  const openCreateForm = (prefillName?: string) => {
    const defaultCat =
      selectedCatId !== "all" ? selectedCatId : (categorias[0]?.id ?? "");
    const matchedCat = categorias.find((c) => c.id === defaultCat);
    setNewName((prefillName ?? query).trim());
    setNewCatId(defaultCat);
    setNewIcon(matchedCat?.icono || "📦");
    setNewUnit("unidad");
    setCreatingNew(true);
  };

  const handleClose = () => {
    setCreatingNew(false);
    onClose();
  };

  const handleCreateSubmit = async (estado: EstadoItem) => {
    if (
      !onCreateAndAddProduct ||
      !newName.trim() ||
      !newCatId ||
      submittingNew
    ) {
      return;
    }
    if (exactDuplicate) {
      onAddProduct(exactDuplicate, estado);
      setCreatingNew(false);
      setNewName("");
      setQuery("");
      return;
    }
    setSubmittingNew(true);
    try {
      await onCreateAndAddProduct(
        {
          nombre: newName.trim(),
          categoriaId: newCatId,
          icono: newIcon.trim() || "📦",
          unidad: newUnit.trim() || "unidad",
        },
        estado,
      );
      setCreatingNew(false);
      setNewName("");
      setQuery("");
    } finally {
      setSubmittingNew(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-surface shadow-xl sm:rounded-2xl">
        {/* Cabecera del modal */}
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-ink">
              {creatingNew ? "Nuevo producto" : "Agregar producto a la lista"}
            </h3>
            <p className="text-[11px] text-ink-muted">
              {creatingNew
                ? "Se creará en el catálogo y se marcará como agregado por el comprador"
                : "Se marcará como agregado por el comprador"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {creatingNew ? (
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            <button
              type="button"
              onClick={() => setCreatingNew(false)}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Volver al catálogo
            </button>

            <div>
              <label
                htmlFor="buyer-new-prod-name"
                className="mb-1 block text-xs font-semibold text-ink-muted"
              >
                Nombre del producto *
              </label>
              <input
                id="buyer-new-prod-name"
                type="text"
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="ej. Yogurt griego natural"
                className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            {similarProducts.length > 0 && (
              <div className="rounded-xl border border-pendiente/40 bg-pendiente-soft p-3 text-xs text-pendiente">
                <p className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  {exactDuplicate
                    ? "Este producto ya existe en el catálogo:"
                    : "Posible producto similar:"}
                </p>
                <p className="mt-1">
                  {similarProducts.map((d) => d.nombre).join(", ")}
                </p>
              </div>
            )}

            <div>
              <label
                htmlFor="buyer-new-prod-cat"
                className="mb-1 block text-xs font-semibold text-ink-muted"
              >
                Categoría *
              </label>
              <select
                id="buyer-new-prod-cat"
                value={newCatId}
                onChange={(e) => {
                  const catId = e.target.value;
                  setNewCatId(catId);
                  const cat = categorias.find((c) => c.id === catId);
                  if (
                    cat &&
                    (!newIcon ||
                      newIcon === "📦" ||
                      categorias.some((c) => c.icono === newIcon))
                  ) {
                    setNewIcon(cat.icono || "📦");
                  }
                }}
                className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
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
                  htmlFor="buyer-new-prod-icon"
                  className="mb-1 block text-xs font-semibold text-ink-muted"
                >
                  Ícono
                </label>
                <input
                  id="buyer-new-prod-icon"
                  type="text"
                  value={newIcon}
                  onChange={(e) => setNewIcon(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="buyer-new-prod-unit"
                  className="mb-1 block text-xs font-semibold text-ink-muted"
                >
                  Unidad
                </label>
                <input
                  id="buyer-new-prod-unit"
                  type="text"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  placeholder="unidad, kg, litro..."
                  className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                disabled={!newName.trim() || !newCatId || submittingNew}
                onClick={() => void handleCreateSubmit("pendiente_de_comprar")}
                className="tap-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-brand/40 bg-brand-soft px-3 text-xs font-bold text-brand disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {exactDuplicate ? "Agregar a lista" : "Crear y agregar"}
              </button>
              <button
                type="button"
                disabled={!newName.trim() || !newCatId || submittingNew}
                onClick={() => void handleCreateSubmit("comprado")}
                className="tap-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-comprado px-3 text-xs font-bold text-white disabled:opacity-50"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                {exactDuplicate ? "Marcar comprado" : "Crear y comprado"}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Buscador semántico y filtro por categoría */}
            <div className="space-y-2 border-b border-border-subtle px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar (ej. pollo, desayuno, limpieza...)"
                    className="min-h-10 w-full rounded-xl border border-border-subtle bg-canvas pr-8 pl-9 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="Limpiar búsqueda"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-ink-muted hover:text-ink"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {onCreateAndAddProduct && categorias.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openCreateForm()}
                    className="tap-press inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-brand/30 bg-brand-soft px-3 text-xs font-bold text-brand hover:bg-brand/15"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Nuevo
                  </button>
                )}
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCatId("all")}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                    selectedCatId === "all"
                      ? "bg-brand text-white"
                      : "border border-border-subtle bg-canvas text-ink-muted"
                  }`}
                >
                  Todas
                </button>
                {categorias.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCatId(cat.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                      selectedCatId === cat.id
                        ? "bg-brand text-white"
                        : "border border-border-subtle bg-canvas text-ink-muted"
                    }`}
                  >
                    <span aria-hidden="true">{cat.icono}</span>
                    <span>{cat.nombre}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Resultados */}
            <div className="flex-1 overflow-y-auto p-3">
              {results.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-ink-muted">
                    No se encontraron productos para esa búsqueda.
                  </p>
                  {onCreateAndAddProduct && categorias.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openCreateForm(query)}
                      className="tap-press mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      {query.trim()
                        ? `Crear "${query.trim()}" como nuevo producto`
                        : "Crear nuevo producto"}
                    </button>
                  )}
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {results.map(({ producto, categoriaNombre }) => {
                    const alreadyInList = existingProductIds.has(producto.id);
                    return (
                      <li
                        key={producto.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas/60 px-3 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-lg"
                            aria-hidden="true"
                          >
                            {producto.icono}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-ink">
                              {producto.nombre}
                            </p>
                            <p className="truncate text-[11px] text-ink-muted">
                              {categoriaNombre} · {producto.unidad_defecto}
                            </p>
                          </div>
                        </div>

                        {alreadyInList ? (
                          <span className="shrink-0 rounded-lg bg-surface px-2.5 py-1 text-[11px] font-bold text-ink-muted">
                            En lista
                          </span>
                        ) : (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onAddProduct(producto, "pendiente_de_comprar")
                              }
                              className="tap-press inline-flex min-h-8 items-center gap-1 rounded-lg border border-brand/30 bg-brand-soft px-2.5 text-xs font-bold text-brand"
                            >
                              <Plus
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Lista
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddProduct(producto, "comprado")}
                              aria-label={`Agregar ${producto.nombre} como comprado`}
                              title="Agregar y marcar comprado"
                              className="tap-press inline-flex h-8 w-8 items-center justify-center rounded-lg bg-comprado text-white"
                            >
                              <Check className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
