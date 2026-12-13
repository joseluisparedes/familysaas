import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { Producto } from "@/types/hogar";

export interface DespensaIaActionItem {
  productoId?: string | null;
  nombre: string;
  cantidad?: string;
  categoriaSugerida?: string;
}

export interface DespensaIaDoubt {
  termino: string;
  opciones: Array<{ productoId?: string | null; nombre: string }>;
}

export interface DespensaIaResult {
  provider: string;
  reply: string;
  transcript?: string;
  agregar: DespensaIaActionItem[];
  yaTengo: DespensaIaActionItem[];
  quitar: DespensaIaActionItem[];
  dudas?: DespensaIaDoubt[];
  dudaOpcional?: DespensaIaDoubt;
}

export interface DespensaChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface DespensaCycleItemSummary {
  nombre: string;
  cantidad?: string;
  estado: string;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function spanishStem(word: string): string {
  const clean = normalizeText(word).replace(/[^a-z0-9]/g, "");
  if (clean.length <= 4) return clean;
  return clean.replace(/(itas?|itos?|citas?|citos?|es|s|a|o)$/, "");
}

export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("No se pudo leer el archivo."));
      }
    };
    reader.onerror = () => reject(new Error("Error leyendo el archivo."));
    reader.readAsDataURL(file);
  });
}

async function extractTextFromImageLocal(imageFile: File): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("spa");
  try {
    const {
      data: { text },
    } = await worker.recognize(imageFile);
    return text.trim();
  } finally {
    await worker.terminate();
  }
}

export async function analyzeDespensaInput(params: {
  text?: string;
  imageFile?: File | null;
  audioBlob?: Blob | null;
  productos: Producto[];
  currentCycleName?: string;
  currentCycleProductIds: string[];
  currentCycleItems?: DespensaCycleItemSummary[];
  history?: DespensaChatTurn[];
}): Promise<DespensaIaResult> {
  const {
    text,
    imageFile,
    audioBlob,
    productos,
    currentCycleName,
    currentCycleItems,
    history,
  } = params;

  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase no está configurado. Revisa VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.",
    );
  }

  const imageBase64 = imageFile ? await fileToBase64(imageFile) : undefined;
  const audioBase64 = audioBlob ? await fileToBase64(audioBlob) : undefined;

  // Compactar catálogo a <= 35 productos relevantes con IDs cortos ("0", "1", ...)
  // usando raíces en español (ej. "Alverjitas" -> "alverj" coincide con "Alverjas").
  const queryWords = (text ?? "")
    .split(/\s+/)
    .map((w) => spanishStem(w))
    .filter((w) => w.length >= 3);

  const activeProducts = productos.filter((p) => p.activo);
  const matchedProducts = queryWords.length
    ? activeProducts.filter((p) => {
        const prodWords = p.nombre.split(/\s+/).map((w) => spanishStem(w));
        return queryWords.some((qw) =>
          prodWords.some(
            (pw) =>
              pw.includes(qw) ||
              qw.includes(pw) ||
              (qw.length >= 5 && pw.startsWith(qw.slice(0, 5))),
          ),
        );
      })
    : [];
  const topUsed = [...activeProducts]
    .sort((a, b) => (b.uso_count ?? 0) - (a.uso_count ?? 0))
    .slice(0, 25);

  const compactProducts: Producto[] = [];
  const seenIds = new Set<string>();
  for (const p of [...matchedProducts, ...topUsed]) {
    if (!seenIds.has(p.id)) {
      seenIds.add(p.id);
      compactProducts.push(p);
    }
    if (compactProducts.length >= 35) break;
  }

  const shortIdToRealId = new Map<string, string>();
  const compactCatalog = compactProducts.map((p, idx) => {
    const shortId = String(idx);
    shortIdToRealId.set(shortId, p.id);
    return {
      id: shortId,
      nombre: p.nombre,
      unidad_defecto: p.unidad_defecto,
    };
  });

  const invokeAgent = async (payloadBody: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke<
      DespensaIaResult & { error?: string }
    >("despensa-ia", { body: payloadBody });

    if (error) {
      let detailed = error.message;
      try {
        const ctx = (error as { context?: Response }).context;
        if (ctx) {
          const body = (await ctx.json()) as { error?: string };
          if (body?.error) detailed = body.error;
        }
      } catch {
        // keep default error.message
      }
      throw new Error(detailed || "Error al consultar el agente Despensa IA.");
    }

    if (data?.error) {
      throw new Error(data.error);
    }

    return data;
  };

  let data: DespensaIaResult | null | undefined;
  try {
    data = await invokeAgent({
      text: text?.trim() || undefined,
      imageBase64,
      imageMimeType: imageFile?.type,
      audioBase64,
      audioMimeType: audioBlob?.type || "audio/mp4",
      catalog: compactCatalog,
      currentCycleName,
      currentCycleProductIds: [],
      currentCycleItems: (currentCycleItems ?? []).slice(0, 30),
      history: (history ?? []).slice(-4),
    });
  } catch (err) {
    // Si la visión en la nube falla (ej. 429 en OpenRouter :free), usar OCR local con Tesseract
    // y enviar el texto extraído directo a Groq (que no tiene 429 de visión).
    if (imageFile) {
      const ocrText = await extractTextFromImageLocal(imageFile);
      if (ocrText.length >= 3) {
        const combined = [
          text?.trim(),
          `Productos leídos de la imagen:\n${ocrText}`,
        ]
          .filter(Boolean)
          .join("\n\n");

        data = await invokeAgent({
          text: combined,
          catalog: compactCatalog,
          currentCycleName,
          currentCycleProductIds: [],
          currentCycleItems: (currentCycleItems ?? []).slice(0, 30),
          history: (history ?? []).slice(-4),
        });
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }

  if (!data) {
    return {
      provider: "edge",
      reply: "Listo.",
      agregar: [],
      yaTengo: [],
      quitar: [],
    };
  }

  const mapShortId = (id?: string | null) =>
    id && shortIdToRealId.has(id) ? shortIdToRealId.get(id) : id;

  return {
    ...data,
    agregar: data.agregar.map((it) => ({
      ...it,
      productoId: mapShortId(it.productoId),
    })),
    yaTengo: data.yaTengo.map((it) => ({
      ...it,
      productoId: mapShortId(it.productoId),
    })),
    quitar: data.quitar.map((it) => ({
      ...it,
      productoId: mapShortId(it.productoId),
    })),
    dudas: data.dudas?.map((d) => ({
      ...d,
      opciones: d.opciones.map((op) => ({
        ...op,
        productoId: mapShortId(op.productoId),
      })),
    })),
    dudaOpcional: data.dudaOpcional
      ? {
          ...data.dudaOpcional,
          opciones: data.dudaOpcional.opciones.map((op) => ({
            ...op,
            productoId: mapShortId(op.productoId),
          })),
        }
      : undefined,
  };
}
