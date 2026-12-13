// Supabase Edge Function: despensa-ia
// Agente de IA conversacional y multimodal para Despensa del Hogar (Groq LLM + Whisper + Llama Visión)
// con respaldo automático en Cloudflare Workers AI / OpenRouter (:free).

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface CatalogItem {
  id: string;
  nombre: string;
  unidad_defecto: string;
}

interface CycleItemSummary {
  nombre: string;
  cantidad?: string;
  estado: string;
}

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

interface DespensaRequest {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
  catalog?: CatalogItem[];
  currentCycleName?: string;
  currentCycleProductIds?: string[];
  currentCycleItems?: CycleItemSummary[];
  history?: ChatTurn[];
}

interface DespensaResponse {
  provider: string;
  reply: string;
  transcript?: string;
  agregar: Array<{
    productoId?: string | null;
    nombre: string;
    cantidad?: string;
    categoriaSugerida?: string;
  }>;
  yaTengo: Array<{ productoId?: string | null; nombre: string }>;
  quitar: Array<{ productoId?: string | null; nombre: string }>;
  dudas?: Array<{
    termino: string;
    opciones: Array<{ productoId?: string | null; nombre: string }>;
  }>;
  dudaOpcional?: {
    termino: string;
    opciones: Array<{ productoId?: string | null; nombre: string }>;
  };
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes(",") ? base64.split(",")[1] : base64;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function transcribeWithGroqWhisper(
  audioBase64: string,
  audioMimeType: string,
  groqKey: string,
): Promise<string> {
  const ext = audioMimeType.includes("mpeg")
    ? "mp3"
    : audioMimeType.includes("wav")
      ? "wav"
      : audioMimeType.includes("ogg")
        ? "ogg"
        : "m4a";

  const bytes = base64ToUint8Array(audioBase64);
  const blob = new Blob([bytes], { type: audioMimeType || "audio/mp4" });
  const form = new FormData();
  form.append("file", blob, `nota.${ext}`);
  form.append("model", "whisper-large-v3-turbo");
  form.append("language", "es");
  form.append("response_format", "json");

  const res = await fetch(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq Whisper error (${res.status}): ${errText}`);
  }
  const data = (await res.json()) as { text?: string };
  return data.text?.trim() ?? "";
}

async function describeImageWithVision(
  imageBase64: string,
  imageMimeType: string,
  userHint: string,
  groqKey?: string,
  openRouterKey?: string,
  cfAccountId?: string,
  cfToken?: string,
): Promise<{ description: string; provider: string }> {
  const dataUrl = imageBase64.startsWith("data:")
    ? imageBase64
    : `data:${imageMimeType || "image/jpeg"};base64,${imageBase64}`;

  const prompt =
    "Observa esta foto de despensa, refrigeradora o boleta de supermercado. " +
    "Lista en español de forma breve qué productos faltan o están por acabarse y qué productos ya hay o se compraron. " +
    (userHint ? `Nota del usuario: "${userHint}"` : "");

  const errors: string[] = [];

  // 1. Verificar si Groq tiene algún modelo de visión activo en la cuenta
  if (groqKey) {
    let visionModels: string[] = [];

    try {
      const modelsRes = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${groqKey}` },
      });
      if (modelsRes.ok) {
        const modelsData = (await modelsRes.json()) as {
          data?: Array<{ id: string }>;
        };
        const discoveredAll = (modelsData.data ?? []).map((m) => m.id);
        visionModels = discoveredAll.filter((id) =>
          /vision|llama-4|scout|maverick|pixtral|llava|vl\b/i.test(id),
        );
      }
    } catch {
      // ignore
    }

    for (const model of visionModels.slice(0, 3)) {
      const res = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${groqKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "user",
                content: [
                  { type: "text", text: prompt },
                  { type: "image_url", image_url: { url: dataUrl } },
                ],
              },
            ],
            temperature: 0.2,
            max_tokens: 400,
          }),
        },
      );
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { description: text, provider: `groq:${model}` };
      } else {
        errors.push(
          `Groq Vision ${model} (${res.status}): ${await res.text()}`,
        );
      }
    }
  }

  // 2. Cloudflare Workers AI (10,000 Neurons/día gratis)
  if (cfAccountId && cfToken) {
    const cfEndpoint = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/run/@cf/meta/llama-3.2-11b-vision-instruct`;
    const runCfLlama = () =>
      fetch(cfEndpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [{ role: "user", content: prompt }],
          image: dataUrl,
          max_tokens: 400,
        }),
      });

    let res = await runCfLlama();
    if (!res.ok) {
      const errBody = await res.text();
      // Si es el primer uso en la cuenta, aceptar automáticamente la licencia de Meta y reintentar
      if (/agree|license/i.test(errBody)) {
        await fetch(cfEndpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ prompt: "agree" }),
        });
        res = await runCfLlama();
      } else {
        errors.push(`CF Llama Vision (${res.status}): ${errBody}`);
      }
    }

    if (res.ok) {
      const data = (await res.json()) as {
        result?: { description?: string; response?: string };
      };
      const text =
        data.result?.response?.trim() || data.result?.description?.trim();
      if (text)
        return { description: text, provider: "cloudflare-llama-vision" };
    } else if (errors.length === 0) {
      errors.push(`CF Llama Vision (${res.status}): ${await res.text()}`);
    }

    // Respaldo dentro de Cloudflare con LLaVA 1.5
    const llavaRes = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/run/@cf/llava-hf/llava-1.5-7b-hf`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          image: Array.from(
            base64ToUint8Array(
              imageBase64.includes(",")
                ? imageBase64.split(",")[1]
                : imageBase64,
            ),
          ),
          max_tokens: 400,
        }),
      },
    );
    if (llavaRes.ok) {
      const data = (await llavaRes.json()) as {
        result?: { description?: string; response?: string };
      };
      const text =
        data.result?.description?.trim() || data.result?.response?.trim();
      if (text) return { description: text, provider: "cloudflare-llava" };
    } else {
      errors.push(`CF LLaVA (${llavaRes.status}): ${await llavaRes.text()}`);
    }
  }

  // 3. Fallback a OpenRouter (:free con autodescubrimiento de modelos de visión)
  if (openRouterKey) {
    let orVisionModels = [
      "qwen/qwen2.5-vl-32b-instruct:free",
      "meta-llama/llama-3.2-11b-vision-instruct:free",
      "mistralai/mistral-small-3.1-24b-instruct:free",
      "openrouter/free",
      "google/gemma-3-27b-it:free",
    ];

    try {
      const orModelsRes = await fetch("https://openrouter.ai/api/v1/models");
      if (orModelsRes.ok) {
        const orData = (await orModelsRes.json()) as {
          data?: Array<{
            id: string;
            architecture?: { input_modalities?: string[] };
          }>;
        };
        const freeVision = (orData.data ?? [])
          .filter(
            (m) =>
              m.id.endsWith(":free") &&
              m.architecture?.input_modalities?.includes("image"),
          )
          .map((m) => m.id);
        if (freeVision.length > 0) {
          // Priorizar modelos que no dependan del pool compartido de Google AI Studio primero
          const nonGoogle = freeVision.filter((m) => !m.startsWith("google/"));
          const google = freeVision.filter((m) => m.startsWith("google/"));
          const ordered = [...nonGoogle, "openrouter/free", ...google];
          const preferred = orVisionModels.filter((m) => ordered.includes(m));
          const others = ordered.filter((m) => !preferred.includes(m));
          orVisionModels = Array.from(new Set([...preferred, ...others]));
        }
      }
    } catch {
      // mantener lista por defecto
    }

    for (const model of orVisionModels.slice(0, 8)) {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openRouterKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: dataUrl } },
              ],
            },
          ],
          max_tokens: 400,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { description: text, provider: `openrouter:${model}` };
      } else {
        errors.push(`OpenRouter ${model} (${res.status}): ${await res.text()}`);
      }
    }
  }

  throw new Error(
    errors.join(" | ") ||
      "Tu cuenta gratuita de Groq no incluye modelos de visión. Agrega OPENROUTER_API_KEY (gratis en openrouter.ai) o CLOUDFLARE_API_TOKEN en Supabase Secrets para leer fotos.",
  );
}

async function runAgentTurn(
  combinedText: string,
  reqBody: DespensaRequest,
  groqKey?: string,
  openRouterKey?: string,
): Promise<Omit<DespensaResponse, "transcript">> {
  const catalog = reqBody.catalog ?? [];
  const catalogSummary = catalog
    .slice(0, 35)
    .map((p) => `${p.id}:${p.nombre}`)
    .join(", ");

  const currentItemsText =
    (reqBody.currentCycleItems ?? [])
      .slice(0, 30)
      .map((i) => `${i.nombre}${i.cantidad ? `(${i.cantidad})` : ""}`)
      .join(", ") || "vacía";

  const systemPrompt = `Eres "Despensa IA", un agente de IA amigable, natural y práctico que ayuda a una familia en Perú a gestionar su lista de compras ("${reqBody.currentCycleName || "Lista activa"}").

Responde SIEMPRE en formato JSON válido con esta estructura exacta:
{
  "reply": "Tu respuesta conversacional breve y natural en español.",
  "agregar": [{"productoId": "id_si_coincide_o_null", "nombre": "Nombre producto", "cantidad": "opcional ej. 2kg", "categoriaSugerida": "ej. Verduras, Carnes, Lácteos"}],
  "yaTengo": [{"productoId": "id_si_coincide_o_null", "nombre": "Nombre producto"}],
  "quitar": [{"productoId": "id_si_coincide_o_null", "nombre": "Nombre producto"}],
  "dudas": [{"termino": "ej. alverjitas", "opciones": [{"productoId": "id", "nombre": "Alverjas"}]}]
}

Reglas clave del agente:
1. Si el usuario saluda ("Hola", "Buenas"), agradece, o hace una pregunta ("¿qué falta?", "¿qué hay en la lista?"), responde de forma cálida y útil en "reply" usando el estado actual de la lista, y deja "agregar", "yaTengo", "quitar" y "dudas" vacíos []. NUNCA agregues saludos ni palabras sueltas como productos.
2. Si el usuario menciona productos que faltan, ponlos en "agregar". Si coincide claramente con el catálogo (id:nombre), usa su "productoId" exacto. Si NO existe en el catálogo, deja "productoId": null e indica "categoriaSugerida" (ej. Verduras, Carnes, Abarrotes, Lácteos, Limpieza).
3. Si hay duda semántica o diminutivo/variante (ej. dijo "alverjitas" y en el catálogo está "Alverjas", o dijo "leche" y hay dos variantes), NO lo pongas en "agregar"; ponlo en "dudas" para preguntarle si quiso decir ese ítem.
4. Si el usuario dice "ya tengo X" o "ya compré X", ponlo en "yaTengo" y confírmalo en "reply".

Estado actual de la lista "${reqBody.currentCycleName || "Activa"}":
${currentItemsText}

Catálogo disponible del hogar:
${catalogSummary}`;

  const historyMessages = (reqBody.history ?? []).slice(-8).map((turn) => ({
    role: turn.role,
    content: turn.text,
  }));

  const messages = [
    { role: "system", content: systemPrompt },
    ...historyMessages,
    { role: "user", content: combinedText },
  ];

  const errors: string[] = [];

  if (groqKey) {
    // Descubrir modelos activos en la cuenta de Groq para evitar 404 si alguno fue retirado o restringido
    let candidateModels = [
      "meta-llama/llama-4-scout-17b-16e-instruct",
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "qwen/qwen3-32b",
      "llama-3.3-70b-versatile",
      "llama-3.1-8b-instant",
    ];

    try {
      const modelsRes = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${groqKey}` },
      });
      if (modelsRes.ok) {
        const modelsData = (await modelsRes.json()) as {
          data?: Array<{ id: string }>;
        };
        const available = (modelsData.data ?? [])
          .map((m) => m.id)
          .filter(
            (id) =>
              !/whisper|tts|guard|safeguard|prompt-guard|orpheus|allam/i.test(
                id,
              ),
          );
        if (available.length > 0) {
          const preferred = candidateModels.filter((m) =>
            available.includes(m),
          );
          const others = available.filter((m) => !preferred.includes(m));
          candidateModels = [...preferred, ...others];
        }
      }
    } catch {
      // mantener lista por defecto si falla /models
    }

    for (const model of candidateModels.slice(0, 4)) {
      const res = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${groqKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            response_format: { type: "json_object" },
            temperature: 0.25,
            max_tokens: 450,
            messages,
          }),
        },
      );
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = data.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<DespensaResponse>;
          return {
            provider: `groq:${model}`,
            reply: parsed.reply ?? "Listo.",
            agregar: Array.isArray(parsed.agregar) ? parsed.agregar : [],
            yaTengo: Array.isArray(parsed.yaTengo) ? parsed.yaTengo : [],
            quitar: Array.isArray(parsed.quitar) ? parsed.quitar : [],
            dudas: Array.isArray(parsed.dudas) ? parsed.dudas : undefined,
            dudaOpcional: parsed.dudaOpcional ?? undefined,
          };
        }
      } else {
        const errBody = await res.text();
        errors.push(`Groq ${model} (${res.status}): ${errBody}`);
      }
    }
  }

  if (openRouterKey) {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "meta-llama/llama-3.3-70b-instruct:free",
        response_format: { type: "json_object" },
        temperature: 0.25,
        messages,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = data.choices?.[0]?.message?.content;
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DespensaResponse>;
        return {
          provider: "openrouter:free",
          reply: parsed.reply ?? "Listo.",
          agregar: Array.isArray(parsed.agregar) ? parsed.agregar : [],
          yaTengo: Array.isArray(parsed.yaTengo) ? parsed.yaTengo : [],
          quitar: Array.isArray(parsed.quitar) ? parsed.quitar : [],
          dudaOpcional: parsed.dudaOpcional ?? undefined,
        };
      }
    } else {
      errors.push(`OpenRouter (${res.status}): ${await res.text()}`);
    }
  }

  throw new Error(
    errors.join(" | ") ||
      "No se encontró GROQ_API_KEY ni OPENROUTER_API_KEY en Supabase Secrets.",
  );
}

// @ts-expect-error Deno global en runtime de Supabase Edge Functions
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as DespensaRequest;
    // @ts-expect-error Deno global
    const groqKey = Deno.env.get("GROQ_API_KEY") ?? "";
    // @ts-expect-error Deno global
    const openRouterKey = Deno.env.get("OPENROUTER_API_KEY") ?? "";
    // @ts-expect-error Deno global
    const cfAccountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ?? "";
    // @ts-expect-error Deno global
    const cfToken = Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "";

    const parts: string[] = [];
    let transcript: string | undefined;

    if (body.text?.trim()) {
      parts.push(body.text.trim());
    }

    if (body.audioBase64) {
      if (!groqKey) {
        throw new Error(
          "GROQ_API_KEY requerida para transcribir audio con Whisper.",
        );
      }
      transcript = await transcribeWithGroqWhisper(
        body.audioBase64,
        body.audioMimeType || "audio/mp4",
        groqKey,
      );
      if (transcript) parts.push(transcript);
    }

    if (body.imageBase64) {
      const vision = await describeImageWithVision(
        body.imageBase64,
        body.imageMimeType || "image/jpeg",
        body.text || "",
        groqKey,
        openRouterKey,
        cfAccountId,
        cfToken,
      );
      parts.push(`Detectado en imagen: ${vision.description}`);
    }

    const combinedText = parts.join("\n").trim();
    if (!combinedText) {
      return new Response(
        JSON.stringify({ error: "Envía texto, imagen o audio." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const agentTurn = await runAgentTurn(
      combinedText,
      body,
      groqKey,
      openRouterKey,
    );

    const payload: DespensaResponse = {
      ...agentTurn,
      transcript,
    };

    return new Response(JSON.stringify(payload), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error inesperado";
    console.error("despensa-ia error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
