import {
  Check,
  Clock,
  FileDown,
  MapPin,
  Plus,
  Share2,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { BuyerAddProductModal } from "@/components/BuyerAddProductModal";
import { useHogar } from "@/context/HogarContext";
import {
  buildWhatsAppCycleText,
  exportCycleToPdf,
  formatPen,
} from "@/lib/exportCycle";
import type { EstadoItem } from "@/types/hogar";

export function CompraEnRutaPage() {
  const {
    ciclos,
    categorias,
    productos,
    lugares,
    itemsCiclo,
    activeLugarByCiclo,
    startCompraEnLugar,
    markItemComprador,
    addItemByComprador,
    addProducto,
    closeCiclo,
    getLastPriceForProduct,
  } = useHogar();

  const openCycles = ciclos.filter((c) => c.estado !== "cerrado");
  const [selectedCycleId, setSelectedCycleId] = useState(
    openCycles[0]?.id ?? "",
  );
  const [onlyPending, setOnlyPending] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    const onQuickAdd = () => setShowAddModal(true);
    window.addEventListener("hogar:quick-add", onQuickAdd);
    return () => window.removeEventListener("hogar:quick-add", onQuickAdd);
  }, []);
  const [transferMode, setTransferMode] = useState<"none" | "new" | "existing">(
    "new",
  );
  const [copiedMsg, setCopiedMsg] = useState(false);

  const activeCycle =
    openCycles.find((c) => c.id === selectedCycleId) ?? openCycles[0];

  const activeLugarId = activeCycle
    ? (activeLugarByCiclo[activeCycle.id] ?? "")
    : "";

  const cycleItems = useMemo(
    () => itemsCiclo.filter((it) => it.ciclo_id === activeCycle?.id),
    [itemsCiclo, activeCycle?.id],
  );

  const visibleItems = useMemo(
    () =>
      onlyPending
        ? cycleItems.filter((it) => it.estado !== "comprado")
        : cycleItems,
    [cycleItems, onlyPending],
  );

  const summary = useMemo(() => {
    let comprados = 0;
    let noEncontrados = 0;
    let pendientes = 0;
    let totalCentimos = 0;
    for (const it of cycleItems) {
      if (it.estado === "comprado") {
        comprados += 1;
        totalCentimos += it.precio_centimos ?? 0;
      } else if (it.estado === "no_encontrado") {
        noEncontrados += 1;
      } else {
        pendientes += 1;
      }
    }
    return { comprados, noEncontrados, pendientes, totalCentimos };
  }, [cycleItems]);

  if (!activeCycle) {
    return (
      <div className="card-ui p-8 text-center">
        <p className="font-display text-lg font-bold text-main">
          No hay ciclos activos para comprar
        </p>
        <p className="mt-1 text-sm text-muted">
          Crea o reabre un ciclo desde la pestaña Ciclos.
        </p>
      </div>
    );
  }

  const handleMark = async (itemId: string, estado: EstadoItem) => {
    const rawPrice = priceDrafts[itemId];
    const parsedCentimos =
      rawPrice && !Number.isNaN(Number(rawPrice))
        ? Math.round(Number(rawPrice) * 100)
        : undefined;
    await markItemComprador({
      itemId,
      estado,
      lugarId: activeLugarId || undefined,
      precioCentimos: parsedCentimos,
    });
  };

  return (
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          {openCycles.length === 1 ? (
            <h1 className="truncate font-display text-lg font-extrabold text-main">
              {activeCycle.nombre}
            </h1>
          ) : (
            <select
              aria-label="Cambiar ciclo en compra"
              value={activeCycle.id}
              onChange={(e) => setSelectedCycleId(e.target.value)}
              className="h-10 min-w-0 flex-1 truncate rounded-full border border-border bg-card px-3.5 font-display text-base font-bold text-main focus:border-primary focus:outline-none"
            >
              {openCycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const text = buildWhatsAppCycleText(
                  activeCycle,
                  cycleItems,
                  productos,
                  lugares,
                );
                void navigator.clipboard?.writeText(text);
                setCopiedMsg(true);
                setTimeout(() => setCopiedMsg(false), 2000);
              }}
              aria-label="Copiar para WhatsApp"
              title={copiedMsg ? "Copiado" : "WhatsApp"}
              className="tap-press flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted hover:text-main"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() =>
                exportCycleToPdf(activeCycle, cycleItems, productos, lugares)
              }
              aria-label="Exportar PDF"
              title="PDF"
              className="tap-press flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted hover:text-main"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="tap-press hidden h-9 items-center gap-1 rounded-full bg-primary px-3 font-display text-xs font-semibold text-primary-fg md:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Agregar
            </button>
            <button
              type="button"
              onClick={() => setShowCloseModal(true)}
              className="tap-press h-9 rounded-full bg-secondary px-3.5 font-display text-xs font-semibold text-secondary-fg"
            >
              Finalizar
            </button>
          </div>
        </div>

        {/* Pills de lugar y filtro */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setOnlyPending((v) => !v)}
            className={`tap-press h-9 shrink-0 rounded-full px-3 font-display text-xs font-semibold ${
              onlyPending
                ? "bg-secondary text-secondary-fg"
                : "border border-border bg-card text-muted"
            }`}
          >
            {onlyPending ? `Faltan (${summary.pendientes})` : "Solo faltantes"}
          </button>
          <span className="h-4 w-px shrink-0 bg-border" aria-hidden="true" />
          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          {lugares.map((lug) => (
            <button
              key={lug.id}
              type="button"
              onClick={() => startCompraEnLugar(activeCycle.id, lug.id)}
              className={`tap-press h-9 shrink-0 rounded-full px-3 font-display text-xs font-semibold ${
                activeLugarId === lug.id
                  ? "bg-primary text-primary-fg"
                  : "border border-border bg-card text-main hover:bg-surface-alt"
              }`}
            >
              {lug.nombre}
            </button>
          ))}
        </div>
      </div>

      {/* Lista 1-toque agrupada por categoría */}
      <div className="space-y-4">
        {categorias.map((cat) => {
          const catItems = visibleItems.filter((it) => {
            const p = productos.find((pr) => pr.id === it.producto_id);
            return p?.categoria_id === cat.id;
          });
          if (catItems.length === 0) return null;

          return (
            <section key={cat.id} className="space-y-1.5">
              <h2 className="flex items-center gap-1.5 px-1 font-display text-xs font-bold uppercase tracking-wider text-muted">
                <span>{cat.icono}</span>
                <span>{cat.nombre}</span>
              </h2>

              <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                {catItems.map((it) => {
                  const prod = productos.find((p) => p.id === it.producto_id);
                  if (!prod) return null;
                  const lastPrice = getLastPriceForProduct(prod.id);
                  const isBought = it.estado === "comprado";
                  const isNotFound = it.estado === "no_encontrado";
                  const isPending = it.estado === "pendiente";

                  return (
                    <div
                      key={it.id}
                      className={`flex items-center gap-2.5 px-3 py-2.5 transition-colors ${
                        isBought ? "bg-success/8" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleMark(it.id, "comprado")}
                        aria-label={`Marcar ${prod.nombre} como comprado`}
                        className={`tap-press flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isBought
                            ? "border-success bg-success text-white"
                            : "border-border bg-canvas text-transparent hover:border-primary"
                        }`}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleMark(it.id, "comprado")}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p
                          className={`truncate font-display text-sm font-bold ${
                            isBought
                              ? "text-muted line-through"
                              : "text-main"
                          }`}
                        >
                          <span className="mr-1.5" aria-hidden="true">
                            {prod.icono}
                          </span>
                          {prod.nombre}
                        </p>
                        <p className="truncate text-[11px] text-muted tabular-nums">
                          {[it.cantidad_solicitada, it.nota]
                            .filter(Boolean)
                            .join(" · ") || prod.unidad_defecto}
                          {lastPrice
                            ? ` · Últ: ${formatPen(lastPrice.precioCentimos)}`
                            : ""}
                        </p>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <input
                          type="number"
                          step="0.10"
                          aria-label={`Precio de ${prod.nombre}`}
                          placeholder="S/"
                          value={
                            priceDrafts[it.id] ??
                            (it.precio_centimos !== undefined
                              ? (it.precio_centimos / 100).toFixed(2)
                              : "")
                          }
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [it.id]: e.target.value,
                            }))
                          }
                          className="h-9 w-16 rounded-full border border-border bg-canvas px-2 text-center text-base tabular-nums focus:border-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void handleMark(it.id, "no_encontrado")
                          }
                          aria-label="No había"
                          title="No había"
                          className={`tap-press flex h-8 w-8 items-center justify-center rounded-full ${
                            isNotFound
                              ? "bg-danger text-white"
                              : "bg-surface-alt text-muted hover:text-danger"
                          }`}
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMark(it.id, "pendiente")}
                          aria-label="Pendiente"
                          title="Pendiente"
                          className={`tap-press flex h-8 w-8 items-center justify-center rounded-full ${
                            isPending
                              ? "bg-warning text-[#1F2933]"
                              : "bg-surface-alt text-muted hover:text-main"
                          }`}
                        >
                          <Clock className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Modal finalizar compra */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center">
          <div className="card-ui w-full max-w-md space-y-4 p-5">
            <h3 className="font-display text-lg font-extrabold text-main">
              Resumen de compra
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="alert-success-ui rounded-xl p-2.5">
                <p className="font-display text-lg font-extrabold text-success tabular-nums">
                  {summary.comprados}
                </p>
                <p className="text-[11px] font-semibold text-main">Comprados</p>
              </div>
              <div className="alert-danger-ui rounded-xl p-2.5">
                <p className="font-display text-lg font-extrabold text-danger tabular-nums">
                  {summary.noEncontrados}
                </p>
                <p className="text-[11px] font-semibold text-main">No había</p>
              </div>
              <div className="alert-warning-ui rounded-xl p-2.5">
                <p className="font-display text-lg font-extrabold text-main tabular-nums">
                  {summary.pendientes}
                </p>
                <p className="text-[11px] font-semibold text-main">
                  Pendientes
                </p>
              </div>
            </div>

            {summary.totalCentimos > 0 && (
              <p className="text-center font-display text-base font-bold text-main tabular-nums">
                Total registrado: {formatPen(summary.totalCentimos)}
              </p>
            )}

            {summary.noEncontrados + summary.pendientes > 0 && (
              <div>
                <label
                  htmlFor="transfer-mode"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  ¿Qué hacer con lo no resuelto?
                </label>
                <select
                  id="transfer-mode"
                  value={transferMode}
                  onChange={(e) =>
                    setTransferMode(
                      e.target.value as "none" | "new" | "existing",
                    )
                  }
                  className="input-ui w-full px-3 text-base"
                >
                  <option value="new">
                    Trasladar a un ciclo nuevo automáticamente
                  </option>
                  <option value="none">Dejar solo en el historial</option>
                </select>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="min-h-12 flex-1 rounded-xl border border-border font-semibold text-main hover:bg-surface-alt"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  closeCiclo(activeCycle.id, transferMode);
                  setShowCloseModal(false);
                }}
                className="tap-press btn-primary-ui min-h-12 flex-1"
              >
                Cerrar ciclo
              </button>
            </div>
          </div>
        </div>
      )}
      <BuyerAddProductModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        productos={productos}
        categorias={categorias}
        existingProductIds={new Set(cycleItems.map((it) => it.producto_id))}
        onAddProduct={(producto, estado) =>
          addItemByComprador({
            cicloId: activeCycle.id,
            productoId: producto.id,
            estado,
          })
        }
        onCreateAndAddProduct={(input, estado) => {
          const created = addProducto(input);
          addItemByComprador({
            cicloId: activeCycle.id,
            productoId: created.id,
            estado,
          });
        }}
      />
    </div>
  );
}
