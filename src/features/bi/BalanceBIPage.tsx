import {
  BarChart3,
  CheckCircle2,
  Download,
  Filter,
  MapPin,
  Package,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useHogar } from "@/context/HogarContext";
import { formatPen } from "@/lib/exportCycle";

export function BalanceBIPage() {
  const { ciclos, itemsCiclo, productos, categorias, lugares, tiposLista } =
    useHogar();

  // Filtros
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [tipoFilter, setTipoFilter] = useState("all");
  const [estadoCicloFilter, setEstadoCicloFilter] = useState<
    "all" | "activas" | "cerradas"
  >("all");
  const [categoriaFilter, setCategoriaFilter] = useState("all");
  const [lugarFilter, setLugarFilter] = useState("all");

  const hasActiveFilters =
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    tipoFilter !== "all" ||
    estadoCicloFilter !== "all" ||
    categoriaFilter !== "all" ||
    lugarFilter !== "all";

  const resetFilters = () => {
    setDateFrom("");
    setDateTo("");
    setTipoFilter("all");
    setEstadoCicloFilter("all");
    setCategoriaFilter("all");
    setLugarFilter("all");
  };

  // Tipos disponibles combinando configurados y existentes en ciclos
  const allTipos = useMemo(() => {
    const set = new Set<string>(tiposLista);
    for (const c of ciclos) {
      if (c.tipo) set.add(c.tipo);
    }
    return Array.from(set);
  }, [tiposLista, ciclos]);

  // Ciclos filtrados por fecha, tipo y estado
  const filteredCiclos = useMemo(() => {
    return ciclos.filter((c) => {
      if (tipoFilter !== "all" && c.tipo !== tipoFilter) return false;
      if (estadoCicloFilter === "activas" && c.estado === "cerrado")
        return false;
      if (estadoCicloFilter === "cerradas" && c.estado !== "cerrado")
        return false;
      const cycleDate = (c.fecha_estimada || c.created_at).slice(0, 10);
      if (dateFrom && cycleDate < dateFrom) return false;
      if (dateTo && cycleDate > dateTo) return false;
      return true;
    });
  }, [ciclos, tipoFilter, estadoCicloFilter, dateFrom, dateTo]);

  // Ítems filtrados por ciclo, categoría y lugar
  const filteredItems = useMemo(() => {
    const cicloIds = new Set(filteredCiclos.map((c) => c.id));
    return itemsCiclo.filter((it) => {
      if (!cicloIds.has(it.ciclo_id)) return false;
      const prod = productos.find((p) => p.id === it.producto_id);
      if (categoriaFilter !== "all" && prod?.categoria_id !== categoriaFilter)
        return false;
      if (lugarFilter === "none" && it.lugar_id) return false;
      if (
        lugarFilter !== "all" &&
        lugarFilter !== "none" &&
        it.lugar_id !== lugarFilter
      )
        return false;
      return true;
    });
  }, [filteredCiclos, itemsCiclo, productos, categoriaFilter, lugarFilter]);

  // KPIs generales
  const kpis = useMemo(() => {
    let totalCentimos = 0;
    let comprados = 0;
    let noDisponibles = 0;
    let pendientes = 0;

    for (const it of filteredItems) {
      if (it.estado === "comprado") {
        comprados += 1;
        totalCentimos += it.precio_centimos ?? 0;
      } else if (it.estado === "no_encontrado") {
        noDisponibles += 1;
      } else {
        pendientes += 1;
      }
    }

    const totalItems = filteredItems.length;
    const cumplimientoPct =
      totalItems > 0 ? Math.round((comprados / totalItems) * 100) : 0;
    const activasCount = filteredCiclos.filter(
      (c) => c.estado !== "cerrado",
    ).length;
    const cerradasCount = filteredCiclos.length - activasCount;
    const promedioPorLista =
      filteredCiclos.length > 0
        ? Math.round(totalCentimos / filteredCiclos.length)
        : 0;

    return {
      totalCentimos,
      comprados,
      noDisponibles,
      pendientes,
      totalItems,
      cumplimientoPct,
      activasCount,
      cerradasCount,
      promedioPorLista,
    };
  }, [filteredItems, filteredCiclos]);

  // Desglose por categoría
  const byCategory = useMemo(() => {
    const map = new Map<
      string,
      { nombre: string; icono: string; gasto: number; comprados: number; total: number }
    >();
    for (const cat of categorias) {
      map.set(cat.id, {
        nombre: cat.nombre,
        icono: cat.icono,
        gasto: 0,
        comprados: 0,
        total: 0,
      });
    }

    for (const it of filteredItems) {
      const prod = productos.find((p) => p.id === it.producto_id);
      if (!prod) continue;
      const entry = map.get(prod.categoria_id) ?? {
        nombre: "Otros",
        icono: "📦",
        gasto: 0,
        comprados: 0,
        total: 0,
      };
      entry.total += 1;
      if (it.estado === "comprado") {
        entry.comprados += 1;
        entry.gasto += it.precio_centimos ?? 0;
      }
      map.set(prod.categoria_id, entry);
    }

    return Array.from(map.values())
      .filter((e) => e.total > 0)
      .sort((a, b) => b.gasto - a.gasto || b.total - a.total);
  }, [filteredItems, productos, categorias]);

  // Desglose por lugar
  const byLugar = useMemo(() => {
    const map = new Map<
      string,
      { id: string; nombre: string; gasto: number; items: number }
    >();
    for (const it of filteredItems) {
      if (it.estado !== "comprado") continue;
      const key = it.lugar_id || "none";
      const nombre =
        lugares.find((l) => l.id === it.lugar_id)?.nombre ??
        (it.comprado_por === "link-compartido"
          ? "Link compartido"
          : "Sin lugar");
      const current = map.get(key) ?? { id: key, nombre, gasto: 0, items: 0 };
      current.items += 1;
      current.gasto += it.precio_centimos ?? 0;
      map.set(key, current);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.gasto - a.gasto || b.items - a.items,
    );
  }, [filteredItems, lugares]);

  // Balance por lista
  const byLista = useMemo(() => {
    return filteredCiclos.map((c) => {
      const items = filteredItems.filter((it) => it.ciclo_id === c.id);
      const comprados = items.filter((i) => i.estado === "comprado").length;
      const noDisp = items.filter((i) => i.estado === "no_encontrado").length;
      const pend = items.length - comprados - noDisp;
      const gasto = items.reduce(
        (acc, i) =>
          i.estado === "comprado" ? acc + (i.precio_centimos ?? 0) : acc,
        0,
      );
      return {
        ciclo: c,
        total: items.length,
        comprados,
        noDisp,
        pend,
        gasto,
      };
    });
  }, [filteredCiclos, filteredItems]);

  // Top productos
  const topProductos = useMemo(() => {
    const map = new Map<
      string,
      { nombre: string; icono: string; veces: number; gasto: number }
    >();
    for (const it of filteredItems) {
      const prod = productos.find((p) => p.id === it.producto_id);
      if (!prod) continue;
      const entry = map.get(prod.id) ?? {
        nombre: prod.nombre,
        icono: prod.icono,
        veces: 0,
        gasto: 0,
      };
      entry.veces += 1;
      if (it.estado === "comprado") {
        entry.gasto += it.precio_centimos ?? 0;
      }
      map.set(prod.id, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => b.gasto - a.gasto || b.veces - a.veces)
      .slice(0, 8);
  }, [filteredItems, productos]);

  const handleExportCsv = () => {
    const rows = [
      ["Lista", "Tipo", "Estado", "Fecha", "Pedidos", "Comprados", "No disponibles", "Pendientes", "Gasto PEN"],
      ...byLista.map((row) => [
        `"${row.ciclo.nombre.replace(/"/g, '""')}"`,
        `"${row.ciclo.tipo}"`,
        row.ciclo.estado,
        (row.ciclo.fecha_estimada || row.ciclo.created_at).slice(0, 10),
        String(row.total),
        String(row.comprados),
        String(row.noDisp),
        String(row.pend),
        (row.gasto / 100).toFixed(2),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `balance-compras-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Inteligencia de Compras (BI)
            </p>
            <h1 className="mt-1 font-display text-xl font-extrabold text-ink">
              Balance de listas y gastos
            </h1>
            <p className="mt-0.5 text-sm text-ink-muted">
              Analiza cuánto gastas, qué se cumple y dónde compras según tus
              filtros.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={byLista.length === 0}
            className="tap-press flex min-h-10 items-center gap-1.5 rounded-xl border border-border-subtle bg-canvas px-3.5 text-xs font-bold text-ink hover:bg-surface-subtle disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Exportar CSV
          </button>
        </div>

        {/* Barra de filtros */}
        <div className="mt-4 rounded-xl border border-border-subtle bg-canvas p-3">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-muted">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Filtros
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="flex items-center gap-1 text-xs font-bold text-brand hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Limpiar filtros
              </button>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="bi-from"
                className="mb-1 block text-[11px] font-semibold text-ink-muted"
              >
                Desde
              </label>
              <input
                id="bi-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-2.5 text-xs text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="bi-to"
                className="mb-1 block text-[11px] font-semibold text-ink-muted"
              >
                Hasta
              </label>
              <input
                id="bi-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-2.5 text-xs text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="bi-tipo"
                className="mb-1 block text-[11px] font-semibold text-ink-muted"
              >
                Tipo de lista
              </label>
              <select
                id="bi-tipo"
                value={tipoFilter}
                onChange={(e) => setTipoFilter(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-2.5 text-xs text-ink"
              >
                <option value="all">Todos los tipos</option>
                {allTipos.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bi-estado"
                className="mb-1 block text-[11px] font-semibold text-ink-muted"
              >
                Estado de lista
              </label>
              <select
                id="bi-estado"
                value={estadoCicloFilter}
                onChange={(e) =>
                  setEstadoCicloFilter(
                    e.target.value as "all" | "activas" | "cerradas",
                  )
                }
                className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-2.5 text-xs text-ink"
              >
                <option value="all">Todas</option>
                <option value="activas">Solo activas</option>
                <option value="cerradas">Solo cerradas</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="bi-cat"
                className="mb-1 block text-[11px] font-semibold text-ink-muted"
              >
                Categoría
              </label>
              <select
                id="bi-cat"
                value={categoriaFilter}
                onChange={(e) => setCategoriaFilter(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-2.5 text-xs text-ink"
              >
                <option value="all">Todas las categorías</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icono} {c.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="bi-lugar"
                className="mb-1 block text-[11px] font-semibold text-ink-muted"
              >
                Lugar de compra
              </label>
              <select
                id="bi-lugar"
                value={lugarFilter}
                onChange={(e) => setLugarFilter(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-2.5 text-xs text-ink"
              >
                <option value="all">Todos los lugares</option>
                <option value="none">Sin lugar / Link compartido</option>
                {lugares.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink-muted">
            <TrendingUp className="h-4 w-4 text-brand" aria-hidden="true" />
            Gasto acumulado
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums-pen">
            {formatPen(kpis.totalCentimos)}
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums-pen">
            Prom. {formatPen(kpis.promedioPorLista)} / lista
          </p>
        </article>

        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink-muted">
            <CheckCircle2
              className="h-4 w-4 text-comprado"
              aria-hidden="true"
            />
            Cumplimiento
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-comprado tabular-nums-pen">
            {kpis.cumplimientoPct}%
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {kpis.comprados} de {kpis.totalItems} ítems comprados
          </p>
        </article>

        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink-muted">
            <ShoppingBag className="h-4 w-4 text-falta" aria-hidden="true" />
            Listas analizadas
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums-pen">
            {filteredCiclos.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {kpis.activasCount} activas · {kpis.cerradasCount} cerradas
          </p>
        </article>

        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink-muted">
            <Package className="h-4 w-4 text-pendiente" aria-hidden="true" />
            Faltantes / No disp.
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums-pen">
            {kpis.pendientes + kpis.noDisponibles}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {kpis.pendientes} pend. · {kpis.noDisponibles} no había
          </p>
        </article>
      </section>

      {/* Gráficos de barras por Categoría y Lugar */}
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
          <h2 className="font-display text-base font-extrabold text-ink">
            Gasto por categoría
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Distribución del gasto e ítems comprados en el período filtrado.
          </p>

          {byCategory.length === 0 ? (
            <p className="mt-6 text-center text-xs text-ink-muted">
              No hay datos para estos filtros.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {byCategory.map((cat) => {
                const maxGasto = Math.max(
                  ...byCategory.map((c) => c.gasto),
                  1,
                );
                const barWidth =
                  cat.gasto > 0
                    ? Math.max(6, Math.round((cat.gasto / maxGasto) * 100))
                    : 0;
                return (
                  <div key={cat.nombre} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">
                        {cat.icono} {cat.nombre}
                      </span>
                      <span className="font-bold text-ink tabular-nums-pen">
                        {formatPen(cat.gasto)}{" "}
                        <span className="font-normal text-ink-muted">
                          ({cat.comprados}/{cat.total})
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
          <h2 className="flex items-center gap-1.5 font-display text-base font-extrabold text-ink">
            <MapPin className="h-4 w-4 text-brand" aria-hidden="true" />
            Gasto por lugar de compra
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Tiendas y canales donde se realizaron las compras.
          </p>

          {byLugar.length === 0 ? (
            <p className="mt-6 text-center text-xs text-ink-muted">
              Aún no hay compras registradas con los filtros actuales.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {byLugar.map((lug) => {
                const maxGasto = Math.max(...byLugar.map((l) => l.gasto), 1);
                const barWidth =
                  lug.gasto > 0
                    ? Math.max(6, Math.round((lug.gasto / maxGasto) * 100))
                    : 0;
                return (
                  <div key={lug.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">
                        {lug.nombre}
                      </span>
                      <span className="font-bold text-ink tabular-nums-pen">
                        {formatPen(lug.gasto)}{" "}
                        <span className="font-normal text-ink-muted">
                          ({lug.items} ítems)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className="h-full rounded-full bg-comprado"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </section>

      {/* Balance detallado por lista + Top productos */}
      <section className="grid gap-4 lg:grid-cols-12">
        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5 lg:col-span-7">
          <h2 className="font-display text-base font-extrabold text-ink">
            Balance por lista ({byLista.length})
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Resumen individual de cumplimiento y gasto por cada lista.
          </p>

          {byLista.length === 0 ? (
            <p className="mt-6 text-center text-xs text-ink-muted">
              No hay listas que coincidan con los filtros.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {byLista.map(({ ciclo, total, comprados, noDisp, pend, gasto }) => (
                <div
                  key={ciclo.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-display text-sm font-bold text-ink">
                        {ciclo.nombre}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          ciclo.estado === "cerrado"
                            ? "bg-surface-subtle text-ink-muted"
                            : "bg-brand-soft text-brand"
                        }`}
                      >
                        {ciclo.estado === "cerrado" ? "Cerrada" : "Activa"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {ciclo.tipo} ·{" "}
                      {(ciclo.fecha_estimada || ciclo.created_at).slice(0, 10)} ·{" "}
                      <span className="text-comprado font-semibold">
                        {comprados}/{total} comprados
                      </span>
                      {noDisp > 0 ? ` · ${noDisp} no disp.` : ""}
                      {pend > 0 ? ` · ${pend} pend.` : ""}
                    </p>
                  </div>
                  <p className="font-display text-sm font-extrabold text-ink tabular-nums-pen">
                    {formatPen(gasto)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5 lg:col-span-5">
          <h2 className="font-display text-base font-extrabold text-ink">
            Top productos
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Productos con mayor gasto o frecuencia de pedido.
          </p>

          {topProductos.length === 0 ? (
            <p className="mt-6 text-center text-xs text-ink-muted">
              Sin productos en este rango.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {topProductos.map((p) => (
                <li
                  key={p.nombre}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-base" aria-hidden="true">
                      {p.icono}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">
                        {p.nombre}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Pedido {p.veces} {p.veces === 1 ? "vez" : "veces"}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-ink tabular-nums-pen">
                    {formatPen(p.gasto)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </div>
  );
}
