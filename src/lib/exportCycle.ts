import { jsPDF } from "jspdf";
import type { Ciclo, ItemCiclo, LugarCompra, Producto } from "@/types/hogar";

export function formatPen(centimos?: number): string {
  if (centimos === undefined || centimos === null) return "—";
  return `S/ ${(centimos / 100).toFixed(2)}`;
}

export function buildWhatsAppCycleText(
  ciclo: Ciclo,
  items: ItemCiclo[],
  productos: Producto[],
  lugares: LugarCompra[],
): string {
  const prodMap = new Map(productos.map((p) => [p.id, p]));
  const lugarMap = new Map(lugares.map((l) => [l.id, l]));

  const lines: string[] = [
    `*Hogar — ${ciclo.nombre}* (${ciclo.estado.toUpperCase()})`,
    "",
  ];

  let totalCentimos = 0;
  for (const item of items) {
    const prod = prodMap.get(item.producto_id);
    if (!prod) continue;
    const badge =
      item.estado === "comprado"
        ? "✅"
        : item.estado === "no_encontrado"
          ? "❌"
          : "⏳";
    const qty = item.cantidad_comprada || item.cantidad_solicitada || "";
    const lugar = item.lugar_id
      ? ` · ${lugarMap.get(item.lugar_id)?.nombre ?? ""}`
      : "";
    const precio =
      item.precio_centimos !== undefined
        ? ` · ${formatPen(item.precio_centimos)}`
        : "";
    if (item.precio_centimos) totalCentimos += item.precio_centimos;
    lines.push(
      `${badge} ${prod.nombre}${qty ? ` (${qty})` : ""}${lugar}${precio}`,
    );
  }

  if (totalCentimos > 0) {
    lines.push("", `*Total registrado:* ${formatPen(totalCentimos)}`);
  }

  return lines.join("\n");
}

export function exportCycleToPdf(
  ciclo: Ciclo,
  items: ItemCiclo[],
  productos: Producto[],
  lugares: LugarCompra[],
): void {
  const doc = new jsPDF();
  const prodMap = new Map(productos.map((p) => [p.id, p]));
  const lugarMap = new Map(lugares.map((l) => [l.id, l]));

  doc.setFontSize(16);
  doc.text(`Hogar — ${ciclo.nombre}`, 14, 18);
  doc.setFontSize(10);
  doc.text(
    `Estado: ${ciclo.estado} | Fecha: ${new Date().toLocaleDateString("es-PE")}`,
    14,
    26,
  );

  let y = 36;
  let totalCentimos = 0;
  for (const item of items) {
    const prod = prodMap.get(item.producto_id);
    if (!prod) continue;
    const lugar = item.lugar_id
      ? (lugarMap.get(item.lugar_id)?.nombre ?? "")
      : "";
    const precio =
      item.precio_centimos !== undefined ? formatPen(item.precio_centimos) : "";
    if (item.precio_centimos) totalCentimos += item.precio_centimos;

    const row =
      `[${item.estado}] ${prod.nombre} ${item.cantidad_comprada || item.cantidad_solicitada || ""} ${lugar} ${precio}`.trim();
    doc.text(row, 14, y);
    y += 7;
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
  }

  if (totalCentimos > 0) {
    doc.setFontSize(12);
    doc.text(`Total gastado: ${formatPen(totalCentimos)}`, 14, y + 6);
  }

  doc.save(`${ciclo.nombre.toLowerCase().replace(/\s+/g, "-")}.pdf`);
}
