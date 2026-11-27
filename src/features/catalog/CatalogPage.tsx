import {
  ArrowDown,
  ArrowUp,
  Layers,
  MapPin,
  Package,
  Plus,
  Search,
  Tag,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useHogar } from "@/context/HogarContext";

type CatalogTab = "productos" | "categorias" | "lugares" | "tipos";

const QUICK_ICONS = ["📦", "🥛", "🥦", "🍎", "🍗", "🍚", "🧽", "🥤", "🍫"];

export function CatalogPage() {
  const {
    productos,
    categorias,
    lugares,
    tiposLista,
    addProducto,
    removeProducto,
    addCategoria,
    reorderCategoria,
    addLugar,
    removeLugar,
    addTipoLista,
    removeTipoLista,
    session,
  } = useHogar();

  const isOwner = session.usuario?.rol === "propietario";
  const [activeTab, setActiveTab] = useState<CatalogTab>("productos");

  // Productos state
  const [searchProd, setSearchProd] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [newProdName, setNewProdName] = useState("");
  const [newProdCat, setNewProdCat] = useState(categorias[0]?.id ?? "");
  const [newProdUnit, setNewProdUnit] = useState("unidad");
  const [newProdIcon, setNewProdIcon] = useState("📦");

  // Categorías state
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("📦");

  // Lugares state
  const [newLugar, setNewLugar] = useState("");

  // Tipos state
  const [newTipo, setNewTipo] = useState("");

  const filteredProducts = useMemo(() => {
    const q = searchProd.trim().toLowerCase();
    return productos.filter(
      (p) =>
        (catFilter === "all" || p.categoria_id === catFilter) &&
        (!q || p.nombre.toLowerCase().includes(q)),
    );
  }, [productos, searchProd, catFilter]);

  const tabs: Array<{
    id: CatalogTab;
    label: string;
    count: number;
    icon: typeof Package;
  }> = [
    { id: "productos", label: "Productos", count: productos.length, icon: Package },
    { id: "categorias", label: "Categorías", count: categorias.length, icon: Layers },
    { id: "lugares", label: "Lugares", count: lugares.length, icon: MapPin },
    { id: "tipos", label: "Tipos de lista", count: tiposLista.length, icon: Tag },
  ];

  return (
    <div className="space-y-5">
      {/* Cabecera y pestañas */}
      <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
        <h1 className="font-display text-xl font-extrabold text-ink">
          Catálogo y configuración
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Administra los productos disponibles, el orden de categorías, tus
          lugares habituales y los tipos de lista.
        </p>

        <div
          role="tablist"
          aria-label="Secciones del catálogo"
          className="mt-4 flex flex-wrap gap-2"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`tap-press flex min-h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-bold ${
                  selected
                    ? "bg-brand text-white"
                    : "border border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums-pen ${
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-surface-subtle text-ink-muted"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab: Productos */}
      {activeTab === "productos" && (
        <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
          <div className="grid gap-2.5 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchProd}
                onChange={(e) => setSearchProd(e.target.value)}
                placeholder="Buscar producto..."
                className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas pr-3 pl-9 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>
            <select
              aria-label="Filtrar por categoría"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 text-sm sm:col-span-4"
            >
              <option value="all">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icono} {c.nombre}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-end text-xs font-semibold text-ink-muted sm:col-span-3">
              {filteredProducts.length} productos
            </div>
          </div>

          {/* Alta rápida de producto */}
          <div className="rounded-xl border border-border-subtle bg-canvas p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-muted">
              Agregar producto al catálogo
            </p>
            <div className="grid gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
                placeholder="Nombre del producto (ej. Agua mineral 600ml)"
                className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-sm sm:col-span-4"
              />
              <select
                aria-label="Categoría del producto"
                value={newProdCat}
                onChange={(e) => setNewProdCat(e.target.value)}
                className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-sm sm:col-span-3"
              >
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icono} {c.nombre}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newProdUnit}
                onChange={(e) => setNewProdUnit(e.target.value)}
                placeholder="Unidad (kg, botella)"
                className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-sm sm:col-span-2"
              />
              <select
                aria-label="Ícono"
                value={newProdIcon}
                onChange={(e) => setNewProdIcon(e.target.value)}
                className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2 text-center text-base sm:col-span-1"
              >
                {QUICK_ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!newProdName.trim()}
                onClick={() => {
                  addProducto({
                    nombre: newProdName,
                    categoriaId: newProdCat || categorias[0]?.id || "cat-1",
                    icono: newProdIcon,
                    unidad: newProdUnit || "unidad",
                  });
                  setNewProdName("");
                }}
                className="tap-press flex min-h-10 items-center justify-center gap-1 rounded-xl bg-brand px-3 text-xs font-bold text-white hover:bg-brand-hover disabled:opacity-50 sm:col-span-2"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Agregar
              </button>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p) => {
              const cat = categorias.find((c) => c.id === p.categoria_id);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="text-lg" aria-hidden="true">
                      {p.icono}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {p.nombre}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {cat?.nombre ?? "Sin categoría"} · {p.unidad_defecto}
                      </p>
                    </div>
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => removeProducto(p.id)}
                      aria-label={`Quitar ${p.nombre}`}
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-no-encontrado-soft hover:text-no-encontrado"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab: Categorías */}
      {activeTab === "categorias" && (
        <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
          <div>
            <h2 className="font-display text-base font-extrabold text-ink">
              Categorías y orden de visualización
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Orden en que aparecen al armar un pedido.
            </p>
          </div>

          {isOwner && (
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Ícono de categoría"
                value={newCatIcon}
                onChange={(e) => setNewCatIcon(e.target.value)}
                className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 text-base"
              >
                {QUICK_ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Nueva categoría (ej. Snacks, Bebidas frías)"
                className="min-h-11 flex-1 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
              />
              <button
                type="button"
                disabled={!newCatName.trim()}
                onClick={() => {
                  addCategoria({ nombre: newCatName, icono: newCatIcon });
                  setNewCatName("");
                }}
                className="tap-press flex min-h-11 items-center gap-1 rounded-xl bg-brand px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </button>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {categorias.map((cat, idx) => (
              <div
                key={cat.id}
                className="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5"
              >
                <span className="text-sm font-semibold text-ink">
                  {cat.icono} {cat.nombre}
                </span>
                {isOwner && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => reorderCategoria(cat.id, -1)}
                      aria-label={`Subir ${cat.nombre}`}
                      className="rounded-lg border border-border-subtle bg-surface p-1.5 text-ink-muted disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === categorias.length - 1}
                      onClick={() => reorderCategoria(cat.id, 1)}
                      aria-label={`Bajar ${cat.nombre}`}
                      className="rounded-lg border border-border-subtle bg-surface p-1.5 text-ink-muted disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab: Lugares de compra */}
      {activeTab === "lugares" && (
        <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
          <div>
            <h2 className="font-display text-base font-extrabold text-ink">
              Lugares de compra
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Tiendas, mercados o proveedores donde realizas tus compras.
            </p>
          </div>

          {isOwner && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newLugar}
                onChange={(e) => setNewLugar(e.target.value)}
                placeholder="ej. Wong, Mercado Central, Mayorista..."
                className="min-h-11 flex-1 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
              />
              <button
                type="button"
                disabled={!newLugar.trim()}
                onClick={() => {
                  addLugar(newLugar);
                  setNewLugar("");
                }}
                className="tap-press flex min-h-11 items-center gap-1 rounded-xl bg-brand px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </button>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {lugares.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm font-semibold text-ink"
              >
                <span>{l.nombre}</span>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => removeLugar(l.id)}
                    aria-label={`Eliminar lugar ${l.nombre}`}
                    className="rounded-lg p-1 text-ink-muted hover:bg-no-encontrado-soft hover:text-no-encontrado"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab: Tipos de lista */}
      {activeTab === "tipos" && (
        <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
          <div>
            <h2 className="font-display text-base font-extrabold text-ink">
              Tipos de lista configurables
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Etiquetas disponibles al crear una nueva lista (ej. Mercado,
              Máquina expendedora, Oficina).
            </p>
          </div>

          {isOwner && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newTipo}
                onChange={(e) => setNewTipo(e.target.value)}
                placeholder="ej. Farmacia, Ferretería, Oficina..."
                className="min-h-11 flex-1 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
              />
              <button
                type="button"
                disabled={!newTipo.trim()}
                onClick={() => {
                  addTipoLista(newTipo);
                  setNewTipo("");
                }}
                className="tap-press flex min-h-11 items-center gap-1 rounded-xl bg-brand px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {tiposLista.map((t) => (
              <div
                key={t}
                className="flex items-center gap-2 rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm font-semibold text-ink"
              >
                <span>{t}</span>
                {isOwner && tiposLista.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTipoLista(t)}
                    aria-label={`Eliminar tipo ${t}`}
                    className="rounded-lg p-1 text-ink-muted hover:bg-no-encontrado-soft hover:text-no-encontrado"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
