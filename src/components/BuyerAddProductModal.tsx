import { Check, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { semanticSearchProducts } from "@/lib/semanticSearch";
import type { Categoria, EstadoItem, Producto } from "@/types/hogar";

interface BuyerAddProductModalProps {
  open: boolean;
  onClose: () => void;
  productos: Producto[];
  categorias: Categoria[];
  existingProductIds: Set<string>;
  onAddProduct: (producto: Producto, estado: EstadoItem) => void;
}

export function BuyerAddProductModal({
  open,
  onClose,
  productos,
  categorias,
  existingProductIds,
  onAddProduct,
}: BuyerAddProductModalProps) {
  const [query, setQuery] = useState("");
  const [selectedCatId, setSelectedCatId] = useState("all");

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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-surface shadow-xl sm:rounded-2xl">
        {/* Cabecera del modal */}
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-ink">
              Agregar producto a la lista
            </h3>
            <p className="text-[11px] text-ink-muted">
              Se marcará como agregado por el comprador
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Buscador semántico y filtro por categoría */}
        <div className="space-y-2 border-b border-border-subtle px-4 py-3">
          <div className="relative">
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
            <p className="py-8 text-center text-sm text-ink-muted">
              No se encontraron productos para esa búsqueda.
            </p>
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
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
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
      </div>
    </div>
  );
}
