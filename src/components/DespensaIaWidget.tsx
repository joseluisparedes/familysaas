import {
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Link2,
  Loader2,
  Mic,
  Music,
  PanelRightClose,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";
import {
  analyzeDespensaInput,
  type DespensaIaResult,
  spanishStem,
} from "@/lib/despensaIa";
import { isSupabaseConfigured } from "@/lib/supabase";
import { callRpc } from "@/lib/supabaseSync";
import type { Producto } from "@/types/hogar";

interface AppliedChange {
  productoId: string;
  nombre: string;
  wasInCycle: boolean;
  prevCantidad?: string;
  prevNota?: string;
}

interface PendingCreateItem {
  key: string;
  nombre: string;
  cantidad?: string;
  categoriaId: string;
  done?: boolean;
}

interface PendingDoubtItem {
  key: string;
  termino: string;
  cantidad?: string;
  opciones: Array<{ productoId?: string | null; nombre: string }>;
  resolvedLabel?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "ai";
  text?: string;
  imageUrl?: string;
  audioLabel?: string;
  manualCycleId?: string;
  result?: DespensaIaResult;
  autoAdded?: Array<{ nombre: string; cantidad?: string }>;
  pendingDoubts?: PendingDoubtItem[];
  pendingCreates?: PendingCreateItem[];
  error?: string;
}

function findExactOrStrongMatch(
  productos: Producto[],
  productoId?: string | null,
  nombre?: string,
): Producto | undefined {
  if (productoId) {
    const byId = productos.find((p) => p.id === productoId);
    if (byId) return byId;
  }
  if (!nombre) return undefined;
  const q = nombre.trim().toLowerCase();
  return (
    productos.find((p) => p.nombre.toLowerCase() === q) ??
    productos.find(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        q.includes(p.nombre.toLowerCase()),
    )
  );
}

function findFuzzyStemMatch(
  productos: Producto[],
  nombre?: string,
): Producto | undefined {
  if (!nombre) return undefined;
  const qStems = nombre
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((w) => spanishStem(w))
    .filter((w) => w.length >= 3);
  if (qStems.length === 0) return undefined;

  return productos.find((p) => {
    const pStems = p.nombre
      .split(/\s+/)
      .map((w) => spanishStem(w))
      .filter((w) => w.length >= 3);
    return qStems.every((qs) =>
      pStems.some(
        (ps) =>
          ps === qs ||
          ps.includes(qs) ||
          qs.includes(ps) ||
          (qs.length >= 5 && ps.startsWith(qs.slice(0, 5))),
      ),
    );
  });
}

export function DespensaIaWidget() {
  const {
    ciclos,
    categorias,
    productos,
    lugares,
    itemsCiclo,
    createCiclo,
    toggleItemFalta,
    updateItemNote,
    addProducto,
    syncNow,
  } = useHogar();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const listaParam = searchParams.get("lista");

  const openCycles = useMemo(
    () => ciclos.filter((c) => c.estado !== "cerrado"),
    [ciclos],
  );
  const [selectedCycleId, setSelectedCycleId] = useState<string>("");

  useEffect(() => {
    if (listaParam) {
      setSelectedCycleId(listaParam);
    }
  }, [listaParam]);

  const activeCycle = useMemo(() => {
    if (selectedCycleId) {
      const fromSelect = openCycles.find((c) => c.id === selectedCycleId);
      if (fromSelect) return fromSelect;
    }
    if (listaParam) {
      const fromParam = openCycles.find((c) => c.id === listaParam);
      if (fromParam) return fromParam;
    }
    return openCycles[0];
  }, [openCycles, listaParam, selectedCycleId]);

  const cycleItemsMap = useMemo(() => {
    return new Map(
      itemsCiclo
        .filter((it) => it.ciclo_id === activeCycle?.id)
        .map((it) => [it.producto_id, it]),
    );
  }, [itemsCiclo, activeCycle?.id]);

  const [isOpen, setIsOpen] = useState(false);
  const [isDockedEdge, setIsDockedEdge] = useState(false);
  const [inputText, setInputText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showNewListInput, setShowNewListInput] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newListLugarId, setNewListLugarId] = useState("");
  const [activeTab, setActiveTab] = useState<"chat" | "listas">("chat");

  const groupedActiveItems = useMemo(() => {
    if (!activeCycle) return [];
    const prodMap = new Map(productos.map((p) => [p.id, p]));
    const byCat = new Map<
      string,
      Array<{ item: (typeof itemsCiclo)[number]; prod: Producto }>
    >();

    for (const it of cycleItemsMap.values()) {
      const prod = prodMap.get(it.producto_id);
      if (!prod) continue;
      const list = byCat.get(prod.categoria_id) ?? [];
      list.push({ item: it, prod });
      byCat.set(prod.categoria_id, list);
    }

    return [...categorias]
      .sort((a, b) => a.orden - b.orden)
      .map((cat) => ({
        categoria: cat,
        entries: (byCat.get(cat.id) ?? []).sort((a, b) =>
          a.prod.nombre.localeCompare(b.prod.nombre),
        ),
      }))
      .filter((g) => g.entries.length > 0);
  }, [activeCycle, cycleItemsMap, productos, categorias]);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "ai",
      text: "Hola, soy tu asistente de compras. Para agregar o quitar productos, solo escríbelo aquí abajo, manda una foto o graba tu voz.",
    },
  ]);

  // Grabación de voz
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);

  // Toast Deshacer
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<AppliedChange[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  function scrollToBottom() {
    requestAnimationFrame(() => {
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    });
  }

  useEffect(() => {
    return () => {
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  function resizeTextarea() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight, 96);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > 96 ? "auto" : "hidden";
  }

  function showUndoToast(summary: string, changes: AppliedChange[]) {
    setUndoStack(changes);
    setToastMsg(summary);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 5000);
  }

  function handleUndo() {
    if (!activeCycle || undoStack.length === 0) return;
    for (const ch of undoStack) {
      const currentlyInCycle = cycleItemsMap.has(ch.productoId);
      if (ch.wasInCycle && !currentlyInCycle) {
        toggleItemFalta(
          activeCycle.id,
          ch.productoId,
          ch.prevCantidad,
          ch.prevNota,
        );
      } else if (!ch.wasInCycle && currentlyInCycle) {
        toggleItemFalta(activeCycle.id, ch.productoId);
      }
    }
    setUndoStack([]);
    setToastMsg(null);
  }

  function suggestCategoryId(hint?: string): string {
    if (hint && categorias.length > 0) {
      const lowerHint = hint.toLowerCase();
      const found = categorias.find(
        (c) =>
          c.nombre.toLowerCase().includes(lowerHint) ||
          lowerHint.includes(c.nombre.toLowerCase()),
      );
      if (found) return found.id;
    }
    return categorias[0]?.id ?? "";
  }

  function applyIaResult(result: DespensaIaResult): {
    autoAdded: Array<{ nombre: string; cantidad?: string }>;
    pendingDoubts: PendingDoubtItem[];
    pendingCreates: PendingCreateItem[];
  } {
    if (!activeCycle) {
      return { autoAdded: [], pendingDoubts: [], pendingCreates: [] };
    }
    const applied: AppliedChange[] = [];
    const autoAdded: Array<{ nombre: string; cantidad?: string }> = [];
    const pendingDoubts: PendingDoubtItem[] = [];
    const pendingCreates: PendingCreateItem[] = [];

    // 1. Evaluar productos faltantes: exacto -> agregar; semántico -> preguntar; nuevo -> pedir categoría
    result.agregar.forEach((item, idx) => {
      const strong = findExactOrStrongMatch(
        productos,
        item.productoId,
        item.nombre,
      );
      if (strong) {
        const existing = cycleItemsMap.get(strong.id);
        applied.push({
          productoId: strong.id,
          nombre: strong.nombre,
          wasInCycle: Boolean(existing),
          prevCantidad: existing?.cantidad_solicitada,
          prevNota: existing?.nota,
        });
        if (!existing) {
          toggleItemFalta(
            activeCycle.id,
            strong.id,
            item.cantidad,
            "Agregado por IA",
          );
        } else if (item.cantidad) {
          updateItemNote(existing.id, item.cantidad, existing.nota ?? "");
        }
        autoAdded.push({ nombre: strong.nombre, cantidad: item.cantidad });
        return;
      }

      const fuzzy = findFuzzyStemMatch(productos, item.nombre);
      if (fuzzy) {
        pendingDoubts.push({
          key: `fuzzy-${idx}-${item.nombre}`,
          termino: item.nombre,
          cantidad: item.cantidad,
          opciones: [{ productoId: fuzzy.id, nombre: fuzzy.nombre }],
        });
        return;
      }

      if (item.nombre.trim()) {
        pendingCreates.push({
          key: `new-${idx}-${item.nombre}`,
          nombre: item.nombre.trim(),
          cantidad: item.cantidad,
          categoriaId: suggestCategoryId(item.categoriaSugerida),
        });
      }
    });

    // Dudas explícitas devueltas por el agente de IA
    const aiDoubts = [
      ...(result.dudas ?? []),
      ...(result.dudaOpcional ? [result.dudaOpcional] : []),
    ];
    aiDoubts.forEach((d, idx) => {
      if (d.opciones.length > 0) {
        pendingDoubts.push({
          key: `ai-doubt-${idx}-${d.termino}`,
          termino: d.termino,
          opciones: d.opciones,
        });
      }
    });

    // 2. Quitar o marcar como "ya tengo" los que estaban pendientes
    for (const item of [...result.yaTengo, ...result.quitar]) {
      const prod =
        findExactOrStrongMatch(productos, item.productoId, item.nombre) ??
        findFuzzyStemMatch(productos, item.nombre);
      if (!prod) continue;
      const existing = cycleItemsMap.get(prod.id);
      if (existing) {
        applied.push({
          productoId: prod.id,
          nombre: prod.nombre,
          wasInCycle: true,
          prevCantidad: existing.cantidad_solicitada,
          prevNota: existing.nota,
        });
        toggleItemFalta(activeCycle.id, prod.id);
      }
    }

    const parts: string[] = [];
    if (autoAdded.length > 0) {
      parts.push(`${autoAdded.length} agregado(s)`);
    }
    if (result.yaTengo.length > 0) {
      parts.push(`${result.yaTengo.length} ya cubierto(s)`);
    }
    if (parts.length > 0) {
      showUndoToast(parts.join(" · "), applied);
    }

    return { autoAdded, pendingDoubts, pendingCreates };
  }

  async function handleCreateAndAddProduct(
    msgId: string,
    createItem: PendingCreateItem,
  ) {
    if (!activeCycle || !createItem.categoriaId) return;
    let prodId: string | undefined;

    if (isSupabaseConfigured) {
      try {
        const created = await callRpc<{ ok?: boolean; id?: string }>(
          "upsert_producto",
          {
            p_id: null,
            p_hogar_id: activeCycle.hogar_id,
            p_categoria_id: createItem.categoriaId,
            p_nombre: createItem.nombre,
            p_icono: "🛒",
            p_unidad: "unidad",
            p_lugar_id: null,
          },
        );
        if (created?.id) {
          prodId = created.id;
        }
      } catch {
        // fallback local
      }
    }

    if (!prodId) {
      const localProd = addProducto({
        nombre: createItem.nombre,
        categoriaId: createItem.categoriaId,
        icono: "🛒",
        unidad: "unidad",
      });
      prodId = localProd.id;
    }

    toggleItemFalta(
      activeCycle.id,
      prodId,
      createItem.cantidad,
      "Creado desde Despensa IA",
    );
    if (isSupabaseConfigured) {
      await syncNow();
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              pendingCreates: m.pendingCreates?.map((pc) =>
                pc.key === createItem.key ? { ...pc, done: true } : pc,
              ),
            }
          : m,
      ),
    );
  }

  async function submitMultimodal(params: {
    text?: string;
    imageFile?: File | null;
    audioBlob?: Blob | null;
    audioLabel?: string;
  }) {
    const cleanText = params.text?.trim() ?? "";
    if (!cleanText && !params.imageFile && !params.audioBlob) return;
    if (!activeCycle) return;

    const imageUrl = params.imageFile
      ? URL.createObjectURL(params.imageFile)
      : undefined;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: cleanText || undefined,
      imageUrl,
      audioLabel: params.audioLabel,
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsProcessing(true);
    scrollToBottom();

    try {
      const prodMap = new Map(productos.map((p) => [p.id, p]));
      const currentCycleItems = Array.from(cycleItemsMap.values()).map(
        (it) => ({
          nombre: prodMap.get(it.producto_id)?.nombre ?? it.producto_id,
          cantidad: it.cantidad_solicitada,
          estado: it.estado,
        }),
      );
      const history = messages
        .filter((m) => m.id !== "welcome" && !m.error)
        .slice(-8)
        .map((m) => ({
          role: (m.role === "user" ? "user" : "assistant") as
            | "user"
            | "assistant",
          text:
            m.role === "user"
              ? (m.text ?? "[archivo]")
              : (m.result?.reply ?? m.text ?? ""),
        }))
        .filter((h) => h.text.trim().length > 0);

      const result = await analyzeDespensaInput({
        text: cleanText,
        imageFile: params.imageFile,
        audioBlob: params.audioBlob,
        productos,
        currentCycleName: activeCycle.nombre,
        currentCycleProductIds: Array.from(cycleItemsMap.keys()),
        currentCycleItems,
        history,
      });

      const appliedState = applyIaResult(result);

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: "ai",
          result,
          autoAdded: appliedState.autoAdded,
          pendingDoubts: appliedState.pendingDoubts,
          pendingCreates: appliedState.pendingCreates,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "No se pudo procesar el mensaje.";
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "ai",
          error: msg,
        },
      ]);
    } finally {
      setIsProcessing(false);
      scrollToBottom();
    }
  }

  async function toggleVoiceRecording() {
    if (isRecording) {
      stopVoiceRecording(true);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "ai",
          error: "Tu navegador no permite grabar audio directamente.",
        },
      ]);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecSeconds(0);
      recTimerRef.current = window.setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "ai",
          error: "Permiso de micrófono denegado.",
        },
      ]);
    }
  }

  function stopVoiceRecording(send: boolean) {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    const duration = recSeconds;
    setIsRecording(false);

    if (!recorder) return;

    recorder.onstop = () => {
      for (const track of recorder.stream.getTracks()) {
        track.stop();
      }
      if (send && audioChunksRef.current.length > 0) {
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const label = `Nota de voz (0:${String(Math.max(1, duration)).padStart(2, "0")})`;
        void submitMultimodal({ audioBlob: blob, audioLabel: label });
      }
      audioChunksRef.current = [];
    };

    if (recorder.state !== "inactive") {
      recorder.stop();
    }
    mediaRecorderRef.current = null;
  }

  function handleClarifyChoice(
    msgId: string,
    doubtKey: string,
    nombre: string,
    productoId?: string | null,
    cantidad?: string,
  ) {
    if (!activeCycle) return;
    const prod =
      findExactOrStrongMatch(productos, productoId, nombre) ??
      findFuzzyStemMatch(productos, nombre);
    if (prod && !cycleItemsMap.has(prod.id)) {
      toggleItemFalta(activeCycle.id, prod.id, cantidad, "Aclarado en chat IA");
      showUndoToast(`Agregado: ${prod.nombre}`, [
        { productoId: prod.id, nombre: prod.nombre, wasInCycle: false },
      ]);
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              pendingDoubts: m.pendingDoubts?.map((d) =>
                d.key === doubtKey
                  ? { ...d, resolvedLabel: prod?.nombre ?? nombre }
                  : d,
              ),
            }
          : m,
      ),
    );
  }

  function handleRejectDoubtToCreate(msgId: string, doubt: PendingDoubtItem) {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const nextDoubts = m.pendingDoubts?.map((d) =>
          d.key === doubt.key
            ? { ...d, resolvedLabel: `Crear "${doubt.termino}"` }
            : d,
        );
        const newCreate: PendingCreateItem = {
          key: `from-doubt-${doubt.key}`,
          nombre: doubt.termino,
          cantidad: doubt.cantidad,
          categoriaId: suggestCategoryId(),
        };
        return {
          ...m,
          pendingDoubts: nextDoubts,
          pendingCreates: [...(m.pendingCreates ?? []), newCreate],
        };
      }),
    );
  }

  async function handleCopyBuyerLink() {
    if (!activeCycle) return;
    const url = `${window.location.origin}${window.location.pathname}#/compartir/${activeCycle.share_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      window.prompt("Copia este link para el comprador:", url);
    }
  }

  function goToManualAdd(cicloId?: string) {
    const targetId = cicloId ?? activeCycle?.id;
    setIsOpen(false);
    navigate(targetId ? `/que-falta?lista=${targetId}` : "/que-falta");
  }

  function handleCreateListFromChat() {
    const clean = newListName.trim();
    if (!clean) return;
    const created = createCiclo({
      nombre: clean,
      tipo: "general",
      lugarId: newListLugarId || undefined,
    });
    const lugarNombre = lugares.find((l) => l.id === newListLugarId)?.nombre;
    setSelectedCycleId(created.id);
    setNewListName("");
    setNewListLugarId("");
    setShowNewListInput(false);
    setActiveTab("chat");
    setMessages((prev) => [
      ...prev,
      {
        id: `list-created-${Date.now()}`,
        role: "ai",
        manualCycleId: created.id,
        text: `¡Listo! Creé la lista "${created.nombre}"${lugarNombre ? ` (para ${lugarNombre})` : ""}. Para agregar productos, puedes escribirlo aquí abajo, hablar por voz o subir una foto.`,
      },
    ]);
    scrollToBottom();
  }

  return (
    <>
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void submitMultimodal({ imageFile: file, text: inputText });
            setInputText("");
            resizeTextarea();
          }
          e.target.value = "";
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void submitMultimodal({
              audioBlob: file,
              audioLabel: file.name,
              text: inputText,
            });
            setInputText("");
            resizeTextarea();
          }
          e.target.value = "";
        }}
      />

      {/* Toast Deshacer */}
      {toastMsg && (
        <div className="pointer-events-none fixed inset-x-4 top-4 z-[70] flex justify-center">
          <div className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-2xl bg-zinc-900 px-3.5 py-2.5 text-xs text-white shadow-xl">
            <span className="truncate font-medium">{toastMsg}</span>
            {undoStack.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1 font-semibold text-white active:scale-[0.97]"
              >
                Deshacer
              </button>
            )}
          </div>
        </div>
      )}

      {/* Globo flotante de IA (parte inferior derecha, con opción de ocultar en el borde) */}
      {!isDockedEdge && !isOpen && (
        <div className="fixed bottom-20 right-4 z-40 flex items-center gap-2 md:bottom-6 md:right-6">
          <button
            type="button"
            onClick={() => setIsDockedEdge(true)}
            title="Ocultar en el borde"
            aria-label="Ocultar globo de IA en el borde"
            className="grid h-7 w-7 place-items-center rounded-full border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] shadow-sm transition-transform duration-150 active:scale-[0.97]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Abrir asistente Despensa IA"
            className="relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-[#0f766e] via-[#0d9488] to-[#2563eb] text-white shadow-lg shadow-teal-900/25 transition-transform duration-150 active:scale-[0.96]"
          >
            <Sparkles className="h-6 w-6" />
          </button>
        </div>
      )}

      {/* Pestaña oculta en el borde derecho */}
      {isDockedEdge && !isOpen && (
        <button
          type="button"
          onClick={() => setIsDockedEdge(false)}
          aria-label="Mostrar asistente IA"
          className="fixed bottom-24 right-0 z-40 flex items-center gap-1 rounded-l-2xl bg-gradient-to-br from-[#0f766e] to-[#2563eb] py-2.5 pl-2.5 pr-2 text-xs font-bold text-white shadow-md transition-transform duration-150 active:scale-[0.97] md:bottom-8"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <Sparkles className="h-3.5 w-3.5" />
          <span>IA</span>
        </button>
      )}

      {/* Ventana flotante del chat multimodal */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px]"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          <section
            aria-label="Chat Despensa IA"
            className="fixed bottom-3 right-3 left-3 z-50 mx-auto flex h-[76dvh] max-h-[640px] max-w-md origin-bottom-right flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg-canvas)] shadow-2xl md:right-6 md:left-auto md:w-[400px]"
          >
            {/* Cabecera amigable */}
            <header className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-card)] px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#0f766e] to-[#2563eb] text-white">
                  <Sparkles className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold leading-tight text-[var(--text-main)]">
                    Asistente IA
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Compras del hogar
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setIsDockedEdge(true);
                  }}
                  title="Ocultar en el borde"
                  aria-label="Ocultar en el borde"
                  className="grid h-9 w-9 place-items-center rounded-full bg-[var(--bg-surface-alt)] text-[var(--text-muted)] active:scale-[0.97]"
                >
                  <PanelRightClose className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Cerrar asistente"
                  className="inline-flex h-9 items-center gap-1 rounded-full bg-[var(--bg-surface-alt)] px-3 text-xs font-semibold text-[var(--text-main)] active:scale-[0.97]"
                >
                  <X className="h-4 w-4" />
                  <span>Cerrar</span>
                </button>
              </div>
            </header>

            {/* Dos pestañas grandes y claras */}
            <div className="grid grid-cols-2 gap-1.5 border-b border-[var(--border)] bg-[var(--bg-card)] px-3 py-2">
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`min-h-10 rounded-xl px-3 text-xs font-bold transition-colors active:scale-[0.98] ${
                  activeTab === "chat"
                    ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                    : "bg-[var(--bg-surface-alt)] text-[var(--text-main)]"
                }`}
              >
                💬 Hablar o escribir
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("listas")}
                className={`min-h-10 rounded-xl px-3 text-xs font-bold transition-colors active:scale-[0.98] ${
                  activeTab === "listas"
                    ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-xs"
                    : "bg-[var(--bg-surface-alt)] text-[var(--text-main)]"
                }`}
              >
                📋 Listas y productos
              </button>
            </div>

            {activeTab === "listas" ? (
              <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
                {/* 1. Elegir o crear lista */}
                <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3.5">
                  <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    1. ¿Qué lista usamos? ({openCycles.length})
                  </div>

                  <div className="space-y-1.5">
                    {openCycles.map((c) => {
                      const count = itemsCiclo.filter(
                        (it) => it.ciclo_id === c.id,
                      ).length;
                      const isActive = activeCycle?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCycleId(c.id)}
                          className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold active:scale-[0.99] ${
                            isActive
                              ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]"
                              : "border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text-main)]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            {isActive && <Check className="h-4 w-4 shrink-0" />}
                            <span className="truncate">{c.nombre}</span>
                          </span>
                          <span className="shrink-0 text-xs font-medium opacity-75">
                            {count} prod.
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setShowNewListInput((v) => !v)}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-alt)] px-3 text-xs font-bold text-[var(--text-main)] active:scale-[0.98]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Crear lista nueva</span>
                    </button>

                    {activeCycle && (
                      <button
                        type="button"
                        onClick={() => void handleCopyBuyerLink()}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-3 text-xs font-bold text-[var(--primary)] active:scale-[0.98]"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="h-4 w-4" />
                            <span>¡Link copiado!</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="h-4 w-4" />
                            <span>Enviar al comprador</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {showNewListInput && (
                    <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] p-2.5">
                      <input
                        type="text"
                        value={newListName}
                        onChange={(e) => setNewListName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleCreateListFromChat();
                          }
                        }}
                        placeholder="Nombre de la lista (ej. Mercado sábado)…"
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-base outline-none focus:border-[var(--primary)]"
                      />
                      <div className="flex items-center gap-2">
                        <select
                          aria-label="Lugar asociado a la lista"
                          value={newListLugarId}
                          onChange={(e) => setNewListLugarId(e.target.value)}
                          className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 text-sm font-medium text-[var(--text-main)] outline-none focus:border-[var(--primary)]"
                        >
                          <option value="">
                            ¿A qué lugar se asocia? (opcional)
                          </option>
                          {lugares.map((l) => (
                            <option key={l.id} value={l.id}>
                              📍 {l.nombre}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!newListName.trim()}
                          onClick={handleCreateListFromChat}
                          className="min-h-11 shrink-0 rounded-xl bg-[var(--primary)] px-4 text-xs font-bold text-[var(--primary-fg)] active:scale-[0.97] disabled:opacity-40"
                        >
                          Crear
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Productos de la lista activa por categoría */}
                {activeCycle && (
                  <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3.5">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                        2. Productos en {activeCycle.nombre}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("chat")}
                        className="text-xs font-bold text-[var(--primary)]"
                      >
                        + Agregar escribiendo
                      </button>
                    </div>

                    {groupedActiveItems.length === 0 ? (
                      <div className="rounded-xl bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-muted)]">
                        Esta lista está vacía. Toca{" "}
                        <strong>💬 Hablar o escribir</strong> arriba y escribe
                        lo que falta para agregarlo.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {groupedActiveItems.map(({ categoria, entries }) => (
                          <div key={categoria.id} className="space-y-1.5">
                            <div className="text-xs font-bold text-[var(--text-muted)]">
                              {categoria.icono} {categoria.nombre} (
                              {entries.length})
                            </div>
                            <div className="space-y-1.5">
                              {entries.map(({ item, prod }) => (
                                <div
                                  key={item.id}
                                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                                >
                                  <div className="min-w-0 flex-1 truncate font-medium text-[var(--text-main)]">
                                    <span>
                                      {prod.icono} {prod.nombre}
                                    </span>
                                    {item.cantidad_solicitada && (
                                      <span className="ml-1.5 text-xs text-[var(--text-muted)]">
                                        ({item.cantidad_solicitada})
                                      </span>
                                    )}
                                  </div>
                                  {item.estado === "comprado" ? (
                                    <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                      Comprado
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        toggleItemFalta(activeCycle.id, prod.id)
                                      }
                                      className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 active:scale-[0.96]"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span>Quitar</span>
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Mensajes */}
                <div
                  ref={chatScrollRef}
                  className="flex flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3.5"
                >
                  {messages.map((m) =>
                    m.role === "user" ? (
                      <div
                        key={m.id}
                        className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-zinc-900 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-white"
                      >
                        {m.imageUrl && (
                          <img
                            src={m.imageUrl}
                            alt="Imagen adjunta"
                            className="mb-1.5 max-h-36 w-full rounded-xl object-cover"
                          />
                        )}
                        {m.audioLabel && (
                          <div className="mb-1 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs">
                            <Music className="h-3.5 w-3.5" />
                            <span>{m.audioLabel}</span>
                          </div>
                        )}
                        {m.text && <p className="m-0">{m.text}</p>}
                      </div>
                    ) : (
                      <div
                        key={m.id}
                        className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3 text-[13px] shadow-xs"
                      >
                        {m.error ? (
                          <p className="m-0 text-xs font-medium text-[var(--danger)]">
                            {m.error}
                          </p>
                        ) : m.result ? (
                          <div className="space-y-2">
                            {m.result.reply && (
                              <p className="m-0 leading-relaxed text-[var(--text-main)]">
                                {m.result.reply}
                              </p>
                            )}

                            {m.result.transcript && (
                              <p className="m-0 text-xs italic text-[var(--text-muted)]">
                                "{m.result.transcript}"
                              </p>
                            )}

                            {(m.autoAdded?.length ?? 0) > 0 && (
                              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2">
                                <div className="mb-1 text-[10.5px] font-bold uppercase tracking-wide text-emerald-800">
                                  Agregado para comprar
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {m.autoAdded?.map((it) => (
                                    <span
                                      key={`${m.id}-add-${it.nombre}`}
                                      className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-xs font-medium text-emerald-950"
                                    >
                                      ✓ {it.nombre}
                                      {it.cantidad ? ` (${it.cantidad})` : ""}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {m.result.yaTengo.length > 0 && (
                              <div className="rounded-xl border border-zinc-200 bg-zinc-100/80 p-2">
                                <div className="mb-1 text-[10.5px] font-bold uppercase tracking-wide text-zinc-700">
                                  Ya tienes / Cubierto
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {m.result.yaTengo.map((it) => (
                                    <span
                                      key={`${m.id}-have-${it.productoId ?? it.nombre}`}
                                      className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-xs font-medium text-zinc-800"
                                    >
                                      ✓ {it.nombre}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {(m.pendingDoubts?.length ?? 0) > 0 && (
                              <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5">
                                <div className="text-[10.5px] font-bold uppercase tracking-wide text-amber-800">
                                  ¿Quisiste decir…?
                                </div>
                                {m.pendingDoubts?.map((doubt) => (
                                  <div
                                    key={doubt.key}
                                    className="rounded-lg bg-white/80 p-2 text-xs"
                                  >
                                    <div className="mb-1.5 font-medium text-amber-950">
                                      Para <strong>"{doubt.termino}"</strong>:
                                    </div>
                                    {doubt.resolvedLabel ? (
                                      <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                                        ✓ {doubt.resolvedLabel}
                                      </span>
                                    ) : (
                                      <div className="flex flex-wrap gap-1.5">
                                        {doubt.opciones.map((opt) => (
                                          <button
                                            key={`${doubt.key}-${opt.productoId ?? opt.nombre}`}
                                            type="button"
                                            onClick={() =>
                                              handleClarifyChoice(
                                                m.id,
                                                doubt.key,
                                                opt.nombre,
                                                opt.productoId,
                                                doubt.cantidad,
                                              )
                                            }
                                            className="rounded-full border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950 active:scale-[0.97]"
                                          >
                                            Sí, {opt.nombre}
                                          </button>
                                        ))}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRejectDoubtToCreate(
                                              m.id,
                                              doubt,
                                            )
                                          }
                                          className="rounded-full border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 active:scale-[0.97]"
                                        >
                                          No, crear nuevo
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {(m.pendingCreates?.length ?? 0) > 0 && (
                              <div className="space-y-1.5 rounded-xl border border-sky-200 bg-sky-50/80 p-2.5">
                                <div className="text-[10.5px] font-bold uppercase tracking-wide text-sky-900">
                                  Productos nuevos (elige categoría)
                                </div>
                                {m.pendingCreates?.map((pc) => (
                                  <div
                                    key={pc.key}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2 text-xs"
                                  >
                                    <span className="font-semibold text-[var(--text-main)]">
                                      {pc.nombre}
                                      {pc.cantidad ? ` (${pc.cantidad})` : ""}
                                    </span>
                                    {pc.done ? (
                                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                                        ✓ Creado y agregado
                                      </span>
                                    ) : (
                                      <div className="flex items-center gap-1.5">
                                        <select
                                          aria-label={`Categoría para ${pc.nombre}`}
                                          value={pc.categoriaId}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setMessages((prev) =>
                                              prev.map((msg) =>
                                                msg.id === m.id
                                                  ? {
                                                      ...msg,
                                                      pendingCreates:
                                                        msg.pendingCreates?.map(
                                                          (item) =>
                                                            item.key === pc.key
                                                              ? {
                                                                  ...item,
                                                                  categoriaId:
                                                                    val,
                                                                }
                                                              : item,
                                                        ),
                                                    }
                                                  : msg,
                                              ),
                                            );
                                          }}
                                          className="max-w-[130px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface-alt)] px-2 py-1 text-[11px] font-medium outline-none"
                                        >
                                          {categorias.map((c) => (
                                            <option key={c.id} value={c.id}>
                                              {c.icono} {c.nombre}
                                            </option>
                                          ))}
                                        </select>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleCreateAndAddProduct(
                                              m.id,
                                              pc,
                                            )
                                          }
                                          className="rounded-lg bg-[var(--primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--primary-fg)] active:scale-[0.97]"
                                        >
                                          Crear
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : m.id === "welcome" ? (
                          <div className="space-y-3">
                            {activeCycle && (
                              <div className="flex items-start justify-between gap-2 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] px-3 py-2 text-xs">
                                <div className="min-w-0 flex-1">
                                  <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--primary)]/80">
                                    Lista activa ({cycleItemsMap.size} prod.)
                                  </div>
                                  <div className="break-words text-sm font-extrabold leading-snug text-[var(--primary)]">
                                    ✓ {activeCycle.nombre}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab("listas")}
                                  className="mt-0.5 shrink-0 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[var(--primary)] shadow-2xs active:scale-[0.97]"
                                >
                                  Cambiar
                                </button>
                              </div>
                            )}

                            <p className="m-0 text-sm leading-relaxed text-[var(--text-main)]">
                              {m.text}
                            </p>

                            <div className="flex flex-wrap items-center gap-2">
                              {activeCycle && (
                                <button
                                  type="button"
                                  onClick={() => void handleCopyBuyerLink()}
                                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-3 py-2 text-xs font-bold text-[var(--primary)] active:scale-[0.97]"
                                >
                                  {copiedLink ? (
                                    <>
                                      <Check className="h-4 w-4" />
                                      <span>¡Link copiado!</span>
                                    </>
                                  ) : (
                                    <>
                                      <Link2 className="h-4 w-4" />
                                      <span>Enviar al comprador</span>
                                    </>
                                  )}
                                </button>
                              )}

                              {activeCycle && (
                                <button
                                  type="button"
                                  onClick={() => goToManualAdd(activeCycle.id)}
                                  className="inline-flex min-h-10 items-center text-xs font-semibold text-[var(--primary)] underline underline-offset-2"
                                >
                                  Agregar manual →
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <p className="m-0 text-sm leading-relaxed text-[var(--text-main)]">
                              {m.text}
                            </p>
                            {m.manualCycleId && (
                              <button
                                type="button"
                                onClick={() => goToManualAdd(m.manualCycleId)}
                                className="inline-block text-xs font-semibold text-[var(--primary)] underline underline-offset-2"
                              >
                                O ir a agregar productos manualmente →
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ),
                  )}

                  {isProcessing && (
                    <div className="inline-flex items-center gap-2 self-start rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-xs text-[var(--text-muted)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--primary)]" />
                      <span>Analizando y actualizando lista…</span>
                    </div>
                  )}
                </div>

                {/* Banner grabando voz */}
                {isRecording && (
                  <div className="mx-3 mb-2 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
                      <span>
                        Grabando voz… 0:{String(recSeconds).padStart(2, "0")}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => stopVoiceRecording(true)}
                      className="font-bold text-red-700"
                    >
                      Enviar voz
                    </button>
                  </div>
                )}

                {/* Compositor unificado de 2 filas */}
                <div className="border-t border-[var(--border)] bg-[var(--bg-card)] p-2.5">
                  <div className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3.5 py-2.5 focus-within:border-[var(--primary)] focus-within:bg-[var(--bg-card)]">
                    <textarea
                      ref={textareaRef}
                      rows={1}
                      value={inputText}
                      onChange={(e) => {
                        setInputText(e.target.value);
                        resizeTextarea();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          const val = inputText;
                          setInputText("");
                          resizeTextarea();
                          void submitMultimodal({ text: val });
                        }
                      }}
                      placeholder="Escribe qué falta o qué ya tienes…"
                      enterKeyHint="send"
                      className="max-h-24 w-full resize-none overflow-y-hidden border-none bg-transparent p-0 text-base leading-snug text-[var(--text-main)] outline-none placeholder:text-[var(--text-light)]"
                    />

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => imageInputRef.current?.click()}
                          disabled={isProcessing}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-muted)] active:scale-[0.97] disabled:opacity-50"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>Foto</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => audioInputRef.current?.click()}
                          disabled={isProcessing}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-muted)] active:scale-[0.97] disabled:opacity-50"
                        >
                          <Music className="h-3.5 w-3.5" />
                          <span>Audio</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void toggleVoiceRecording()}
                          disabled={isProcessing}
                          className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium active:scale-[0.97] disabled:opacity-50 ${
                            isRecording
                              ? "border-red-600 bg-red-600 text-white"
                              : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)]"
                          }`}
                        >
                          {isRecording ? (
                            <Square className="h-3 w-3 fill-current" />
                          ) : (
                            <Mic className="h-3.5 w-3.5" />
                          )}
                          <span>{isRecording ? "Parar" : "Voz"}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isProcessing || !inputText.trim()}
                        onClick={() => {
                          const val = inputText;
                          setInputText("");
                          resizeTextarea();
                          void submitMultimodal({ text: val });
                        }}
                        aria-label="Enviar mensaje"
                        className="grid h-8 w-8 place-items-center rounded-full bg-[var(--primary)] text-[var(--primary-fg)] transition-transform duration-150 active:scale-[0.97] disabled:opacity-40"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}
