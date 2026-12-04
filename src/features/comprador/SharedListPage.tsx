import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardList,
  LayoutGrid,
  List,
  Lock,
  MessageSquarePlus,
  Plus,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  BuyerAddProductModal,
  type NewBuyerProductInput,
} from "@/components/BuyerAddProductModal";
import { useHogar } from "@/context/HogarContext";
import { findDuplicateByName } from "@/lib/duplicateCheck";
import { matchesSemanticText } from "@/lib/semanticSearch";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { broadcastLiveSync, subscribeLiveSync } from "@/lib/supabaseSync";
import type {
  Categoria,
  Ciclo,
  EstadoItem,
  ItemCiclo,
  Producto,
} from "@/types/hogar";

export function SharedListPage() {
  const { token = "" } = useParams<{ token: string }>();
  const {
    getSharedListByToken,
    markItemByShareToken,
    updateItemNote,
    addItemByShareToken,
    addProducto,
    closeCiclo,
    productos: localProductos,
    categorias: localCategorias,
  } = useHogar();

  const [onlyPending, setOnlyPending] = useState(false);
  const [lugarFilter, setLugarFilter] = useState("all");
  const [listSearch, setListSearch] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "cards">("cards");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [transferMode, setTransferMode] = useState<"none" | "new">("none");
  const [editingNoteItem, setEditingNoteItem] = useState<{
    id: string;
    nombre: string;
    nota: string;
  } | null>(null);
  const [remoteShared, setRemoteShared] = useState<{
    ciclo: Ciclo;
    hogarNombre: string;
    items: Array<{
      item: ItemCiclo;
      producto: Producto;
      categoriaNombre: string;
      categoriaOrden?: number;
      lugarNombre?: string;
      lugarModoRuta?: "categorias" | "productos";
      lugarOrdenCategorias?: string[];
      lugarOrdenProductos?: string[];
    }>;
    categorias?: Categoria[];
    catalogoProductos?: Producto[];
  } | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const loadSeqRef = useRef(0);
  const pendingMarksRef = useRef<
    Map<string, { estado: EstadoItem; until: number }>
  >(new Map());
  const pendingNotesRef = useRef<
    Map<string, { nota: string | undefined; until: number }>
  >(new Map());

  const localShared = getSharedListByToken(token);
  const shared = isSupabaseConfigured
    ? (remoteShared ?? localShared)
    : localShared;

  useEffect(() => {
    if (!isSupabaseConfigured || !token) return;
    let active = true;
    const loadRemote = async (silent = false) => {
      const seq = ++loadSeqRef.current;
      if (!silent) setLoadingRemote(true);
      try {
        const { data } = await supabase.rpc("get_shared_list_by_token", {
          p_token: token,
        });
        if (!active || !data || seq !== loadSeqRef.current) return;
        const now = Date.now();
        for (const [id, entry] of pendingMarksRef.current.entries()) {
          if (entry.until <= now) pendingMarksRef.current.delete(id);
        }
        for (const [id, entry] of pendingNotesRef.current.entries()) {
          if (entry.until <= now) pendingNotesRef.current.delete(id);
        }
        const raw = data as NonNullable<typeof remoteShared>;
        const hasPending =
          pendingMarksRef.current.size > 0 || pendingNotesRef.current.size > 0;
        const merged = hasPending
          ? {
              ...raw,
              items: raw.items.map((entry) => {
                const pendingMark = pendingMarksRef.current.get(entry.item.id);
                const pendingNote = pendingNotesRef.current.get(entry.item.id);
                if (!pendingMark && !pendingNote) return entry;
                return {
                  ...entry,
                  item: {
                    ...entry.item,
                    estado: pendingMark
                      ? pendingMark.estado
                      : entry.item.estado,
                    nota: pendingNote ? pendingNote.nota : entry.item.nota,
                  },
                };
              }),
            }
          : raw;
        setRemoteShared(merged);
      } finally {
        if (active && !silent) setLoadingRemote(false);
      }
    };
    void loadRemote(false);
    const unsub = subscribeLiveSync(() => {
      void loadRemote(true);
    });
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void loadRemote(true);
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    const pollId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadRemote(true);
      }
    }, 4000);
    return () => {
      active = false;
      unsub();
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.clearInterval(pollId);
    };
  }, [token]);

  const summary = useMemo(() => {
    if (!shared) {
      return {
        total: 0,
        comprados: 0,
        noDisponibles: 0,
        pendientes: 0,
        gastoCentimos: 0,
      };
    }
    let comprados = 0;
    let noDisponibles = 0;
    let pendientes = 0;
    let gastoCentimos = 0;
    for (const { item } of shared.items) {
      if (item.estado === "comprado") {
        comprados += 1;
        gastoCentimos += item.precio_centimos ?? 0;
      } else if (item.estado === "no_encontrado") {
        noDisponibles += 1;
      } else {
        pendientes += 1;
      }
    }
    return {
      total: shared.items.length,
      comprados,
      noDisponibles,
      pendientes,
      gastoCentimos,
    };
  }, [shared]);

  if (!shared) {
    if (loadingRemote) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
          <p className="text-sm font-semibold text-ink-muted">
            Cargando lista compartida...
          </p>
        </div>
      );
    }
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-8 text-center shadow-xs">
          <AlertCircle
            className="mx-auto h-10 w-10 text-no-encontrado"
            aria-hidden="true"
          />
          <h1 className="mt-3 font-display text-xl font-extrabold text-ink">
            Lista no encontrada
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Este enlace no corresponde a ninguna lista activa o fue eliminado.
            Pide al dueño que te envíe el enlace actualizado.
          </p>
        </div>
      </div>
    );
  }

  const { ciclo, hogarNombre, items } = shared;
  const isClosed = ciclo.estado === "cerrado";
  const progressPct =
    summary.total > 0
      ? Math.round(
          ((summary.comprados + summary.noDisponibles) / summary.total) * 100,
        )
      : 0;

  const availableLugares = useMemo(() => {
    if (!shared) return [];
    const set = new Set<string>();
    for (const entry of shared.items) {
      if (entry.lugarNombre) set.add(entry.lugarNombre);
    }
    return Array.from(set);
  }, [shared]);

  const visibleItems = useMemo(() => {
    const trimmedSearch = listSearch.trim();
    const filtered = items.filter(
      ({ item, producto, categoriaNombre, lugarNombre }) => {
        if (onlyPending && item.estado !== "pendiente_de_comprar") return false;
        if (
          lugarFilter !== "all" &&
          (lugarNombre ?? "Sin lugar") !== lugarFilter
        )
          return false;
        if (
          trimmedSearch &&
          !matchesSemanticText({
            query: trimmedSearch,
            nombre: producto.nombre,
            categoriaNombre,
            unidad: producto.unidad_defecto,
            extraTexts: [item.nota, lugarNombre],
          })
        ) {
          return false;
        }
        return true;
      },
    );

    const getRouteRank = (entry: (typeof filtered)[number]) => {
      const customOrder = entry.lugarOrdenCategorias ?? [];
      if (customOrder.length > 0) {
        const idx = customOrder.indexOf(entry.producto.categoria_id);
        if (idx >= 0) return idx;
      }
      return 1000 + (entry.categoriaOrden ?? 999);
    };

    const getProdRank = (entry: (typeof filtered)[number]) => {
      const customProds = entry.lugarOrdenProductos ?? [];
      if (customProds.length > 0) {
        const idx = customProds.indexOf(entry.producto.id);
        if (idx >= 0) return idx;
      }
      return 10000;
    };

    return [...filtered].sort((a, b) => {
      if (lugarFilter === "all") {
        const lugA = a.lugarNombre ?? "zzz";
        const lugB = b.lugarNombre ?? "zzz";
        if (lugA !== lugB) return lugA.localeCompare(lugB);
      }
      const modo = a.lugarModoRuta ?? "categorias";
      if (modo === "productos" && b.lugarModoRuta === "productos") {
        const prodDiff = getProdRank(a) - getProdRank(b);
        if (prodDiff !== 0) return prodDiff;
        return a.producto.nombre.localeCompare(b.producto.nombre);
      }
      const rankDiff = getRouteRank(a) - getRouteRank(b);
      if (rankDiff !== 0) return rankDiff;
      const prodDiff = getProdRank(a) - getProdRank(b);
      if (prodDiff !== 0) return prodDiff;
      return a.producto.nombre.localeCompare(b.producto.nombre);
    });
  }, [items, onlyPending, lugarFilter, listSearch]);

  const applyRemoteOrLocalMark = (
    itemId: string,
    estado: EstadoItem,
    precioCentimos?: number,
  ) => {
    if (!isSupabaseConfigured && localShared) {
      markItemByShareToken({ token, itemId, estado, precioCentimos });
      return;
    }
    pendingMarksRef.current.set(itemId, {
      estado,
      until: Date.now() + 8000,
    });
    setRemoteShared((prev) => {
      const base = prev ?? localShared;
      if (!base) return prev;
      return {
        ...base,
        items: base.items.map((entry) =>
          entry.item.id === itemId
            ? {
                ...entry,
                item: {
                  ...entry.item,
                  estado,
                  precio_centimos: precioCentimos ?? entry.item.precio_centimos,
                },
              }
            : entry,
        ),
      };
    });
    if (isSupabaseConfigured) {
      void supabase
        .rpc("mark_shared_item_by_token", {
          p_token: token,
          p_item_id: itemId,
          p_estado: estado,
          p_precio_centimos: precioCentimos ?? null,
        })
        .then(({ error }) => {
          if (error) {
            pendingMarksRef.current.delete(itemId);
            return;
          }
          const current = pendingMarksRef.current.get(itemId);
          if (current && current.estado === estado) {
            pendingMarksRef.current.set(itemId, {
              estado,
              until: Date.now() + 2000,
            });
          }
          broadcastLiveSync("household", shared?.ciclo.hogar_id);
        });
    }
  };

  const handleToggleBought = (itemId: string, currentlyBought: boolean) => {
    if (isClosed) return;
    applyRemoteOrLocalMark(
      itemId,
      currentlyBought ? "pendiente_de_comprar" : "comprado",
    );
  };

  const handleSaveNote = () => {
    if (!editingNoteItem || isClosed) return;
    const trimmedNota = editingNoteItem.nota.trim();
    const targetId = editingNoteItem.id;

    if (!isSupabaseConfigured && localShared) {
      updateItemNote(targetId, "", trimmedNota);
    } else {
      const nextNota = trimmedNota || undefined;
      pendingNotesRef.current.set(targetId, {
        nota: nextNota,
        until: Date.now() + 8000,
      });
      setRemoteShared((prev) => {
        const base = prev ?? localShared;
        if (!base) return prev;
        return {
          ...base,
          items: base.items.map((entry) =>
            entry.item.id === targetId
              ? {
                  ...entry,
                  item: {
                    ...entry.item,
                    nota: nextNota,
                  },
                }
              : entry,
          ),
        };
      });
      if (isSupabaseConfigured) {
        void supabase
          .rpc("update_item_note", {
            p_item_id: targetId,
            p_cantidad: "",
            p_nota: trimmedNota,
          })
          .then(({ error }) => {
            if (error) {
              pendingNotesRef.current.delete(targetId);
              return;
            }
            pendingNotesRef.current.set(targetId, {
              nota: nextNota,
              until: Date.now() + 2000,
            });
            broadcastLiveSync("household", shared?.ciclo.hogar_id);
          });
      }
    }
    setEditingNoteItem(null);
  };

  const handleMarkUnavailable = (
    itemId: string,
    currentlyUnavailable: boolean,
  ) => {
    if (isClosed) return;
    applyRemoteOrLocalMark(
      itemId,
      currentlyUnavailable ? "pendiente_de_comprar" : "no_encontrado",
    );
  };

  const catalogCategorias = shared.categorias ?? localCategorias;
  const catalogProductos = shared.catalogoProductos ?? localProductos;
  const existingProductIds = new Set(items.map((entry) => entry.producto.id));

  const handleBuyerAddProduct = (producto: Producto, estado: EstadoItem) => {
    if (isClosed) return;
    if (!isSupabaseConfigured && localShared) {
      addItemByShareToken({ token, productoId: producto.id, estado });
      return;
    }

    const cat = catalogCategorias.find((c) => c.id === producto.categoria_id);
    const optimisticId = `tmp-comp-${Date.now()}`;
    setRemoteShared((prev) => {
      const base = prev ?? localShared;
      if (!base) return prev;
      if (base.items.some((e) => e.producto.id === producto.id)) return base;
      return {
        ...base,
        items: [
          ...base.items,
          {
            item: {
              id: optimisticId,
              hogar_id: base.ciclo.hogar_id,
              ciclo_id: base.ciclo.id,
              producto_id: producto.id,
              solicitado_por: "comprador",
              estado,
              fecha_estado: new Date().toISOString(),
              agregado_por_comprador: true,
            },
            producto,
            categoriaNombre: cat?.nombre ?? "Otros",
            categoriaOrden: cat?.orden ?? 999,
          },
        ],
      };
    });

    if (isSupabaseConfigured) {
      void supabase
        .rpc("add_shared_item_by_token", {
          p_token: token,
          p_producto_id: producto.id,
          p_estado: estado,
          p_nota: null,
        })
        .then(() => {
          broadcastLiveSync("household", shared?.ciclo.hogar_id);
        });
    }
  };

  const handleBuyerCreateAndAddProduct = async (
    input: NewBuyerProductInput,
    estado: EstadoItem,
  ) => {
    if (isClosed) return;

    const existing = findDuplicateByName(
      input.nombre,
      catalogProductos.filter((p) => p.activo),
    );
    if (existing) {
      handleBuyerAddProduct(existing, estado);
      return;
    }

    if (!isSupabaseConfigured && localShared) {
      const created = addProducto({
        nombre: input.nombre,
        categoriaId: input.categoriaId,
        icono: input.icono,
        unidad: input.unidad,
      });
      addItemByShareToken({ token, productoId: created.id, estado });
      return;
    }

    const cat = catalogCategorias.find((c) => c.id === input.categoriaId);
    const tmpProdId = `tmp-prod-${Date.now()}`;
    const tmpItemId = `tmp-comp-${Date.now()}`;
    const hogarId = shared.ciclo.hogar_id;

    const optimisticProducto: Producto = {
      id: tmpProdId,
      hogar_id: hogarId,
      categoria_id: input.categoriaId,
      nombre: input.nombre.trim(),
      icono: input.icono || "📦",
      unidad_defecto: input.unidad.trim() || "unidad",
      uso_count: 1,
      activo: true,
    };

    setRemoteShared((prev) => {
      const base = prev ?? localShared;
      if (!base) return prev;
      return {
        ...base,
        catalogoProductos: [
          optimisticProducto,
          ...(base.catalogoProductos ?? []),
        ],
        items: [
          ...base.items,
          {
            item: {
              id: tmpItemId,
              hogar_id: base.ciclo.hogar_id,
              ciclo_id: base.ciclo.id,
              producto_id: tmpProdId,
              solicitado_por: "comprador",
              estado,
              fecha_estado: new Date().toISOString(),
              agregado_por_comprador: true,
            },
            producto: optimisticProducto,
            categoriaNombre: cat?.nombre ?? "Otros",
            categoriaOrden: cat?.orden ?? 999,
          },
        ],
      };
    });

    if (isSupabaseConfigured) {
      const { data: prodRes } = await supabase.rpc("upsert_producto", {
        p_id: null,
        p_hogar_id: hogarId,
        p_categoria_id: input.categoriaId,
        p_nombre: optimisticProducto.nombre,
        p_icono: optimisticProducto.icono,
        p_unidad: optimisticProducto.unidad_defecto,
        p_lugar_id: null,
      });
      const createdId = (prodRes as { ok?: boolean; id?: string } | null)?.id;
      if (createdId) {
        await supabase.rpc("add_shared_item_by_token", {
          p_token: token,
          p_producto_id: createdId,
          p_estado: estado,
          p_nota: null,
        });
        broadcastLiveSync("household", hogarId);
        const { data: refreshed } = await supabase.rpc(
          "get_shared_list_by_token",
          { p_token: token },
        );
        if (refreshed) {
          setRemoteShared(refreshed as NonNullable<typeof remoteShared>);
        }
      }
    }
  };

  const handleCloseSharedList = () => {
    if (isClosed) return;
    if (!isSupabaseConfigured && localShared) {
      closeCiclo(ciclo.id, transferMode);
      setShowCloseModal(false);
      return;
    }

    const now = new Date().toISOString();
    setRemoteShared((prev) => {
      const base = prev ?? localShared;
      if (!base) return prev;
      return {
        ...base,
        ciclo: {
          ...base.ciclo,
          estado: "cerrado",
          fecha_cierre: now,
        },
      };
    });
    setShowCloseModal(false);

    if (isSupabaseConfigured) {
      void supabase
        .rpc("close_shared_list_by_token", {
          p_token: token,
          p_transfer_mode: transferMode,
        })
        .then(() => {
          broadcastLiveSync("household", shared?.ciclo.hogar_id);
        });
    }
  };

  return (
    <div className="min-h-screen bg-canvas pb-10 text-ink">
      {/* Cabecera ultra-compacta con barra de avance integrada */}
      <header className="sticky top-0 z-20 border-b border-border-subtle bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 py-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <ShoppingBag
              className="h-4 w-4 shrink-0 text-brand"
              aria-hidden="true"
            />
            <h1 className="truncate font-display text-base font-extrabold text-ink">
              {ciclo.nombre}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-[11px] font-bold">
            <span className="text-comprado">{summary.comprados}✓</span>
            {summary.noDisponibles > 0 && (
              <span className="text-no-encontrado">
                {summary.noDisponibles}✕
              </span>
            )}
            <span className="rounded-lg bg-brand-soft px-2 py-0.5 font-display text-xs font-extrabold text-brand tabular-nums-pen">
              {summary.comprados}/{summary.total}
            </span>
          </div>
        </div>
        <div className="h-1 w-full bg-surface-subtle">
          <div
            className="h-full bg-comprado transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-2.5 px-3 pt-2.5">
        {isClosed && (
          <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-subtle p-2.5 text-xs font-semibold text-ink-muted">
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            Esta lista ya fue cerrada. Solo puedes ver el resumen final.
          </div>
        )}

        {ciclo.notas && (
          <p className="rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs text-ink-muted">
            <span className="font-bold text-ink">Nota:</span> {ciclo.notas}
          </p>
        )}

        {/* Barra de filtros en 1 sola fila */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyPending((prev) => !prev)}
              className={`tap-press min-h-8 rounded-lg px-2.5 text-xs font-bold ${
                onlyPending
                  ? "bg-brand text-white"
                  : "border border-border-subtle bg-surface text-ink-muted"
              }`}
            >
              {onlyPending
                ? `Faltantes (${summary.pendientes})`
                : `Faltan ${summary.pendientes}`}
            </button>

            {availableLugares.length > 1 && (
              <select
                aria-label="Filtrar por lugar de compra"
                value={lugarFilter}
                onChange={(e) => setLugarFilter(e.target.value)}
                className="min-h-8 max-w-[140px] truncate rounded-lg border border-border-subtle bg-surface px-2 text-xs font-bold text-ink"
              >
                <option value="all">Todos</option>
                {availableLugares.map((lug) => (
                  <option key={lug} value={lug}>
                    📍 {lug}
                  </option>
                ))}
              </select>
            )}

            {!isClosed && (
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="tap-press inline-flex min-h-8 items-center gap-1 rounded-lg bg-brand px-2.5 text-xs font-bold text-white hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Agregar
              </button>
            )}

            {!isClosed && (
              <button
                type="button"
                onClick={() => setShowCloseModal(true)}
                className="tap-press inline-flex min-h-8 items-center gap-1 rounded-lg bg-ink px-2.5 text-xs font-bold text-white hover:opacity-90"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Cerrar lista
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Modo de visualización"
            className="inline-flex shrink-0 rounded-lg border border-border-subtle bg-surface p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              aria-label="Vista lista"
              title="Vista lista"
              className={`tap-press flex h-7 w-8 items-center justify-center rounded-md ${
                viewMode === "list"
                  ? "bg-brand-soft text-brand"
                  : "text-ink-muted"
              }`}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-pressed={viewMode === "cards"}
              aria-label="Vista tarjetas"
              title="Vista tarjetas"
              className={`tap-press flex h-7 w-8 items-center justify-center rounded-md ${
                viewMode === "cards"
                  ? "bg-brand-soft text-brand"
                  : "text-ink-muted"
              }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Buscador semántico sutil sobre la lista */}
        {items.length > 0 && (
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted/70"
              aria-hidden="true"
            />
            <input
              type="search"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Buscar en la lista (ej. agua, limon, bebidas...)"
              aria-label="Buscar producto en la lista"
              className="h-9 w-full rounded-xl border border-border-subtle/80 bg-surface/80 pr-8 pl-8 text-xs text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-surface focus:outline-none"
            />
            {listSearch && (
              <button
                type="button"
                onClick={() => setListSearch("")}
                aria-label="Limpiar búsqueda"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Lista de productos para marcar con 1 toque */}
        {visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-border-subtle bg-surface p-8 text-center">
            <CheckCircle2
              className="mx-auto h-10 w-10 text-comprado"
              aria-hidden="true"
            />
            <p className="mt-2 font-display text-base font-bold text-ink">
              {items.length === 0
                ? "Aún no hay productos en esta lista"
                : listSearch.trim()
                  ? `Sin resultados para "${listSearch.trim()}"`
                  : "¡No queda nada pendiente!"}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {listSearch.trim()
                ? "Prueba con otro término o limpia el buscador."
                : "El dueño ya puede ver el estado actualizado en su pantalla."}
            </p>
            {listSearch.trim() && (
              <button
                type="button"
                onClick={() => setListSearch("")}
                className="mt-3 rounded-lg border border-border-subtle bg-canvas px-3 py-1.5 text-xs font-bold text-ink hover:bg-surface-subtle"
              >
                Limpiar búsqueda
              </button>
            )}
          </div>
        ) : viewMode === "cards" ? (
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {visibleItems.map(
              ({ item, producto, categoriaNombre, lugarNombre }) => {
                const isBought = item.estado === "comprado";
                const isUnavailable = item.estado === "no_encontrado";

                return (
                  <li
                    key={item.id}
                    className={`flex flex-col justify-between rounded-2xl p-2.5 transition-colors ${
                      isBought
                        ? "border-2 border-comprado bg-comprado-soft"
                        : isUnavailable
                          ? "border-2 border-no-encontrado/50 bg-no-encontrado-soft"
                          : "border border-border-subtle bg-surface"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xl ${
                            isBought || isUnavailable
                              ? "bg-white/80"
                              : "bg-canvas"
                          }`}
                          aria-hidden="true"
                        >
                          {producto.icono}
                        </span>
                        {isBought ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-comprado px-2 py-0.5 text-[10px] font-bold text-white">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Listo
                          </span>
                        ) : isUnavailable ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-no-encontrado px-2 py-0.5 text-[10px] font-bold text-white">
                            <X className="h-3 w-3" aria-hidden="true" />
                            No hay
                          </span>
                        ) : null}
                      </div>

                      <p
                        className={`mt-2 font-display text-sm font-extrabold leading-snug ${
                          isBought
                            ? "text-comprado line-through opacity-80"
                            : isUnavailable
                              ? "text-no-encontrado line-through opacity-80"
                              : "text-ink"
                        }`}
                      >
                        {producto.nombre}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                        {categoriaNombre}
                        {lugarNombre ? ` · 📍 ${lugarNombre}` : ""}
                      </p>
                      {item.agregado_por_comprador && (
                        <span className="mt-1 inline-block rounded-md bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand">
                          Agregado por comprador
                        </span>
                      )}
                      {item.nota && (
                        <p className="mt-1 line-clamp-2 rounded-lg bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink">
                          {item.nota}
                        </p>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isClosed}
                        onClick={() => handleToggleBought(item.id, isBought)}
                        aria-label={
                          isBought
                            ? `Deshacer compra de ${producto.nombre}`
                            : `Marcar ${producto.nombre} como comprado`
                        }
                        title={isBought ? "Deshacer compra" : "Comprado"}
                        className={`tap-press flex min-h-10 flex-1 items-center justify-center rounded-xl text-sm font-bold disabled:opacity-60 ${
                          isBought
                            ? "border border-comprado/40 bg-white text-comprado hover:bg-white/80"
                            : "bg-brand text-white hover:bg-brand-hover"
                        }`}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>

                      {!isBought && (
                        <button
                          type="button"
                          disabled={isClosed}
                          onClick={() =>
                            handleMarkUnavailable(item.id, isUnavailable)
                          }
                          aria-label={
                            isUnavailable
                              ? `Deshacer no hay para ${producto.nombre}`
                              : `Marcar ${producto.nombre} como no hay`
                          }
                          title={isUnavailable ? "Deshacer" : "No hay"}
                          className={`tap-press flex min-h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold disabled:opacity-60 ${
                            isUnavailable
                              ? "border border-no-encontrado/50 bg-white text-no-encontrado"
                              : "border border-border-subtle bg-canvas text-ink-muted hover:border-no-encontrado/40 hover:text-no-encontrado"
                          }`}
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}

                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingNoteItem({
                              id: item.id,
                              nombre: producto.nombre,
                              nota: item.nota ?? "",
                            })
                          }
                          aria-label={
                            item.nota
                              ? `Editar observación de ${producto.nombre}`
                              : `Agregar observación a ${producto.nombre}`
                          }
                          title={
                            item.nota ? "Editar observación" : "Observación"
                          }
                          className={`tap-press flex min-h-10 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            item.nota
                              ? "border-brand/40 bg-brand-soft text-brand"
                              : "border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                          }`}
                        >
                          <MessageSquarePlus
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </div>
                  </li>
                );
              },
            )}
          </ul>
        ) : (
          <ul className="space-y-2">
            {visibleItems.map(
              ({ item, producto, categoriaNombre, lugarNombre }) => {
                const isBought = item.estado === "comprado";
                const isUnavailable = item.estado === "no_encontrado";

                return (
                  <li
                    key={item.id}
                    className={`flex items-center justify-between gap-2.5 rounded-2xl border p-3 transition-colors ${
                      isBought
                        ? "border-comprado/40 bg-comprado-soft/60"
                        : isUnavailable
                          ? "border-no-encontrado/30 bg-no-encontrado-soft/60"
                          : "border-border-subtle bg-surface"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-canvas text-xl"
                        aria-hidden="true"
                      >
                        {producto.icono}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`truncate font-display text-sm font-extrabold ${
                            isBought
                              ? "text-comprado line-through"
                              : isUnavailable
                                ? "text-no-encontrado line-through"
                                : "text-ink"
                          }`}
                        >
                          {producto.nombre}
                        </p>
                        <p className="truncate text-[11px] text-ink-muted">
                          {categoriaNombre}
                          {lugarNombre ? ` · 📍 ${lugarNombre}` : ""}
                        </p>
                        {item.agregado_por_comprador && (
                          <span className="mt-0.5 inline-block rounded-md bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand">
                            Agregado por comprador
                          </span>
                        )}
                        {item.nota && (
                          <p className="mt-1 inline-block rounded-lg bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink">
                            {item.nota}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Botones compactos de acción rápida */}
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isClosed}
                        onClick={() => handleToggleBought(item.id, isBought)}
                        aria-label={
                          isBought
                            ? `Deshacer compra de ${producto.nombre}`
                            : `Marcar ${producto.nombre} como comprado`
                        }
                        title={isBought ? "Deshacer compra" : "Comprado"}
                        className={`tap-press flex h-10 w-11 items-center justify-center rounded-xl text-sm font-bold disabled:opacity-60 ${
                          isBought
                            ? "bg-comprado text-white"
                            : "bg-brand text-white hover:bg-brand-hover"
                        }`}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>

                      {!isBought && (
                        <button
                          type="button"
                          disabled={isClosed}
                          onClick={() =>
                            handleMarkUnavailable(item.id, isUnavailable)
                          }
                          aria-label={
                            isUnavailable
                              ? `Deshacer no hay para ${producto.nombre}`
                              : `Marcar ${producto.nombre} como no hay`
                          }
                          title={isUnavailable ? "Deshacer" : "No hay"}
                          className={`tap-press flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold disabled:opacity-60 ${
                            isUnavailable
                              ? "bg-no-encontrado text-white"
                              : "border border-border-subtle bg-canvas text-ink-muted hover:border-no-encontrado/40 hover:text-no-encontrado"
                          }`}
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}

                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingNoteItem({
                              id: item.id,
                              nombre: producto.nombre,
                              nota: item.nota ?? "",
                            })
                          }
                          aria-label={
                            item.nota
                              ? `Editar observación de ${producto.nombre}`
                              : `Agregar observación a ${producto.nombre}`
                          }
                          title={
                            item.nota ? "Editar observación" : "Observación"
                          }
                          className={`tap-press flex h-10 w-9 items-center justify-center rounded-xl border transition-colors ${
                            item.nota
                              ? "border-brand/40 bg-brand-soft text-brand"
                              : "border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                          }`}
                        >
                          <MessageSquarePlus
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </div>
                  </li>
                );
              },
            )}
          </ul>
        )}

        <footer className="flex items-center justify-center gap-2 pt-2 text-center text-xs text-ink-muted">
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Cada toque actualiza el estado de la lista para {hogarNombre}.
          </span>
        </footer>
      </main>

      {editingNoteItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-surface p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-ink">
                Observación · {editingNoteItem.nombre}
              </h3>
              <button
                type="button"
                onClick={() => setEditingNoteItem(null)}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="buyer-note"
                  className="mb-1 block text-xs font-semibold text-ink-muted"
                >
                  Observación (opcional)
                </label>
                <input
                  id="buyer-note"
                  type="text"
                  value={editingNoteItem.nota}
                  onChange={(e) =>
                    setEditingNoteItem((prev) =>
                      prev ? { ...prev, nota: e.target.value } : null,
                    )
                  }
                  placeholder="ej. solo quedaba marca X, estaba caro, maduro"
                  className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveNote}
                className="tap-press min-h-12 w-full rounded-xl bg-brand font-bold text-white"
              >
                Guardar observación
              </button>
            </div>
          </div>
        </div>
      )}
      <BuyerAddProductModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        productos={catalogProductos}
        categorias={catalogCategorias}
        existingProductIds={existingProductIds}
        onAddProduct={handleBuyerAddProduct}
        onCreateAndAddProduct={handleBuyerCreateAndAddProduct}
      />

      {showCloseModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-surface p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-ink">
                Cerrar lista de compra
              </h3>
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-ink-muted">
              Compraste{" "}
              <span className="font-bold text-comprado">
                {summary.comprados}
              </span>{" "}
              {summary.comprados === 1 ? "producto" : "productos"}
              {summary.noDisponibles > 0 && (
                <>
                  ,{" "}
                  <span className="font-bold text-no-encontrado">
                    {summary.noDisponibles}
                  </span>{" "}
                  sin stock
                </>
              )}
              {summary.pendientes > 0 && (
                <>
                  {" "}
                  y quedan{" "}
                  <span className="font-bold text-falta">
                    {summary.pendientes}
                  </span>{" "}
                  pendientes
                </>
              )}
              .
            </p>

            {summary.noDisponibles + summary.pendientes > 0 && (
              <div>
                <label
                  htmlFor="buyer-transfer-mode"
                  className="mb-1 block text-xs font-semibold text-ink-muted"
                >
                  ¿Qué hacer con lo no comprado?
                </label>
                <select
                  id="buyer-transfer-mode"
                  value={transferMode}
                  onChange={(e) =>
                    setTransferMode(e.target.value as "none" | "new")
                  }
                  className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                >
                  <option value="none">Dejar solo en el historial</option>
                  <option value="new">
                    Trasladar a una lista nueva automáticamente
                  </option>
                </select>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="min-h-11 flex-1 rounded-xl border border-border-subtle text-sm font-semibold text-ink"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCloseSharedList}
                className="tap-press min-h-11 flex-1 rounded-xl bg-brand text-sm font-bold text-white hover:bg-brand-hover"
              >
                Confirmar cierre
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
