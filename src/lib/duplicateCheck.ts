import type { Producto } from "@/types/hogar";

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w))
    .join(" ")
    .trim();
}

export function normalizeExactName(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function findDuplicateByName<T extends { id: string; nombre: string }>(
  candidateName: string,
  items: T[],
  excludeId?: string,
): T | undefined {
  const norm = normalizeExactName(candidateName);
  if (!norm) return undefined;
  return items.find(
    (item) =>
      item.id !== excludeId && normalizeExactName(item.nombre) === norm,
  );
}

export function findSimilarProducts(
  candidateName: string,
  productos: Producto[],
): Producto[] {
  const norm = normalizeText(candidateName);
  if (norm.length < 3) return [];

  const tokens = norm.split(" ").filter((t) => t.length >= 3);
  return productos.filter((p) => {
    if (!p.activo) return false;
    const pNorm = normalizeText(p.nombre);
    if (pNorm === norm || pNorm.includes(norm) || norm.includes(pNorm)) {
      return true;
    }
    return tokens.some((token) => pNorm.includes(token));
  });
}
