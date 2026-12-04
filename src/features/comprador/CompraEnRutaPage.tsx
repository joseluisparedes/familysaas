import {
  CheckCircle2,
  Clock,
  FileDown,
  MapPin,
  Plus,
  Share2,
  WifiOff,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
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
    online,
    setOnline,
  } = useHogar();

  const openCycles = ciclos.filter((c) => c.estado !== "cerrado");
  const [selectedCycleId, setSelectedCycleId] = useState(
    openCycles[0]?.id ?? "",
  );
  const [onlyPending, setOnlyPending] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [transferMode, setTransferMode] = useState<"none" | "new" | "existing">(
    "new",
  );
  const [copiedMsg, setCopiedMsg] = useState(false);

  const activeCycle =
    openCycles.find((c) => c.id === selectedCycleId) ?? openCycles[0];

  const activeLugarId = activeCycle
    ? (activeLugarByCiclo[activeCycle.id] ?? "")
    : "";
  const activeLugar = lugares.find((l) => l.id === activeLugarId);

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
      <div className="rounded-2xl border border-border-subtle bg-surface p-8 text-center">
        <p className="font-display text-lg font-bold text-ink">
          No hay ciclos activos para comprar
        </p>
        <p className="mt-1 text-sm text-ink-muted">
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
      cantidadComprada: qtyDrafts[itemId] || undefined,
    });
  };

  return (
    <div className="space-y-4">
      {/* Cabecera "Estoy en..." */}
      <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
              Recorrido de compra
            </p>
            <h1 className="font-display text-xl font-extrabold text-ink">
              {activeCycle.nombre}
            </h1>
            {openCycles.length > 1 && (
              <select
                aria-label="Cambiar ciclo en compra"
                value={activeCycle.id}
                onChange={(e) => setSelectedCycleId(e.target.value)}
                className="mt-1 rounded-lg border border-border-subtle bg-canvas px-2 py-1 text-xs font-semibold"
              >
                {openCycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOnline(!online)}
            className="tap-press inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-semibold text-ink-muted"
          >
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            {online ? "Simular sin señal" : "Volver a estar en línea"}
          </button>
        </div>

        <div className="mt-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-ink-muted">
            <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            Estoy en:{" "}
            {activeLugar ? activeLugar.nombre : "Elige un lugar para iniciar"}
          </p>
          <div className="flex flex-wrap gap-2">
            {lugares.map((lug) => (
              <button
                key={lug.id}
                type="button"
                onClick={() => startCompraEnLugar(activeCycle.id, lug.id)}
                className={`tap-press min-h-10 rounded-xl px-3.5 text-xs font-bold ${
                  activeLugarId === lug.id
                    ? "bg-brand text-white"
                    : "border border-border-subtle bg-canvas text-ink"
                }`}
              >
                {lug.nombre}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
          <button
            type="button"
            onClick={() => setOnlyPending((v) => !v)}
            className={`tap-press min-h-10 rounded-xl px-3 text-xs font-bold ${
              onlyPending
                ? "bg-falta text-white"
                : "border border-border-subtle bg-canvas text-ink"
            }`}
          >
            {onlyPending
              ? "Mostrando: Lo que falta"
              : "Ver lo que falta por comprar"}
          </button>

          <div className="flex items-center gap-2">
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
              className="tap-press inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-subtle px-3 text-xs font-semibold text-ink"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              {copiedMsg ? "Copiado" : "WhatsApp"}
            </button>
            <button
              type="button"
              onClick={() =>
                exportCycleToPdf(activeCycle, cycleItems, productos, lugares)
              }
              className="tap-press inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-subtle px-3 text-xs font-semibold text-ink"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="tap-press inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-bold text-white hover:bg-brand-hover"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Agregar
            </button>
            <button
              type="button"
              onClick={() => setShowCloseModal(true)}
              className="tap-press min-h-10 rounded-xl bg-ink px-3.5 text-xs font-bold text-white"
            >
              Finalizar compra
            </button>
          </div>
        </div>
      </div>

      {/* Lista agrupada por categoría */}
      <div className="space-y-4">
        {categorias.map((cat) => {
          const catItems = visibleItems.filter((it) => {
            const p = productos.find((pr) => pr.id === it.producto_id);
            return p?.categoria_id === cat.id;
          });
          if (catItems.length === 0) return null;

          return (
            <section key={cat.id} className="space-y-2">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-ink-muted">
                <span>{cat.icono}</span>
                <span>{cat.nombre}</span>
              </h2>

              <div className="space-y-2">
                {catItems.map((it) => {
                  const prod = productos.find((p) => p.id === it.producto_id);
                  if (!prod) return null;
                  const lastPrice = getLastPriceForProduct(prod.id);

                  return (
                    <div
                      key={it.id}
                      className={`rounded-2xl border p-3.5 ${
                        it.es_nuevo_en_ruta
                          ? "border-falta bg-falta-soft"
                          : "border-border-subtle bg-surface"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <span
                            className="text-2xl leading-none"
                            aria-hidden="true"
                          >
                            {prod.icono}
                          </span>
                          <div>
                            <p className="font-display text-base font-bold text-ink">
                              {prod.nombre}
                              {it.es_nuevo_en_ruta && (
                                <span className="ml-2 rounded-full bg-falta px-2 py-0.5 text-[10px] font-bold text-white">
                                  Nuevo
                                </span>
                              )}
                              {it.agregado_por_comprador && (
                                <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand">
                                  Agregado por comprador
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-ink-muted">
                              {[it.cantidad_solicitada, it.nota]
                                .filter(Boolean)
                                .join(" · ") || prod.unidad_defecto}
                            </p>
                            {lastPrice && (
                              <p className="mt-0.5 text-[11px] font-medium text-brand tabular-nums-pen">
                                Último precio:{" "}
                                {formatPen(lastPrice.precioCentimos)} en{" "}
                                {lastPrice.lugarNombre}
                              </p>
                            )}
                          </div>
                        </div>

                        <span className="rounded-lg bg-surface-subtle px-2 py-1 text-[11px] font-bold text-ink-muted">
                          {it.estado.replaceAll("_", " ")}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Cantidad real (opc.)"
                          value={qtyDrafts[it.id] ?? it.cantidad_comprada ?? ""}
                          onChange={(e) =>
                            setQtyDrafts((prev) => ({
                              ...prev,
                              [it.id]: e.target.value,
                            }))
                          }
                          className="min-h-10 rounded-xl border border-border-subtle bg-canvas px-3 text-xs"
                        />
                        <input
                          type="number"
                          step="0.10"
                          placeholder="Precio S/ (opc.)"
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
                          className="min-h-10 rounded-xl border border-border-subtle bg-canvas px-3 text-xs tabular-nums-pen"
                        />
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => void handleMark(it.id, "comprado")}
                          className={`tap-press flex min-h-11 items-center justify-center gap-1 rounded-xl text-xs font-bold ${
                            it.estado === "comprado"
                              ? "bg-comprado text-white"
                              : "border border-comprado/30 bg-comprado-soft text-comprado"
                          }`}
                        >
                          <CheckCircle2
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                          Comprado
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleMark(it.id, "no_encontrado")
                          }
                          className={`tap-press flex min-h-11 items-center justify-center gap-1 rounded-xl text-xs font-bold ${
                            it.estado === "no_encontrado"
                              ? "bg-no-encontrado text-white"
                              : "border border-no-encontrado/30 bg-no-encontrado-soft text-no-encontrado"
                          }`}
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          No había
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMark(it.id, "pendiente")}
                          className={`tap-press flex min-h-11 items-center justify-center gap-1 rounded-xl text-xs font-bold ${
                            it.estado === "pendiente"
                              ? "bg-pendiente text-white"
                              : "border border-pendiente/30 bg-pendiente-soft text-pendiente"
                          }`}
                        >
                          <Clock className="h-4 w-4" aria-hidden="true" />
                          Pendiente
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
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-surface p-5 shadow-xl">
            <h3 className="font-display text-lg font-extrabold">
              Resumen de compra
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-comprado-soft p-2.5">
                <p className="font-display text-lg font-extrabold text-comprado">
                  {summary.comprados}
                </p>
                <p className="text-[11px] font-semibold text-comprado">
                  Comprados
                </p>
              </div>
              <div className="rounded-xl bg-no-encontrado-soft p-2.5">
                <p className="font-display text-lg font-extrabold text-no-encontrado">
                  {summary.noEncontrados}
                </p>
                <p className="text-[11px] font-semibold text-no-encontrado">
                  No había
                </p>
              </div>
              <div className="rounded-xl bg-pendiente-soft p-2.5">
                <p className="font-display text-lg font-extrabold text-pendiente">
                  {summary.pendientes}
                </p>
                <p className="text-[11px] font-semibold text-pendiente">
                  Pendientes
                </p>
              </div>
            </div>

            {summary.totalCentimos > 0 && (
              <p className="text-center font-display text-base font-bold tabular-nums-pen">
                Total registrado: {formatPen(summary.totalCentimos)}
              </p>
            )}

            {summary.noEncontrados + summary.pendientes > 0 && (
              <div>
                <label
                  htmlFor="transfer-mode"
                  className="mb-1 block text-xs font-semibold text-ink-muted"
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
                  className="min-h-11 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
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
                className="min-h-12 flex-1 rounded-xl border border-border-subtle font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  closeCiclo(activeCycle.id, transferMode);
                  setShowCloseModal(false);
                }}
                className="tap-press min-h-12 flex-1 rounded-xl bg-brand font-bold text-white"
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
