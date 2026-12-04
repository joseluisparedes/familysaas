import type { Categoria, Producto } from "@/types/hogar";

/**
 * Mapa semántico de términos cotidianos del hogar en español (Perú)
 * para encontrar productos aunque el usuario busque por sinónimo, uso o grupo.
 */
const SEMANTIC_GROUPS: string[][] = [
  [
    "lacteos",
    "leche",
    "yogur",
    "yogurt",
    "queso",
    "mantequilla",
    "crema",
    "desayuno",
  ],
  [
    "proteina",
    "proteinas",
    "carne",
    "pollo",
    "pechuga",
    "res",
    "bisteck",
    "molida",
    "cerdo",
    "chuleta",
    "pescado",
    "atun",
    "huevo",
    "huevos",
  ],
  [
    "fruta",
    "frutas",
    "platano",
    "manzana",
    "naranja",
    "mandarina",
    "pera",
    "fresa",
    "papaya",
    "sandia",
    "pina",
    "arandanos",
    "aguacate",
    "palta",
  ],
  [
    "verdura",
    "verduras",
    "vegetal",
    "vegetales",
    "ensalada",
    "tomate",
    "cebolla",
    "zanahoria",
    "limon",
    "ajo",
    "cilantro",
    "culantro",
    "pimiento",
    "aji",
  ],
  ["tuberculo", "tuberculos", "papa", "camote", "yuca", "olluco"],
  [
    "abarrotes",
    "despensa",
    "arroz",
    "azucar",
    "aceite",
    "fideos",
    "pasta",
    "sal",
    "harina",
    "menestra",
    "lenteja",
  ],
  [
    "bebida",
    "bebidas",
    "agua",
    "gaseosa",
    "jugo",
    "frugos",
    "refresco",
    "te",
    "infusion",
    "manzanilla",
    "boldo",
    "coca",
    "inca",
    "emoliente",
    "linaza",
  ],
  [
    "limpieza",
    "aseo hogar",
    "detergente",
    "lejia",
    "cloro",
    "lavavajillas",
    "desinfectante",
    "limpiador",
    "piso",
    "bolsa",
    "basura",
    "esponja",
  ],
  [
    "higiene",
    "aseo personal",
    "bano",
    "shampoo",
    "champu",
    "acondicionador",
    "jabon",
    "papel higienico",
    "papel toalla",
    "pasta dental",
    "cepillo",
  ],
  [
    "snack",
    "snacks",
    "lonchera",
    "galleta",
    "galletas",
    "cancha",
    "dulce",
    "postre",
  ],
  ["panaderia", "pan", "molde", "tostada", "desayuno", "jamon", "mixto"],
];

export function normalizeSemanticText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a === b) return true;
  let i = 0;
  let j = 0;
  let diffs = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      diffs += 1;
      if (diffs > 1) return false;
      if (a.length > b.length) i += 1;
      else if (b.length > a.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
  }
  return diffs + (a.length - i) + (b.length - j) <= 1;
}

function expandSemanticTerms(token: string): string[] {
  const expanded = new Set<string>([token]);
  for (const group of SEMANTIC_GROUPS) {
    if (
      group.some(
        (term) => term === token || (token.length >= 4 && term.includes(token)),
      )
    ) {
      for (const term of group) {
        expanded.add(term);
      }
    }
  }
  return Array.from(expanded);
}

export interface SemanticProductResult {
  producto: Producto;
  categoriaNombre: string;
  categoriaIcono: string;
  score: number;
}

/**
 * Evalúa si un texto (nombre, categoría, unidad y textos extra como nota o lugar)
 * coincide semánticamente con la consulta, ignorando tildes y tolerando sinónimos/typos.
 */
export function matchesSemanticText(input: {
  query: string;
  nombre: string;
  categoriaNombre?: string;
  unidad?: string;
  extraTexts?: Array<string | undefined>;
}): boolean {
  const normalizedQuery = normalizeSemanticText(input.query);
  if (!normalizedQuery) return true;
  const tokens = normalizedQuery.split(" ");

  const normName = normalizeSemanticText(input.nombre);
  const normCat = normalizeSemanticText(input.categoriaNombre ?? "");
  const normUnit = normalizeSemanticText(input.unidad ?? "");
  const normExtras = (input.extraTexts ?? [])
    .map((t) => normalizeSemanticText(t ?? ""))
    .filter(Boolean);
  const haystackWords = [normName, normCat, normUnit, ...normExtras]
    .join(" ")
    .split(" ")
    .filter(Boolean);

  for (const token of tokens) {
    if (
      normName.includes(token) ||
      normCat.includes(token) ||
      normUnit.includes(token) ||
      normExtras.some((e) => e.includes(token))
    ) {
      continue;
    }

    const synonyms = expandSemanticTerms(token);
    const matchedSynonym = synonyms.some(
      (syn) =>
        normName.includes(syn) ||
        normCat.includes(syn) ||
        normExtras.some((e) => e.includes(syn)),
    );
    const matchedFuzzy =
      token.length >= 4 &&
      haystackWords.some(
        (w) => w.length >= 4 && editDistanceAtMostOne(token, w),
      );

    if (!matchedSynonym && !matchedFuzzy) {
      return false;
    }
  }

  return true;
}

/**
 * Busca productos usando coincidencia directa, por tokens, sinónimos semánticos
 * del hogar y tolerancia tipográfica leve, además de filtro opcional por categoría.
 */
export function semanticSearchProducts(input: {
  productos: Producto[];
  categorias: Categoria[];
  query: string;
  categoriaId?: string;
}): SemanticProductResult[] {
  const { productos, categorias, query, categoriaId } = input;
  const catMap = new Map(categorias.map((c) => [c.id, c]));
  const normalizedQuery = normalizeSemanticText(query);
  const tokens = normalizedQuery ? normalizedQuery.split(" ") : [];

  const results: SemanticProductResult[] = [];

  for (const prod of productos) {
    if (!prod.activo) continue;
    if (
      categoriaId &&
      categoriaId !== "all" &&
      prod.categoria_id !== categoriaId
    ) {
      continue;
    }

    const cat = catMap.get(prod.categoria_id);
    const catNombre = cat?.nombre ?? "Otros";
    const catIcono = cat?.icono ?? "📦";

    if (tokens.length === 0) {
      results.push({
        producto: prod,
        categoriaNombre: catNombre,
        categoriaIcono: catIcono,
        score: prod.uso_count,
      });
      continue;
    }

    const normName = normalizeSemanticText(prod.nombre);
    const normCat = normalizeSemanticText(catNombre);
    const normUnit = normalizeSemanticText(prod.unidad_defecto);
    const haystackWords = `${normName} ${normCat} ${normUnit}`.split(" ");

    let totalScore = 0;
    let allTokensMatched = true;

    for (const token of tokens) {
      if (normName === token) {
        totalScore += 100;
      } else if (normName.startsWith(token)) {
        totalScore += 70;
      } else if (normName.includes(token)) {
        totalScore += 50;
      } else if (normCat.includes(token) || normUnit.includes(token)) {
        totalScore += 30;
      } else {
        // Búsqueda semántica por sinónimos / grupo o tolerancia a 1 error tipográfico
        const synonyms = expandSemanticTerms(token);
        const matchedSynonym = synonyms.some(
          (syn) => normName.includes(syn) || normCat.includes(syn),
        );
        const matchedFuzzy =
          token.length >= 4 &&
          haystackWords.some(
            (w) => w.length >= 4 && editDistanceAtMostOne(token, w),
          );

        if (matchedSynonym) {
          totalScore += 20;
        } else if (matchedFuzzy) {
          totalScore += 15;
        } else {
          allTokensMatched = false;
          break;
        }
      }
    }

    if (allTokensMatched) {
      results.push({
        producto: prod,
        categoriaNombre: catNombre,
        categoriaIcono: catIcono,
        score: totalScore * 100 + prod.uso_count,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
