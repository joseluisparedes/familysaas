import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Layers,
  ListOrdered,
  MapPin,
  Package,
  Pencil,
  Plus,
  Route,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useHogar } from "@/context/HogarContext";
import { findDuplicateByName } from "@/lib/duplicateCheck";

type CatalogTab = "productos" | "categorias" | "lugares";

const QUICK_ICONS = ["📦", "🥛", "🥦", "🍎", "🍗", "🍚", "🧽", "🥤", "🍫"];

export function CatalogPage() {
  const {
    productos,
    categorias,
    lugares,
    addProducto,
    updateProducto,
    removeProducto,
    addCategoria,
    updateCategoria,
    removeCategoria,
    reorderCategoria,
    addLugar,
    updateLugar,
    updateLugarModoRuta,
    updateLugarOrdenCategorias,
    updateLugarOrdenProductos,
    removeLugar,
    session,
  } = useHogar();

  const canManage =
    session.usuario?.rol === "propietario" ||
    session.usuario?.rol === "comprador" ||
    session.usuario?.rol === "solicitante";
  const [activeTab, setActiveTab] = useState<CatalogTab>("productos");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Productos state
  const [searchProd, setSearchProd] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [newProdName, setNewProdName] = useState("");
  const [newProdCat, setNewProdCat] = useState(categorias[0]?.id ?? "");
  const [newProdLugar, setNewProdLugar] = useState("");
  const [newProdUnit, setNewProdUnit] = useState("unidad");
  const [newProdIcon, setNewProdIcon] = useState("📦");
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [editProdDraft, setEditProdDraft] = useState({
    nombre: "",
    categoriaId: "",
    lugarId: "",
    unidad: "",
    icono: "📦",
  });

  // Categorías state
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("📦");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatDraft, setEditCatDraft] = useState({ nombre: "", icono: "📦" });

  // Lugares state
  const [newLugar, setNewLugar] = useState("");
  const [editingLugarId, setEditingLugarId] = useState<string | null>(null);
  const [editLugarDraft, setEditLugarDraft] = useState("");
  const [routeLugarId, setRouteLugarId] = useState<string | null>(null);
  const [draggedCatId, setDraggedCatId] = useState<string | null>(null);
  const [dragOverCatId, setDragOverCatId] = useState<string | null>(null);
  const [tapSequenceLugarId, setTapSequenceLugarId] = useState<string | null>(
    null,
  );
  const [tapSequenceIds, setTapSequenceIds] = useState<string[]>([]);
  const [expandedRouteCatKey, setExpandedRouteCatKey] = useState<string | null>(
    null,
  );
  const [draggedProdId, setDraggedProdId] = useState<string | null>(null);
  const [dragOverProdId, setDragOverProdId] = useState<string | null>(null);
  const [routeSearch, setRouteSearch] = useState("");
  const [routeCatFilter, setRouteCatFilter] = useState("all");
  const [routeOnlyAssigned, setRouteOnlyAssigned] = useState(false);
  const [editingPosKey, setEditingPosKey] = useState<string | null>(null);
  const [editingPosValue, setEditingPosValue] = useState("");

  const commitPositionMove = (
    ids: string[],
    fromIdx: number,
    rawPos: string,
    onSave: (nextIds: string[]) => void,
  ) => {
    setEditingPosKey(null);
    const parsed = Number.parseInt(rawPos, 10);
    if (Number.isNaN(parsed) || ids.length === 0) return;
    const clampedTargetIdx = Math.max(0, Math.min(ids.length - 1, parsed - 1));
    if (clampedTargetIdx === fromIdx) return;
    const next = [...ids];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(clampedTargetIdx, 0, moved);
    onSave(next);
  };

  const duplicateNewProd = useMemo(
    () => findDuplicateByName(newProdName, productos),
    [newProdName, productos],
  );
  const duplicateNewCat = useMemo(
    () => findDuplicateByName(newCatName, categorias),
    [newCatName, categorias],
  );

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
    {
      id: "productos",
      label: "Productos",
      count: productos.length,
      icon: Package,
    },
    {
      id: "categorias",
      label: "Categorías",
      count: categorias.length,
      icon: Layers,
    },
    { id: "lugares", label: "Lugares", count: lugares.length, icon: MapPin },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <h1 className="font-display text-xl font-extrabold text-main">
          Catálogo
        </h1>

        <div
          role="tablist"
          aria-label="Secciones del catálogo"
          className="flex gap-2 overflow-x-auto pb-1"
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
                onClick={() => {
                  setActiveTab(tab.id);
                  setFeedback(null);
                }}
                className={`tap-press flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 font-display text-xs font-semibold ${
                  selected
                    ? "bg-primary text-primary-fg"
                    : "border border-border bg-card text-muted hover:text-main"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-surface-alt text-muted"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {feedback && (
          <p className="rounded-xl bg-danger/18 px-3 py-2 text-xs font-semibold text-danger">
            {feedback}
          </p>
        )}
      </div>

      {/* Tab: Productos */}
      {activeTab === "productos" && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="grid gap-2.5 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchProd}
                onChange={(e) => setSearchProd(e.target.value)}
                placeholder="Buscar producto..."
                className="min-h-11 w-full rounded-xl border border-border bg-canvas pr-3 pl-9 text-base text-main focus:border-primary focus:outline-none"
              />
            </div>
            <select
              aria-label="Filtrar por categoría"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="min-h-11 rounded-xl border border-border bg-canvas px-3 text-base sm:col-span-4"
            >
              <option value="all">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icono} {c.nombre}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-end text-xs font-semibold text-muted sm:col-span-3">
              {filteredProducts.length} productos
            </div>
          </div>

          {canManage && (
            <div className="rounded-xl border border-border bg-canvas p-3">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
                Agregar producto al catálogo
              </p>
              <div className="grid gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Nombre del producto (ej. Agua mineral 600ml)"
                  className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-3"
                />
                <select
                  aria-label="Categoría del producto"
                  value={newProdCat}
                  onChange={(e) => setNewProdCat(e.target.value)}
                  className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-2"
                >
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icono} {c.nombre}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Lugar habitual de compra"
                  value={newProdLugar}
                  onChange={(e) => setNewProdLugar(e.target.value)}
                  className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-2"
                >
                  <option value="">Lugar (opcional)</option>
                  {lugares.map((l) => (
                    <option key={l.id} value={l.id}>
                      📍 {l.nombre}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newProdUnit}
                  onChange={(e) => setNewProdUnit(e.target.value)}
                  placeholder="Unidad"
                  className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-2"
                />
                <select
                  aria-label="Ícono"
                  value={newProdIcon}
                  onChange={(e) => setNewProdIcon(e.target.value)}
                  className="min-h-11 rounded-xl border border-border bg-card px-2 text-center text-base sm:col-span-1"
                >
                  {QUICK_ICONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!newProdName.trim() || Boolean(duplicateNewProd)}
                  onClick={() => {
                    if (duplicateNewProd) {
                      setFeedback(
                        `Ya existe un producto llamado "${duplicateNewProd.nombre}".`,
                      );
                      return;
                    }
                    setFeedback(null);
                    addProducto({
                      nombre: newProdName,
                      categoriaId: newProdCat || categorias[0]?.id || "cat-1",
                      lugarId: newProdLugar || undefined,
                      icono: newProdIcon,
                      unidad: newProdUnit || "unidad",
                    });
                    setNewProdName("");
                    setNewProdLugar("");
                  }}
                  className="tap-press flex min-h-11 items-center justify-center gap-1 rounded-xl bg-primary px-3 text-base font-bold text-primary-fg hover:bg-primary-hover disabled:opacity-50 sm:col-span-2"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Agregar
                </button>
              </div>
              {duplicateNewProd && (
                <p className="mt-2 text-xs font-semibold text-danger">
                  Ya existe un producto con ese nombre: &ldquo;
                  {duplicateNewProd.nombre}&rdquo;.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p) => {
              const cat = categorias.find((c) => c.id === p.categoria_id);
              const lug = lugares.find((l) => l.id === p.lugar_id);
              const isEditing = editingProdId === p.id;

              if (isEditing) {
                return (
                  <div
                    key={p.id}
                    className="space-y-2 rounded-xl border border-primary/40 bg-primary-soft/30 p-3 sm:col-span-2 lg:col-span-3"
                  >
                    <div className="grid gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={editProdDraft.nombre}
                        onChange={(e) =>
                          setEditProdDraft((prev) => ({
                            ...prev,
                            nombre: e.target.value,
                          }))
                        }
                        aria-label="Editar nombre de producto"
                        className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-3"
                      />
                      <select
                        value={editProdDraft.categoriaId}
                        onChange={(e) =>
                          setEditProdDraft((prev) => ({
                            ...prev,
                            categoriaId: e.target.value,
                          }))
                        }
                        aria-label="Editar categoría de producto"
                        className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-2"
                      >
                        {categorias.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.icono} {c.nombre}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editProdDraft.lugarId}
                        onChange={(e) =>
                          setEditProdDraft((prev) => ({
                            ...prev,
                            lugarId: e.target.value,
                          }))
                        }
                        aria-label="Editar lugar habitual"
                        className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-2"
                      >
                        <option value="">Sin lugar</option>
                        {lugares.map((l) => (
                          <option key={l.id} value={l.id}>
                            📍 {l.nombre}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={editProdDraft.unidad}
                        onChange={(e) =>
                          setEditProdDraft((prev) => ({
                            ...prev,
                            unidad: e.target.value,
                          }))
                        }
                        aria-label="Editar unidad"
                        className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-2"
                      />
                      <select
                        value={editProdDraft.icono}
                        onChange={(e) =>
                          setEditProdDraft((prev) => ({
                            ...prev,
                            icono: e.target.value,
                          }))
                        }
                        aria-label="Editar ícono"
                        className="min-h-11 rounded-xl border border-border bg-card px-2 text-center text-base sm:col-span-1"
                      >
                        {QUICK_ICONS.map((ic) => (
                          <option key={ic} value={ic}>
                            {ic}
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-1.5 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => {
                            const res = updateProducto(p.id, editProdDraft);
                            if (!res.ok) {
                              setFeedback(res.error ?? null);
                              return;
                            }
                            setFeedback(null);
                            setEditingProdId(null);
                          }}
                          className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-primary px-2 text-base font-bold text-primary-fg"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingProdId(null)}
                          aria-label="Cancelar edición"
                          className="flex min-h-11 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="text-lg" aria-hidden="true">
                      {p.icono}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-main">
                        {p.nombre}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {cat?.nombre ?? "Sin categoría"} · {p.unidad_defecto}
                        {lug ? ` · 📍 ${lug.nombre}` : ""}
                      </p>
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProdId(p.id);
                          setEditProdDraft({
                            nombre: p.nombre,
                            categoriaId: p.categoria_id,
                            lugarId: p.lugar_id ?? "",
                            unidad: p.unidad_defecto,
                            icono: p.icono,
                          });
                        }}
                        aria-label={`Editar ${p.nombre}`}
                        className="rounded-lg p-1.5 text-muted hover:bg-primary-soft hover:text-primary"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeProducto(p.id)}
                        aria-label={`Eliminar ${p.nombre}`}
                        className="rounded-lg p-1.5 text-muted hover:bg-danger/18 hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab: Categorías */}
      {activeTab === "categorias" && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
          {canManage && (
            <div className="flex items-center gap-2">
              <select
                aria-label="Ícono de categoría"
                value={newCatIcon}
                onChange={(e) => setNewCatIcon(e.target.value)}
                className="min-h-11 shrink-0 rounded-xl border border-border bg-canvas px-2.5 text-base"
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
                placeholder="Nueva categoría..."
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-canvas px-3 text-base"
              />
              <button
                type="button"
                disabled={!newCatName.trim() || Boolean(duplicateNewCat)}
                onClick={() => {
                  const res = addCategoria({
                    nombre: newCatName,
                    icono: newCatIcon,
                  });
                  if (!res.ok) {
                    setFeedback(res.error ?? null);
                    return;
                  }
                  setFeedback(null);
                  setNewCatName("");
                }}
                aria-label="Agregar categoría"
                className="tap-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg disabled:opacity-50 sm:w-auto sm:gap-1 sm:px-4 sm:text-sm sm:font-bold"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Agregar</span>
              </button>
            </div>
          )}
          {duplicateNewCat && (
            <p className="text-xs font-semibold text-danger">
              Ya existe una categoría con ese nombre: &ldquo;
              {duplicateNewCat.nombre}&rdquo;.
            </p>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {categorias.map((cat, idx) => {
              const isEditing = editingCatId === cat.id;

              if (isEditing) {
                return (
                  <div
                    key={cat.id}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-primary-soft/30 p-2.5"
                  >
                    <select
                      aria-label="Editar ícono de categoría"
                      value={editCatDraft.icono}
                      onChange={(e) =>
                        setEditCatDraft((prev) => ({
                          ...prev,
                          icono: e.target.value,
                        }))
                      }
                      className="min-h-11 rounded-xl border border-border bg-card px-2 text-base"
                    >
                      {QUICK_ICONS.map((ic) => (
                        <option key={ic} value={ic}>
                          {ic}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={editCatDraft.nombre}
                      onChange={(e) =>
                        setEditCatDraft((prev) => ({
                          ...prev,
                          nombre: e.target.value,
                        }))
                      }
                      aria-label="Editar nombre de categoría"
                      className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-base"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const res = updateCategoria(cat.id, editCatDraft);
                        if (!res.ok) {
                          setFeedback(res.error ?? null);
                          return;
                        }
                        setFeedback(null);
                        setEditingCatId(null);
                      }}
                      className="flex min-h-11 items-center gap-1 rounded-xl bg-primary px-3 text-xs font-bold text-primary-fg"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Guardar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      aria-label="Cancelar"
                      className="flex min-h-11 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3.5 py-2.5"
                >
                  <span className="truncate text-sm font-semibold text-main">
                    {cat.icono} {cat.nombre}
                  </span>
                  {canManage && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => reorderCategoria(cat.id, -1)}
                        aria-label={`Subir ${cat.nombre}`}
                        className="rounded-lg border border-border bg-card p-1.5 text-muted disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === categorias.length - 1}
                        onClick={() => reorderCategoria(cat.id, 1)}
                        aria-label={`Bajar ${cat.nombre}`}
                        className="rounded-lg border border-border bg-card p-1.5 text-muted disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFeedback(null);
                          setEditingCatId(cat.id);
                          setEditCatDraft({
                            nombre: cat.nombre,
                            icono: cat.icono,
                          });
                        }}
                        aria-label={`Editar ${cat.nombre}`}
                        className="rounded-lg p-1.5 text-muted hover:bg-primary-soft hover:text-primary"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = removeCategoria(cat.id);
                          if (!res.ok) setFeedback(res.error ?? null);
                          else setFeedback(null);
                        }}
                        aria-label={`Eliminar ${cat.nombre}`}
                        className="rounded-lg p-1.5 text-muted hover:bg-danger/18 hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab: Lugares de compra */}
      {activeTab === "lugares" && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
          {canManage && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newLugar}
                onChange={(e) => setNewLugar(e.target.value)}
                placeholder="Nuevo lugar (ej. Wong, Mercado)..."
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-canvas px-3 text-base"
              />
              <button
                type="button"
                disabled={!newLugar.trim()}
                onClick={() => {
                  addLugar(newLugar);
                  setNewLugar("");
                }}
                aria-label="Agregar lugar"
                className="tap-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg disabled:opacity-50 sm:w-auto sm:gap-1 sm:px-4 sm:text-sm sm:font-bold"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Agregar</span>
              </button>
            </div>
          )}

          <div className="space-y-3">
            {lugares.map((l) => {
              const isEditing = editingLugarId === l.id;
              const isRouteOpen = routeLugarId === l.id;

              const orderedCats = (() => {
                const custom = l.orden_categorias ?? [];
                const byId = new Map(categorias.map((c) => [c.id, c]));
                const result = custom
                  .map((id) => byId.get(id))
                  .filter((c): c is NonNullable<typeof c> => Boolean(c));
                const seen = new Set(result.map((c) => c.id));
                for (const c of categorias) {
                  if (!seen.has(c.id)) result.push(c);
                }
                return result;
              })();

              const moveCatInLugar = (catIndex: number, dir: -1 | 1) => {
                const targetIdx = catIndex + dir;
                if (targetIdx < 0 || targetIdx >= orderedCats.length) return;
                const nextIds = orderedCats.map((c) => c.id);
                const tmp = nextIds[catIndex];
                nextIds[catIndex] = nextIds[targetIdx];
                nextIds[targetIdx] = tmp;
                updateLugarOrdenCategorias(l.id, nextIds);
              };

              if (isEditing) {
                return (
                  <div
                    key={l.id}
                    className="flex items-center gap-1.5 rounded-xl border border-primary/40 bg-primary-soft/30 p-2"
                  >
                    <input
                      type="text"
                      value={editLugarDraft}
                      onChange={(e) => setEditLugarDraft(e.target.value)}
                      aria-label="Editar lugar"
                      className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-2.5 text-base"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateLugar(l.id, editLugarDraft);
                        setEditingLugarId(null);
                      }}
                      aria-label="Guardar lugar"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-fg"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingLugarId(null)}
                      aria-label="Cancelar"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={l.id}
                  className="rounded-xl border border-border bg-canvas p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-main">
                      📍 {l.nombre}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setRouteLugarId(isRouteOpen ? null : l.id)
                        }
                        className={`tap-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${
                          isRouteOpen
                            ? "bg-primary text-primary-fg"
                            : "border border-border bg-card text-main hover:bg-surface-alt"
                        }`}
                      >
                        <Route className="h-3.5 w-3.5" aria-hidden="true" />
                        Orden de recorrido
                      </button>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLugarId(l.id);
                              setEditLugarDraft(l.nombre);
                            }}
                            aria-label={`Editar lugar ${l.nombre}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-primary-soft hover:text-primary"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeLugar(l.id)}
                            aria-label={`Eliminar lugar ${l.nombre}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-danger/18 hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isRouteOpen &&
                    (() => {
                      const modoRuta = l.modo_ruta ?? "categorias";
                      const lugarProds = productos.filter(
                        (p) => !p.lugar_id || p.lugar_id === l.id,
                      );
                      const orderedLugarProds = (() => {
                        const custom = l.orden_productos ?? [];
                        const byId = new Map(lugarProds.map((p) => [p.id, p]));
                        const res = custom
                          .map((id) => byId.get(id))
                          .filter((p): p is NonNullable<typeof p> =>
                            Boolean(p),
                          );
                        const seen = new Set(res.map((p) => p.id));
                        for (const p of lugarProds) {
                          if (!seen.has(p.id)) res.push(p);
                        }
                        return res;
                      })();

                      const moveLugarProd = (pIdx: number, dir: -1 | 1) => {
                        const target = pIdx + dir;
                        if (target < 0 || target >= orderedLugarProds.length)
                          return;
                        const ids = orderedLugarProds.map((p) => p.id);
                        const tmp = ids[pIdx];
                        ids[pIdx] = ids[target];
                        ids[target] = tmp;
                        updateLugarOrdenProductos(l.id, ids);
                      };

                      const activeItems =
                        modoRuta === "productos"
                          ? orderedLugarProds
                          : orderedCats;

                      const filteredRouteItems = (() => {
                        const q = routeSearch.trim().toLowerCase();
                        if (modoRuta === "categorias") {
                          return orderedCats.filter(
                            (c) => !q || c.nombre.toLowerCase().includes(q),
                          );
                        }
                        return orderedLugarProds.filter((p) => {
                          if (routeOnlyAssigned && p.lugar_id !== l.id)
                            return false;
                          if (
                            routeCatFilter !== "all" &&
                            p.categoria_id !== routeCatFilter
                          )
                            return false;
                          if (q && !p.nombre.toLowerCase().includes(q))
                            return false;
                          return true;
                        });
                      })();

                      return (
                        <div className="mt-3 space-y-3 border-t border-border pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card p-2">
                            <span className="text-xs font-bold text-main">
                              ¿Cómo ordenas tu camino en {l.nombre}?
                            </span>
                            <div
                              role="group"
                              aria-label={`Modo de recorrido en ${l.nombre}`}
                              className="inline-flex rounded-xl border border-border bg-canvas p-0.5"
                            >
                              <button
                                type="button"
                                disabled={!canManage}
                                onClick={() => {
                                  setTapSequenceLugarId(null);
                                  setTapSequenceIds([]);
                                  updateLugarModoRuta(l.id, "categorias");
                                }}
                                className={`min-h-11 rounded-lg px-3 text-xs font-bold ${
                                  modoRuta === "categorias"
                                    ? "bg-primary text-primary-fg"
                                    : "text-muted hover:text-main"
                                }`}
                              >
                                Por Categorías
                              </button>
                              <button
                                type="button"
                                disabled={!canManage}
                                onClick={() => {
                                  setTapSequenceLugarId(null);
                                  setTapSequenceIds([]);
                                  updateLugarModoRuta(l.id, "productos");
                                }}
                                className={`min-h-11 rounded-lg px-3 text-xs font-bold ${
                                  modoRuta === "productos"
                                    ? "bg-primary text-primary-fg"
                                    : "text-muted hover:text-main"
                                }`}
                              >
                                Por Productos
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-muted">
                              {tapSequenceLugarId === l.id
                                ? `Toca ${modoRuta === "productos" ? "los productos" : "las categorías"} en el orden en que caminas por ${l.nombre}:`
                                : `Arrastra ${modoRuta === "productos" ? "los productos" : "las categorías"} para ordenar tu recorrido en ${l.nombre}:`}
                            </p>
                            {canManage && (
                              <div className="flex items-center gap-1.5">
                                {tapSequenceLugarId === l.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={tapSequenceIds.length === 0}
                                      onClick={() => {
                                        const remaining = activeItems
                                          .map((item) => item.id)
                                          .filter(
                                            (id) =>
                                              !tapSequenceIds.includes(id),
                                          );
                                        const finalOrder = [
                                          ...tapSequenceIds,
                                          ...remaining,
                                        ];
                                        if (modoRuta === "productos") {
                                          updateLugarOrdenProductos(
                                            l.id,
                                            finalOrder,
                                          );
                                        } else {
                                          updateLugarOrdenCategorias(
                                            l.id,
                                            finalOrder,
                                          );
                                        }
                                        setTapSequenceLugarId(null);
                                        setTapSequenceIds([]);
                                      }}
                                      className="tap-press inline-flex min-h-11 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-bold text-primary-fg disabled:opacity-50"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      Aplicar orden ({tapSequenceIds.length}/
                                      {activeItems.length})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setTapSequenceLugarId(null);
                                        setTapSequenceIds([]);
                                      }}
                                      className="tap-press min-h-11 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-muted"
                                    >
                                      Cancelar
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTapSequenceLugarId(l.id);
                                      setTapSequenceIds([]);
                                    }}
                                    className="tap-press inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary-soft px-3 text-xs font-bold text-primary"
                                  >
                                    <ListOrdered className="h-3.5 w-3.5" />
                                    Tocar en orden (móvil)
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Buscador y filtros para ordenar rápido */}
                          <div className="grid gap-2 rounded-xl border border-border bg-card p-2.5 sm:grid-cols-12">
                            <div className="relative sm:col-span-5">
                              <Search
                                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                                aria-hidden="true"
                              />
                              <input
                                type="search"
                                value={routeSearch}
                                onChange={(e) => setRouteSearch(e.target.value)}
                                placeholder={
                                  modoRuta === "productos"
                                    ? "Buscar producto..."
                                    : "Buscar categoría..."
                                }
                                className="min-h-11 w-full rounded-lg border border-border bg-canvas pr-2 pl-8 text-base text-main focus:border-primary focus:outline-none"
                              />
                            </div>
                            {modoRuta === "productos" && (
                              <>
                                <select
                                  aria-label="Filtrar ruta por categoría"
                                  value={routeCatFilter}
                                  onChange={(e) =>
                                    setRouteCatFilter(e.target.value)
                                  }
                                  className="min-h-11 rounded-lg border border-border bg-canvas px-2 text-base text-main sm:col-span-4"
                                >
                                  <option value="all">
                                    Todas las categorías
                                  </option>
                                  {categorias.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.icono} {c.nombre}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRouteOnlyAssigned((prev) => !prev)
                                  }
                                  className={`min-h-11 rounded-lg px-2.5 text-[11px] font-bold sm:col-span-3 ${
                                    routeOnlyAssigned
                                      ? "bg-primary text-primary-fg"
                                      : "border border-border bg-canvas text-muted hover:text-main"
                                  }`}
                                >
                                  {routeOnlyAssigned
                                    ? `Solo de ${l.nombre}`
                                    : `Ver solo de ${l.nombre}`}
                                </button>
                              </>
                            )}
                          </div>

                          {tapSequenceLugarId === l.id ? (
                            <div className="space-y-3">
                              {tapSequenceIds.length > 0 && (
                                <div className="rounded-xl border border-primary/30 bg-primary-soft/40 p-2.5">
                                  <p className="mb-1.5 text-[11px] font-bold text-primary">
                                    Secuencia seleccionada (
                                    {tapSequenceIds.length}):
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {tapSequenceIds.map((id, idx) => {
                                      const item = activeItems.find(
                                        (x) => x.id === id,
                                      );
                                      if (!item) return null;
                                      return (
                                        <button
                                          key={id}
                                          type="button"
                                          onClick={() =>
                                            setTapSequenceIds((prev) =>
                                              prev.filter((x) => x !== id),
                                            )
                                          }
                                          title="Clic para quitar de la secuencia"
                                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-[11px] font-bold text-primary-fg"
                                        >
                                          <span>{idx + 1}.</span>
                                          <span>
                                            {item.icono} {item.nombre}
                                          </span>
                                          <X className="h-3 w-3 opacity-80" />
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              <div className="flex max-h-80 flex-wrap gap-2 overflow-y-auto pr-1">
                                {filteredRouteItems.map((entry) => {
                                  const seqIdx = tapSequenceIds.indexOf(
                                    entry.id,
                                  );
                                  const picked = seqIdx >= 0;
                                  return (
                                    <button
                                      key={entry.id}
                                      type="button"
                                      onClick={() => {
                                        setTapSequenceIds((prev) =>
                                          prev.includes(entry.id)
                                            ? prev.filter(
                                                (id) => id !== entry.id,
                                              )
                                            : [...prev, entry.id],
                                        );
                                      }}
                                      className={`tap-press flex min-h-11 items-center gap-2 rounded-xl border px-3 text-xs font-bold ${
                                        picked
                                          ? "border-primary bg-primary text-primary-fg"
                                          : "border-border bg-card text-main hover:border-primary/40"
                                      }`}
                                    >
                                      {picked && (
                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-primary">
                                          {seqIdx + 1}
                                        </span>
                                      )}
                                      <span>
                                        {entry.icono} {entry.nombre}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ) : modoRuta === "productos" ? (
                            <div className="max-h-96 space-y-1.5 overflow-y-auto pr-1">
                              {(
                                filteredRouteItems as typeof orderedLugarProds
                              ).map((prod) => {
                                const pIdx = orderedLugarProds.findIndex(
                                  (x) => x.id === prod.id,
                                );
                                const isDragging = draggedProdId === prod.id;
                                const isDragOver = dragOverProdId === prod.id;
                                const cat = categorias.find(
                                  (c) => c.id === prod.categoria_id,
                                );
                                return (
                                  <div
                                    key={prod.id}
                                    draggable={canManage}
                                    onDragStart={(e) => {
                                      setDraggedProdId(prod.id);
                                      e.dataTransfer.effectAllowed = "move";
                                    }}
                                    onDragOver={(e) => {
                                      e.preventDefault();
                                      if (
                                        draggedProdId &&
                                        draggedProdId !== prod.id
                                      ) {
                                        setDragOverProdId(prod.id);
                                      }
                                    }}
                                    onDragLeave={() => {
                                      if (dragOverProdId === prod.id) {
                                        setDragOverProdId(null);
                                      }
                                    }}
                                    onDrop={(e) => {
                                      e.preventDefault();
                                      setDragOverProdId(null);
                                      if (
                                        !draggedProdId ||
                                        draggedProdId === prod.id
                                      ) {
                                        setDraggedProdId(null);
                                        return;
                                      }
                                      const ids = orderedLugarProds.map(
                                        (p) => p.id,
                                      );
                                      const fromIdx =
                                        ids.indexOf(draggedProdId);
                                      const toIdx = ids.indexOf(prod.id);
                                      if (fromIdx >= 0 && toIdx >= 0) {
                                        const [moved] = ids.splice(fromIdx, 1);
                                        ids.splice(toIdx, 0, moved);
                                        updateLugarOrdenProductos(l.id, ids);
                                      }
                                      setDraggedProdId(null);
                                    }}
                                    onDragEnd={() => {
                                      setDraggedProdId(null);
                                      setDragOverProdId(null);
                                    }}
                                    className={`flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 transition-colors ${
                                      canManage
                                        ? "cursor-grab active:cursor-grabbing"
                                        : ""
                                    } ${
                                      isDragging
                                        ? "border-primary/40 opacity-50"
                                        : isDragOver
                                          ? "border-2 border-primary bg-primary-soft/40"
                                          : "border-border"
                                    }`}
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      {canManage && (
                                        <GripVertical
                                          className="h-4 w-4 shrink-0 text-muted"
                                          aria-hidden="true"
                                        />
                                      )}
                                      {canManage &&
                                      editingPosKey ===
                                        `prod:${l.id}:${prod.id}` ? (
                                        <input
                                          type="number"
                                          min={1}
                                          max={orderedLugarProds.length}
                                          autoFocus
                                          value={editingPosValue}
                                          onChange={(e) =>
                                            setEditingPosValue(e.target.value)
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              commitPositionMove(
                                                orderedLugarProds.map(
                                                  (p) => p.id,
                                                ),
                                                pIdx,
                                                editingPosValue,
                                                (nextIds) =>
                                                  updateLugarOrdenProductos(
                                                    l.id,
                                                    nextIds,
                                                  ),
                                              );
                                            } else if (e.key === "Escape") {
                                              setEditingPosKey(null);
                                            }
                                          }}
                                          onBlur={() =>
                                            commitPositionMove(
                                              orderedLugarProds.map(
                                                (p) => p.id,
                                              ),
                                              pIdx,
                                              editingPosValue,
                                              (nextIds) =>
                                                updateLugarOrdenProductos(
                                                  l.id,
                                                  nextIds,
                                                ),
                                            )
                                          }
                                          aria-label={`Nueva posición para ${prod.nombre}`}
                                          className="h-7 w-14 shrink-0 rounded-lg border-2 border-primary bg-card px-1.5 text-center font-mono text-base font-extrabold text-main focus:outline-none"
                                        />
                                      ) : canManage ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingPosKey(
                                              `prod:${l.id}:${prod.id}`,
                                            );
                                            setEditingPosValue(
                                              String(pIdx + 1),
                                            );
                                          }}
                                          title="Clic para cambiar posición (ej. mover al 25)"
                                          className="flex h-6 min-w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft px-1.5 font-mono text-xs font-extrabold text-primary hover:bg-primary hover:text-primary-fg"
                                        >
                                          {pIdx + 1}
                                        </button>
                                      ) : (
                                        <span className="flex h-6 min-w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft px-1.5 font-mono text-xs font-extrabold text-primary">
                                          {pIdx + 1}
                                        </span>
                                      )}
                                      <span className="truncate text-xs font-semibold text-main">
                                        {prod.icono} {prod.nombre}
                                      </span>
                                      {cat && (
                                        <span className="hidden truncate rounded-md bg-canvas px-1.5 py-0.5 text-[10px] text-muted sm:inline">
                                          {cat.nombre}
                                        </span>
                                      )}
                                    </div>
                                    {canManage && (
                                      <div className="flex shrink-0 gap-1">
                                        <button
                                          type="button"
                                          disabled={pIdx === 0}
                                          onClick={() =>
                                            moveLugarProd(pIdx, -1)
                                          }
                                          aria-label={`Subir ${prod.nombre}`}
                                          className="rounded-lg border border-border bg-canvas p-1 text-muted disabled:opacity-30"
                                        >
                                          <ArrowUp className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={
                                            pIdx ===
                                            orderedLugarProds.length - 1
                                          }
                                          onClick={() => moveLugarProd(pIdx, 1)}
                                          aria-label={`Bajar ${prod.nombre}`}
                                          className="rounded-lg border border-border bg-canvas p-1 text-muted disabled:opacity-30"
                                        >
                                          <ArrowDown className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="max-h-96 space-y-1.5 overflow-y-auto pr-1">
                              {(filteredRouteItems as typeof orderedCats).map(
                                (cat) => {
                                  const idx = orderedCats.findIndex(
                                    (x) => x.id === cat.id,
                                  );
                                  const isDragging = draggedCatId === cat.id;
                                  const isDragOver = dragOverCatId === cat.id;
                                  const catKey = `${l.id}:${cat.id}`;
                                  const isProdsOpen =
                                    expandedRouteCatKey === catKey;

                                  const rawCatProds = productos.filter(
                                    (p) =>
                                      p.categoria_id === cat.id &&
                                      (!p.lugar_id || p.lugar_id === l.id),
                                  );
                                  const orderedCatProds = (() => {
                                    const customProds = l.orden_productos ?? [];
                                    const byId = new Map(
                                      rawCatProds.map((p) => [p.id, p]),
                                    );
                                    const result = customProds
                                      .map((id) => byId.get(id))
                                      .filter((p): p is NonNullable<typeof p> =>
                                        Boolean(p),
                                      );
                                    const seen = new Set(
                                      result.map((p) => p.id),
                                    );
                                    for (const p of rawCatProds) {
                                      if (!seen.has(p.id)) result.push(p);
                                    }
                                    return result;
                                  })();

                                  const saveLugarProdOrder = (
                                    newCatProdIds: string[],
                                  ) => {
                                    const catSet = new Set(
                                      rawCatProds.map((p) => p.id),
                                    );
                                    const others = (
                                      l.orden_productos ?? []
                                    ).filter((id) => !catSet.has(id));
                                    updateLugarOrdenProductos(l.id, [
                                      ...others,
                                      ...newCatProdIds,
                                    ]);
                                  };

                                  const moveProdInCat = (
                                    prodIndex: number,
                                    dir: -1 | 1,
                                  ) => {
                                    const targetIdx = prodIndex + dir;
                                    if (
                                      targetIdx < 0 ||
                                      targetIdx >= orderedCatProds.length
                                    )
                                      return;
                                    const ids = orderedCatProds.map(
                                      (p) => p.id,
                                    );
                                    const tmp = ids[prodIndex];
                                    ids[prodIndex] = ids[targetIdx];
                                    ids[targetIdx] = tmp;
                                    saveLugarProdOrder(ids);
                                  };

                                  return (
                                    <div key={cat.id} className="space-y-1">
                                      <div
                                        draggable={canManage}
                                        onDragStart={(e) => {
                                          setDraggedCatId(cat.id);
                                          e.dataTransfer.effectAllowed = "move";
                                        }}
                                        onDragOver={(e) => {
                                          e.preventDefault();
                                          if (
                                            draggedCatId &&
                                            draggedCatId !== cat.id
                                          ) {
                                            setDragOverCatId(cat.id);
                                          }
                                        }}
                                        onDragLeave={() => {
                                          if (dragOverCatId === cat.id) {
                                            setDragOverCatId(null);
                                          }
                                        }}
                                        onDrop={(e) => {
                                          e.preventDefault();
                                          setDragOverCatId(null);
                                          if (
                                            !draggedCatId ||
                                            draggedCatId === cat.id
                                          ) {
                                            setDraggedCatId(null);
                                            return;
                                          }
                                          const ids = orderedCats.map(
                                            (c) => c.id,
                                          );
                                          const fromIdx =
                                            ids.indexOf(draggedCatId);
                                          const toIdx = ids.indexOf(cat.id);
                                          if (fromIdx >= 0 && toIdx >= 0) {
                                            const [moved] = ids.splice(
                                              fromIdx,
                                              1,
                                            );
                                            ids.splice(toIdx, 0, moved);
                                            updateLugarOrdenCategorias(
                                              l.id,
                                              ids,
                                            );
                                          }
                                          setDraggedCatId(null);
                                        }}
                                        onDragEnd={() => {
                                          setDraggedCatId(null);
                                          setDragOverCatId(null);
                                        }}
                                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 transition-colors ${
                                          canManage
                                            ? "cursor-grab active:cursor-grabbing"
                                            : ""
                                        } ${
                                          isDragging
                                            ? "border-primary/40 opacity-50"
                                            : isDragOver
                                              ? "border-2 border-primary bg-primary-soft/40"
                                              : "border-border"
                                        }`}
                                      >
                                        <div className="flex min-w-0 items-center gap-2">
                                          {canManage && (
                                            <GripVertical
                                              className="h-4 w-4 shrink-0 text-muted"
                                              aria-hidden="true"
                                            />
                                          )}
                                          {canManage &&
                                          editingPosKey ===
                                            `cat:${l.id}:${cat.id}` ? (
                                            <input
                                              type="number"
                                              min={1}
                                              max={orderedCats.length}
                                              autoFocus
                                              value={editingPosValue}
                                              onChange={(e) =>
                                                setEditingPosValue(
                                                  e.target.value,
                                                )
                                              }
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                  e.preventDefault();
                                                  commitPositionMove(
                                                    orderedCats.map(
                                                      (c) => c.id,
                                                    ),
                                                    idx,
                                                    editingPosValue,
                                                    (nextIds) =>
                                                      updateLugarOrdenCategorias(
                                                        l.id,
                                                        nextIds,
                                                      ),
                                                  );
                                                } else if (e.key === "Escape") {
                                                  setEditingPosKey(null);
                                                }
                                              }}
                                              onBlur={() =>
                                                commitPositionMove(
                                                  orderedCats.map((c) => c.id),
                                                  idx,
                                                  editingPosValue,
                                                  (nextIds) =>
                                                    updateLugarOrdenCategorias(
                                                      l.id,
                                                      nextIds,
                                                    ),
                                                )
                                              }
                                              aria-label={`Nueva posición para ${cat.nombre}`}
                                              className="h-7 w-14 shrink-0 rounded-lg border-2 border-primary bg-card px-1.5 text-center font-mono text-base font-extrabold text-main focus:outline-none"
                                            />
                                          ) : canManage ? (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingPosKey(
                                                  `cat:${l.id}:${cat.id}`,
                                                );
                                                setEditingPosValue(
                                                  String(idx + 1),
                                                );
                                              }}
                                              title="Clic para cambiar posición"
                                              className="flex h-6 min-w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft px-1.5 font-mono text-xs font-extrabold text-primary hover:bg-primary hover:text-primary-fg"
                                            >
                                              {idx + 1}
                                            </button>
                                          ) : (
                                            <span className="flex h-6 min-w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft px-1.5 font-mono text-xs font-extrabold text-primary">
                                              {idx + 1}
                                            </span>
                                          )}
                                          <span className="truncate text-xs font-semibold text-main">
                                            {cat.icono} {cat.nombre}
                                          </span>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                          {orderedCatProds.length > 0 && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setExpandedRouteCatKey(
                                                  isProdsOpen ? null : catKey,
                                                )
                                              }
                                              className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                                                isProdsOpen
                                                  ? "border-primary bg-primary-soft text-primary"
                                                  : "border-border bg-canvas text-muted hover:text-main"
                                              }`}
                                            >
                                              Productos (
                                              {orderedCatProds.length})
                                            </button>
                                          )}
                                          {canManage && (
                                            <>
                                              <button
                                                type="button"
                                                disabled={idx === 0}
                                                onClick={() =>
                                                  moveCatInLugar(idx, -1)
                                                }
                                                aria-label={`Subir ${cat.nombre} en ${l.nombre}`}
                                                className="rounded-lg border border-border bg-canvas p-1 text-muted disabled:opacity-30"
                                              >
                                                <ArrowUp className="h-3.5 w-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                disabled={
                                                  idx === orderedCats.length - 1
                                                }
                                                onClick={() =>
                                                  moveCatInLugar(idx, 1)
                                                }
                                                aria-label={`Bajar ${cat.nombre} en ${l.nombre}`}
                                                className="rounded-lg border border-border bg-canvas p-1 text-muted disabled:opacity-30"
                                              >
                                                <ArrowDown className="h-3.5 w-3.5" />
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      </div>

                                      {isProdsOpen && (
                                        <div className="ml-6 space-y-1 rounded-xl border border-border bg-surface-alt/60 p-2">
                                          <p className="text-[11px] font-semibold text-muted">
                                            Orden de productos en {cat.nombre} (
                                            {l.nombre}):
                                          </p>
                                          {orderedCatProds.map((prod, pIdx) => {
                                            const isProdDragging =
                                              draggedProdId === prod.id;
                                            const isProdOver =
                                              dragOverProdId === prod.id;
                                            return (
                                              <div
                                                key={prod.id}
                                                draggable={canManage}
                                                onDragStart={(e) => {
                                                  e.stopPropagation();
                                                  setDraggedProdId(prod.id);
                                                  e.dataTransfer.effectAllowed =
                                                    "move";
                                                }}
                                                onDragOver={(e) => {
                                                  e.preventDefault();
                                                  e.stopPropagation();
                                                  if (
                                                    draggedProdId &&
                                                    draggedProdId !== prod.id
                                                  ) {
                                                    setDragOverProdId(prod.id);
                                                  }
                                                }}
                                                onDrop={(e) => {
                                                  e.preventDefault();
                                                  e.stopPropagation();
                                                  setDragOverProdId(null);
                                                  if (
                                                    !draggedProdId ||
                                                    draggedProdId === prod.id
                                                  ) {
                                                    setDraggedProdId(null);
                                                    return;
                                                  }
                                                  const ids =
                                                    orderedCatProds.map(
                                                      (p) => p.id,
                                                    );
                                                  const fromIdx =
                                                    ids.indexOf(draggedProdId);
                                                  const toIdx = ids.indexOf(
                                                    prod.id,
                                                  );
                                                  if (
                                                    fromIdx >= 0 &&
                                                    toIdx >= 0
                                                  ) {
                                                    const [moved] = ids.splice(
                                                      fromIdx,
                                                      1,
                                                    );
                                                    ids.splice(toIdx, 0, moved);
                                                    saveLugarProdOrder(ids);
                                                  }
                                                  setDraggedProdId(null);
                                                }}
                                                onDragEnd={() => {
                                                  setDraggedProdId(null);
                                                  setDragOverProdId(null);
                                                }}
                                                className={`flex items-center justify-between gap-2 rounded-lg border bg-card px-2.5 py-1.5 ${
                                                  canManage
                                                    ? "cursor-grab active:cursor-grabbing"
                                                    : ""
                                                } ${
                                                  isProdDragging
                                                    ? "opacity-50"
                                                    : isProdOver
                                                      ? "border-2 border-primary"
                                                      : "border-border"
                                                }`}
                                              >
                                                <div className="flex min-w-0 items-center gap-2">
                                                  {canManage && (
                                                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted" />
                                                  )}
                                                  <span className="font-mono text-[11px] font-bold text-primary">
                                                    {idx + 1}.{pIdx + 1}
                                                  </span>
                                                  <span className="truncate text-xs text-main">
                                                    {prod.icono} {prod.nombre}
                                                  </span>
                                                </div>
                                                {canManage && (
                                                  <div className="flex shrink-0 gap-1">
                                                    <button
                                                      type="button"
                                                      disabled={pIdx === 0}
                                                      onClick={() =>
                                                        moveProdInCat(pIdx, -1)
                                                      }
                                                      aria-label={`Subir ${prod.nombre}`}
                                                      className="rounded border border-border bg-canvas p-0.5 text-muted disabled:opacity-30"
                                                    >
                                                      <ArrowUp className="h-3 w-3" />
                                                    </button>
                                                    <button
                                                      type="button"
                                                      disabled={
                                                        pIdx ===
                                                        orderedCatProds.length -
                                                          1
                                                      }
                                                      onClick={() =>
                                                        moveProdInCat(pIdx, 1)
                                                      }
                                                      aria-label={`Bajar ${prod.nombre}`}
                                                      className="rounded border border-border bg-canvas p-0.5 text-muted disabled:opacity-30"
                                                    >
                                                      <ArrowDown className="h-3 w-3" />
                                                    </button>
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  );
                                },
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
