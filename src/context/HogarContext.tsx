import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { findDuplicateByName } from "@/lib/duplicateCheck";
import {
  clearOfflineMutation,
  enqueueOfflineMutation,
  listOfflineMutations,
} from "@/lib/offlineQueue";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  broadcastLiveSync,
  callRpc,
  type HouseholdBundle,
  type PlatformBundle,
  rpcAppLogin,
  rpcFetchHouseholdBundle,
  rpcFetchPlatformBundle,
  subscribeLiveSync,
} from "@/lib/supabaseSync";
import type {
  AuditoriaEvento,
  Categoria,
  Ciclo,
  EstadoHogar,
  EstadoItem,
  Hogar,
  ItemCiclo,
  LugarCompra,
  PagoManual,
  PerfilPlataforma,
  PlanSaaS,
  Producto,
  RolHogar,
  SuscripcionHogar,
  UsuarioHogar,
} from "@/types/hogar";

interface SessionState {
  mode: "guest" | "household" | "platform";
  usuario?: UsuarioHogar;
  platformPerfil?: PerfilPlataforma;
  platformNombre?: string;
}

interface HogarContextValue {
  session: SessionState;
  online: boolean;
  setOnline: (value: boolean) => void;
  pendingSyncCount: number;
  syncNow: () => Promise<void>;

  // Auth
  loginByUser: (
    usuario: string,
    clave: string,
  ) => Promise<{
    ok: boolean;
    error?: string;
    isPlatform?: boolean;
    choices?: Array<{ hogar: Hogar; usuario: UsuarioHogar }>;
  }>;
  selectHouseholdAccount: (usuarioHogarId: string) => void;
  availableAccountsForSession: Array<{ hogar: Hogar; usuario: UsuarioHogar }>;
  loginHousehold: (
    codigoHogar: string,
    usuario: string,
    clave: string,
  ) => { ok: boolean; error?: string };
  loginQuickRole: (rol: RolHogar) => void;
  loginPlatform: (perfil: PerfilPlataforma) => void;
  logout: () => void;

  // Datos del hogar activo
  hogarActivo: Hogar;
  comprasHabilitado: boolean;
  usuarios: UsuarioHogar[];
  categorias: Categoria[];
  productos: Producto[];
  lugares: LugarCompra[];
  tiposLista: string[];
  ciclos: Ciclo[];
  itemsCiclo: ItemCiclo[];
  notificaciones: string[];
  clearNotificaciones: () => void;

  // Acciones Módulo 0
  addUsuario: (input: { nombre: string; usuario: string; rol: RolHogar }) => {
    ok: boolean;
    error?: string;
  };
  toggleUsuarioActivo: (id: string) => { ok: boolean; error?: string };
  updateUsuarioRol: (
    id: string,
    rol: RolHogar,
  ) => { ok: boolean; error?: string };

  // Acciones Módulo 1
  toggleItemFalta: (
    cicloId: string,
    productoId: string,
    cantidad?: string,
    nota?: string,
  ) => void;
  updateItemNote: (itemId: string, cantidad: string, nota: string) => void;
  addProducto: (input: {
    nombre: string;
    categoriaId: string;
    icono: string;
    unidad: string;
    lugarId?: string;
  }) => Producto;
  updateProducto: (
    id: string,
    input: {
      nombre: string;
      categoriaId: string;
      icono: string;
      unidad: string;
      lugarId?: string;
    },
  ) => { ok: boolean; error?: string };
  removeProducto: (id: string) => void;
  addCategoria: (input: { nombre: string; icono: string }) => {
    ok: boolean;
    error?: string;
  };
  updateCategoria: (
    id: string,
    input: { nombre: string; icono: string },
  ) => { ok: boolean; error?: string };
  removeCategoria: (id: string) => { ok: boolean; error?: string };
  reorderCategoria: (id: string, dir: -1 | 1) => void;
  addLugar: (nombre: string) => void;
  updateLugar: (id: string, nombre: string) => void;
  updateLugarModoRuta: (
    lugarId: string,
    modo: "categorias" | "productos",
  ) => void;
  updateLugarOrdenCategorias: (
    lugarId: string,
    ordenCategorias: string[],
  ) => void;
  updateLugarOrdenProductos: (
    lugarId: string,
    ordenProductos: string[],
  ) => void;
  removeLugar: (id: string) => void;
  addTipoLista: (nombre: string) => void;
  updateTipoLista: (oldName: string, newName: string) => void;
  removeTipoLista: (nombre: string) => void;
  createCiclo: (input: {
    nombre: string;
    tipo: string;
    lugarId?: string;
    fechaEstimada?: string;
    notas?: string;
    copyFromCicloId?: string;
  }) => Ciclo;
  startCompraEnLugar: (cicloId: string, lugarId: string) => void;
  activeLugarByCiclo: Record<string, string>;
  markItemComprador: (input: {
    itemId: string;
    estado: EstadoItem;
    lugarId?: string;
    precioCentimos?: number;
    cantidadComprada?: string;
  }) => Promise<void>;
  closeCiclo: (
    cicloId: string,
    transferMode: "none" | "new" | "existing",
    targetCicloId?: string,
  ) => void;
  deleteCiclo: (cicloId: string) => void;
  getLastPriceForProduct: (
    productoId: string,
  ) => { precioCentimos: number; lugarNombre: string } | null;
  getSharedListByToken: (token: string) => {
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
  } | null;
  markItemByShareToken: (input: {
    token: string;
    itemId: string;
    estado: EstadoItem;
    precioCentimos?: number;
  }) => void;
  addItemByComprador: (input: {
    cicloId: string;
    productoId: string;
    estado?: EstadoItem;
    nota?: string;
  }) => void;
  addItemByShareToken: (input: {
    token: string;
    productoId: string;
    estado?: EstadoItem;
    nota?: string;
  }) => void;

  // Módulo P (Super Admin / Soporte)
  hogares: Hogar[];
  allUsuarios: UsuarioHogar[];
  planes: PlanSaaS[];
  suscripciones: SuscripcionHogar[];
  pagos: PagoManual[];
  auditoria: AuditoriaEvento[];
  hogarModulos: Record<string, boolean>;
  createHogarPlatform: (input: {
    nombre: string;
    codigo: string;
    propietarioNombre: string;
    propietarioCorreo: string;
    planId: string;
  }) => void;
  updateHogarPlatform: (
    hogarId: string,
    input: { nombre: string; codigo: string; planId?: string },
  ) => void;
  deleteHogarPlatform: (hogarId: string) => void;
  addUsuarioPlatform: (input: {
    hogarId: string;
    nombre: string;
    correo: string;
    rol: RolHogar;
  }) => { ok: boolean; error?: string };
  updateUsuarioPlatform: (
    id: string,
    input: { nombre: string; correo: string; rol: RolHogar; activo: boolean },
  ) => { ok: boolean; error?: string };
  deleteUsuarioPlatform: (id: string) => void;
  setHogarEstado: (hogarId: string, estado: EstadoHogar) => void;
  toggleHogarCompras: (hogarId: string) => void;
  registerPagoManual: (input: {
    suscripcionId: string;
    montoCentimos: number;
    medio: string;
    nota?: string;
  }) => void;
  runOverdueCheck: () => number;
}

const HogarContext = createContext<HogarContextValue | null>(null);

const INITIAL_HOGARES: Hogar[] = [
  {
    id: "h-perez",
    codigo: "casa-perez",
    nombre: "Familia Pérez",
    moneda: "PEN",
    estado: "activo",
    ultima_actividad: new Date().toISOString(),
    created_at: "2026-10-01T10:00:00Z",
  },
  {
    id: "h-garcia",
    codigo: "casa-garcia",
    nombre: "Familia García",
    moneda: "PEN",
    estado: "prueba",
    ultima_actividad: "2026-10-15T10:00:00Z",
    created_at: "2026-10-15T10:00:00Z",
  },
];

const INITIAL_PLANES: PlanSaaS[] = [
  {
    id: "plan-familiar",
    nombre: "Familiar",
    precio_centimos: 2900,
    periodicidad: "mensual",
    max_usuarios: 6,
    max_ciclos_activos: 3,
    modulos: ["compras"],
  },
  {
    id: "plan-plus",
    nombre: "Plus Anual",
    precio_centimos: 29000,
    periodicidad: "anual",
    max_usuarios: 12,
    max_ciclos_activos: 10,
    modulos: ["compras"],
  },
];

const INITIAL_SUSCRIPCIONES: SuscripcionHogar[] = [
  {
    id: "sub-1",
    hogar_id: "h-perez",
    plan_id: "plan-familiar",
    inicio: "2026-11-01",
    vencimiento: "2026-12-01",
    estado_pago: "al_dia",
    dias_gracia: 7,
  },
  {
    id: "sub-2",
    hogar_id: "h-garcia",
    plan_id: "plan-plus",
    inicio: "2026-10-01",
    vencimiento: "2026-11-01",
    estado_pago: "vencido",
    dias_gracia: 7,
  },
];

const INITIAL_USUARIOS: UsuarioHogar[] = [
  {
    id: "u-prop",
    hogar_id: "h-perez",
    nombre: "José Luis (Propietario)",
    usuario: "joseluis@familiaperez.pe",
    rol: "propietario",
    activo: true,
  },
  {
    id: "u-comp",
    hogar_id: "h-perez",
    nombre: "Ana (Compradora)",
    usuario: "ana@familiaperez.pe",
    rol: "comprador",
    activo: true,
  },
  {
    id: "u-sol",
    hogar_id: "h-perez",
    nombre: "María (Ayudante)",
    usuario: "maria@familiaperez.pe",
    rol: "solicitante",
    activo: true,
  },
  {
    id: "u-garcia",
    hogar_id: "h-garcia",
    nombre: "Carlos García",
    usuario: "carlos@familiagarcia.pe",
    rol: "propietario",
    activo: true,
  },
];

const INITIAL_CATEGORIAS: Categoria[] = [
  {
    id: "cat-1",
    hogar_id: "h-perez",
    nombre: "Lácteos",
    orden: 1,
    icono: "🥛",
  },
  {
    id: "cat-2",
    hogar_id: "h-perez",
    nombre: "Verduras y tubérculos",
    orden: 2,
    icono: "🥔",
  },
  { id: "cat-3", hogar_id: "h-perez", nombre: "Frutas", orden: 3, icono: "🍌" },
  {
    id: "cat-4",
    hogar_id: "h-perez",
    nombre: "Carnes y huevos",
    orden: 4,
    icono: "🍗",
  },
  {
    id: "cat-5",
    hogar_id: "h-perez",
    nombre: "Abarrotes",
    orden: 5,
    icono: "🍚",
  },
  {
    id: "cat-6",
    hogar_id: "h-perez",
    nombre: "Limpieza",
    orden: 6,
    icono: "🧽",
  },
];

const INITIAL_PRODUCTOS: Producto[] = [
  {
    id: "p-1",
    hogar_id: "h-perez",
    categoria_id: "cat-1",
    nombre: "Leche evaporada",
    icono: "🥛",
    unidad_defecto: "lata",
    uso_count: 14,
    activo: true,
  },
  {
    id: "p-2",
    hogar_id: "h-perez",
    categoria_id: "cat-1",
    nombre: "Yogur natural",
    icono: "🥣",
    unidad_defecto: "litro",
    uso_count: 12,
    activo: true,
  },
  {
    id: "p-3",
    hogar_id: "h-perez",
    categoria_id: "cat-1",
    nombre: "Queso fresco",
    icono: "🧀",
    unidad_defecto: "kg",
    uso_count: 9,
    activo: true,
  },
  {
    id: "p-4",
    hogar_id: "h-perez",
    categoria_id: "cat-2",
    nombre: "Papa amarilla",
    icono: "🥔",
    unidad_defecto: "kg",
    uso_count: 15,
    activo: true,
  },
  {
    id: "p-5",
    hogar_id: "h-perez",
    categoria_id: "cat-2",
    nombre: "Cebolla roja",
    icono: "🧅",
    unidad_defecto: "kg",
    uso_count: 13,
    activo: true,
  },
  {
    id: "p-6",
    hogar_id: "h-perez",
    categoria_id: "cat-2",
    nombre: "Limón",
    icono: "🍋",
    unidad_defecto: "kg",
    uso_count: 16,
    activo: true,
  },
  {
    id: "p-7",
    hogar_id: "h-perez",
    categoria_id: "cat-3",
    nombre: "Plátano de seda",
    icono: "🍌",
    unidad_defecto: "mano",
    uso_count: 11,
    activo: true,
  },
  {
    id: "p-8",
    hogar_id: "h-perez",
    categoria_id: "cat-3",
    nombre: "Palta fuerte",
    icono: "🥑",
    unidad_defecto: "kg",
    uso_count: 10,
    activo: true,
  },
  {
    id: "p-9",
    hogar_id: "h-perez",
    categoria_id: "cat-4",
    nombre: "Pechuga de pollo",
    icono: "🍗",
    unidad_defecto: "kg",
    uso_count: 12,
    activo: true,
  },
  {
    id: "p-10",
    hogar_id: "h-perez",
    categoria_id: "cat-4",
    nombre: "Huevos pardos",
    icono: "🥚",
    unidad_defecto: "jaba",
    uso_count: 14,
    activo: true,
  },
  {
    id: "p-11",
    hogar_id: "h-perez",
    categoria_id: "cat-5",
    nombre: "Arroz extra",
    icono: "🍚",
    unidad_defecto: "kg",
    uso_count: 15,
    activo: true,
  },
  {
    id: "p-12",
    hogar_id: "h-perez",
    categoria_id: "cat-6",
    nombre: "Papel higiénico",
    icono: "🧻",
    unidad_defecto: "paquete",
    uso_count: 13,
    activo: true,
  },
];

const INITIAL_LUGARES: LugarCompra[] = [
  { id: "lug-1", hogar_id: "h-perez", nombre: "Macro", orden: 1, activo: true },
  {
    id: "lug-2",
    hogar_id: "h-perez",
    nombre: "Mercado",
    orden: 2,
    activo: true,
  },
  {
    id: "lug-3",
    hogar_id: "h-perez",
    nombre: "Plaza Vea",
    orden: 3,
    activo: true,
  },
  {
    id: "lug-4",
    hogar_id: "h-perez",
    nombre: "Bodega",
    orden: 4,
    activo: true,
  },
];

const INITIAL_CICLOS: Ciclo[] = [
  {
    id: "cic-1",
    hogar_id: "h-perez",
    nombre: "Mercado semanal",
    tipo: "mercado",
    estado: "abierto",
    share_token: "mercado-semanal-perez",
    fecha_estimada: "2026-11-28",
    notas: "Priorizar verduras frescas",
    created_at: "2026-11-25T09:00:00Z",
  },
  {
    id: "cic-0",
    hogar_id: "h-perez",
    nombre: "Mercado semana pasada",
    tipo: "mercado",
    estado: "cerrado",
    share_token: "mercado-pasado-perez",
    fecha_cierre: "2026-11-18T18:00:00Z",
    created_at: "2026-11-14T09:00:00Z",
  },
];

const INITIAL_ITEMS: ItemCiclo[] = [
  {
    id: "it-1",
    hogar_id: "h-perez",
    ciclo_id: "cic-1",
    producto_id: "p-1",
    solicitado_por: "u-sol",
    cantidad_solicitada: "6 latas",
    nota: "Etiqueta azul",
    estado: "pendiente_de_comprar",
    fecha_estado: "2026-11-25T10:00:00Z",
  },
  {
    id: "it-2",
    hogar_id: "h-perez",
    ciclo_id: "cic-1",
    producto_id: "p-4",
    solicitado_por: "u-sol",
    cantidad_solicitada: "2 kg",
    estado: "pendiente_de_comprar",
    fecha_estado: "2026-11-25T10:05:00Z",
  },
  {
    id: "it-old-1",
    hogar_id: "h-perez",
    ciclo_id: "cic-0",
    producto_id: "p-1",
    solicitado_por: "u-sol",
    estado: "comprado",
    cantidad_comprada: "6 latas",
    precio_centimos: 2450,
    lugar_id: "lug-1",
    comprado_por: "u-comp",
    fecha_estado: "2026-11-18T16:00:00Z",
  },
];

const STORAGE_KEY = "hogar_saas_state_v1";
const SYNC_CHANNEL_NAME = "hogar_saas_sync";

const INITIAL_TIPOS_LISTA: string[] = [
  "Mercado / Despensa",
  "Máquina expendedora",
  "Reposición / Otro",
];

interface PersistedHogarState {
  hogares: Hogar[];
  suscripciones: SuscripcionHogar[];
  hogarModulos: Record<string, boolean>;
  usuarios: UsuarioHogar[];
  categorias: Categoria[];
  productos: Producto[];
  lugares: LugarCompra[];
  tiposLista: string[];
  ciclos: Ciclo[];
  itemsCiclo: ItemCiclo[];
}

function loadPersistedState(): Partial<PersistedHogarState> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedHogarState>;
  } catch {
    return {};
  }
}

function loadPersistedSession(): SessionState {
  if (typeof window === "undefined") return { mode: "guest" };
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY}_session`);
    if (!raw) return { mode: "guest" };
    const parsed = JSON.parse(raw) as SessionState;
    // Si Supabase está activo, invalidar sesiones antiguas con IDs maqueta (ej. "u-prop")
    if (
      isSupabaseConfigured &&
      parsed.mode === "household" &&
      parsed.usuario?.id &&
      !parsed.usuario.id.includes("-")
    ) {
      return { mode: "guest" };
    }
    if (
      isSupabaseConfigured &&
      parsed.mode === "household" &&
      parsed.usuario?.id &&
      parsed.usuario.id.length < 20
    ) {
      return { mode: "guest" };
    }
    return parsed;
  } catch {
    return { mode: "guest" };
  }
}

export function HogarProvider({ children }: { children: ReactNode }) {
  const initialPersisted = useRef(loadPersistedState());
  const isExternalSyncRef = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const syncVersionRef = useRef(0);

  const [session, setSession] = useState<SessionState>(loadPersistedSession);
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const [hogares, setHogares] = useState<Hogar[]>(
    () => initialPersisted.current.hogares ?? INITIAL_HOGARES,
  );
  const [planes, setPlanes] = useState<PlanSaaS[]>(INITIAL_PLANES);
  const [suscripciones, setSuscripciones] = useState<SuscripcionHogar[]>(
    () => initialPersisted.current.suscripciones ?? INITIAL_SUSCRIPCIONES,
  );
  const [pagos, setPagos] = useState<PagoManual[]>([
    {
      id: "pag-1",
      suscripcion_id: "sub-1",
      fecha: "2026-11-01",
      monto_centimos: 2900,
      medio: "Yape",
      nota: "Mes noviembre",
    },
  ]);
  const [auditoria, setAuditoria] = useState<AuditoriaEvento[]>([
    {
      id: "aud-1",
      admin_nombre: "Super Admin",
      accion: "CREAR_HOGAR",
      hogar_nombre: "Familia Pérez",
      detalle: "Alta manual plan Familiar",
      created_at: "2026-10-01T10:00:00Z",
    },
  ]);
  const [hogarModulos, setHogarModulos] = useState<Record<string, boolean>>(
    () =>
      initialPersisted.current.hogarModulos ?? {
        "h-perez": true,
        "h-garcia": true,
      },
  );

  const [usuarios, setUsuarios] = useState<UsuarioHogar[]>(() => {
    const saved = initialPersisted.current.usuarios;
    if (
      saved &&
      saved.length > 0 &&
      saved.every((u) => u.usuario.includes("@"))
    ) {
      return saved;
    }
    return INITIAL_USUARIOS;
  });
  const [categorias, setCategorias] = useState<Categoria[]>(
    () => initialPersisted.current.categorias ?? INITIAL_CATEGORIAS,
  );
  const [productos, setProductos] = useState<Producto[]>(
    () => initialPersisted.current.productos ?? INITIAL_PRODUCTOS,
  );
  const [lugares, setLugares] = useState<LugarCompra[]>(
    () => initialPersisted.current.lugares ?? INITIAL_LUGARES,
  );
  const [tiposLista, setTiposLista] = useState<string[]>(
    () => initialPersisted.current.tiposLista ?? INITIAL_TIPOS_LISTA,
  );
  const [ciclos, setCiclos] = useState<Ciclo[]>(
    () => initialPersisted.current.ciclos ?? INITIAL_CICLOS,
  );
  const [itemsCiclo, setItemsCiclo] = useState<ItemCiclo[]>(
    () => initialPersisted.current.itemsCiclo ?? INITIAL_ITEMS,
  );
  const [activeLugarByCiclo, setActiveLugarByCiclo] = useState<
    Record<string, string>
  >({});
  const [notificaciones, setNotificaciones] = useState<string[]>([]);

  useEffect(() => {
    if (session.mode !== "household" || !session.usuario) return;
    const latest = usuarios.find((u) => u.id === session.usuario?.id);
    if (!latest || !latest.activo) {
      setSession({ mode: "guest" });
      return;
    }
    if (
      latest.nombre !== session.usuario.nombre ||
      latest.usuario !== session.usuario.usuario ||
      latest.rol !== session.usuario.rol ||
      latest.hogar_id !== session.usuario.hogar_id
    ) {
      setSession({ mode: "household", usuario: latest });
    }
  }, [usuarios, session.mode, session.usuario]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `${STORAGE_KEY}_session`,
        JSON.stringify(session),
      );
    } catch {
      // ignore quota errors
    }
  }, [session]);

  useEffect(() => {
    if (isExternalSyncRef.current) {
      isExternalSyncRef.current = false;
      return;
    }
    const payload: PersistedHogarState = {
      hogares,
      suscripciones,
      hogarModulos,
      usuarios,
      categorias,
      productos,
      lugares,
      tiposLista,
      ciclos,
      itemsCiclo,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      channelRef.current?.postMessage({ type: "SYNC_STATE", payload });
      if (import.meta.env.DEV) {
        fetch("/__local_sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
          .then((r) => r.json())
          .then((res: { version?: number }) => {
            if (typeof res.version === "number") {
              syncVersionRef.current = res.version;
            }
          })
          .catch(() => {});
      }
    } catch {
      // ignore
    }
  }, [
    hogares,
    suscripciones,
    hogarModulos,
    usuarios,
    categorias,
    productos,
    lugares,
    tiposLista,
    ciclos,
    itemsCiclo,
  ]);

  useEffect(() => {
    const applyExternal = (payload: Partial<PersistedHogarState>) => {
      isExternalSyncRef.current = true;
      if (payload.hogares) setHogares(payload.hogares);
      if (payload.suscripciones) setSuscripciones(payload.suscripciones);
      if (payload.hogarModulos) setHogarModulos(payload.hogarModulos);
      if (payload.usuarios) setUsuarios(payload.usuarios);
      if (payload.categorias) setCategorias(payload.categorias);
      if (payload.productos) setProductos(payload.productos);
      if (payload.lugares) setLugares(payload.lugares);
      if (payload.tiposLista) setTiposLista(payload.tiposLista);
      if (payload.ciclos) setCiclos(payload.ciclos);
      if (payload.itemsCiclo) setItemsCiclo(payload.itemsCiclo);
    };

    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        if (event.data?.type === "SYNC_STATE" && event.data.payload) {
          applyExternal(event.data.payload as Partial<PersistedHogarState>);
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          applyExternal(JSON.parse(e.newValue) as Partial<PersistedHogarState>);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", onStorage);

    let pollTimer: number | undefined;
    if (import.meta.env.DEV) {
      const pullFromDevServer = () => {
        fetch("/__local_sync")
          .then((r) => r.json())
          .then(
            (res: {
              version: number;
              data: Partial<PersistedHogarState> | null;
            }) => {
              if (res.data && res.version > syncVersionRef.current) {
                syncVersionRef.current = res.version;
                applyExternal(res.data);
              }
            },
          )
          .catch(() => {});
      };
      pullFromDevServer();
      pollTimer = window.setInterval(pullFromDevServer, 1500);
    }

    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    listOfflineMutations()
      .then((list) => setPendingSyncCount(list.length))
      .catch(() => {});
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("storage", onStorage);
      channelRef.current?.close();
      if (pollTimer !== undefined) window.clearInterval(pollTimer);
    };
  }, []);

  const syncNow = useCallback(async () => {
    const queued = await listOfflineMutations();
    for (const mut of queued) {
      setItemsCiclo((prev) =>
        prev.map((it) =>
          it.id === mut.itemId
            ? {
                ...it,
                estado: mut.estado,
                lugar_id: mut.lugarId ?? it.lugar_id,
                precio_centimos: mut.precioCentimos ?? it.precio_centimos,
                cantidad_comprada: mut.cantidadComprada ?? it.cantidad_comprada,
                fecha_estado: mut.createdAt,
              }
            : it,
        ),
      );
      await clearOfflineMutation(mut.id);
    }
    setPendingSyncCount(0);
  }, []);

  useEffect(() => {
    if (online && pendingSyncCount > 0) {
      void syncNow();
    }
  }, [online, pendingSyncCount, syncNow]);

  const applyHouseholdBundle = useCallback((bundle: HouseholdBundle) => {
    setHogares((prev) => {
      const others = prev.filter((h) => h.id !== bundle.hogar.id);
      return [bundle.hogar, ...others];
    });
    setHogarModulos((prev) => ({
      ...prev,
      [bundle.hogar.id]: bundle.comprasHabilitado,
    }));
    setUsuarios((prev) => [
      ...prev.filter((u) => u.hogar_id !== bundle.hogar.id),
      ...bundle.usuarios,
    ]);
    setCategorias((prev) => [
      ...prev.filter((c) => c.hogar_id !== bundle.hogar.id),
      ...bundle.categorias,
    ]);
    setProductos((prev) => [
      ...prev.filter((p) => p.hogar_id !== bundle.hogar.id),
      ...bundle.productos,
    ]);
    setLugares((prev) => [
      ...prev.filter((l) => l.hogar_id !== bundle.hogar.id),
      ...bundle.lugares,
    ]);
    if (bundle.tiposLista.length > 0) {
      setTiposLista(bundle.tiposLista);
    }
    setCiclos((prev) => [
      ...prev.filter((c) => c.hogar_id !== bundle.hogar.id),
      ...bundle.ciclos,
    ]);
    setItemsCiclo((prev) => [
      ...prev.filter((it) => it.hogar_id !== bundle.hogar.id),
      ...bundle.itemsCiclo,
    ]);
  }, []);

  const applyPlatformBundle = useCallback((bundle: PlatformBundle) => {
    setHogares(bundle.hogares);
    if (bundle.planes?.length > 0) setPlanes(bundle.planes);
    setUsuarios(bundle.usuarios);
    setSuscripciones(bundle.suscripciones);
    setPagos(bundle.pagos);
    setAuditoria(bundle.auditoria);
    setHogarModulos(bundle.hogarModulos);
  }, []);

  const refreshSupabaseActive = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    if (session.mode === "platform") {
      const bundle = await rpcFetchPlatformBundle();
      if (bundle) applyPlatformBundle(bundle);
    } else if (session.mode === "household" && session.usuario?.hogar_id) {
      const bundle = await rpcFetchHouseholdBundle(session.usuario.hogar_id);
      if (bundle) applyHouseholdBundle(bundle);
    }
  }, [
    session.mode,
    session.usuario?.hogar_id,
    applyHouseholdBundle,
    applyPlatformBundle,
  ]);

  const syncRpc = useCallback(
    (
      fnName: string,
      params: Record<string, unknown>,
      scope: "household" | "platform",
      hogarId?: string,
    ) => {
      if (!isSupabaseConfigured) return;
      void callRpc(fnName, params).then(() => {
        void refreshSupabaseActive();
        broadcastLiveSync(scope, hogarId);
      });
    },
    [refreshSupabaseActive],
  );

  useEffect(() => {
    if (!isSupabaseConfigured || session.mode === "guest") return;
    void refreshSupabaseActive();
    const unsub = subscribeLiveSync((payload) => {
      if (
        session.mode === "platform" ||
        !payload.hogarId ||
        payload.hogarId === session.usuario?.hogar_id
      ) {
        void refreshSupabaseActive();
      }
    });
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshSupabaseActive();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    const pollId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshSupabaseActive();
      }
    }, 4000);
    return () => {
      unsub();
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.clearInterval(pollId);
    };
  }, [session.mode, session.usuario?.hogar_id, refreshSupabaseActive]);

  const currentHogarId = session.usuario?.hogar_id ?? "h-perez";
  const hogarActivo =
    hogares.find((h) => h.id === currentHogarId) ?? hogares[0];
  const comprasHabilitado = hogarModulos[currentHogarId] ?? true;

  const loginByUser = async (usuarioInput: string, clave: string) => {
    if (!clave.trim()) return { ok: false, error: "Ingresa tu contraseña." };
    const cleanUser = usuarioInput.trim().toLowerCase();
    if (!cleanUser)
      return { ok: false, error: "Ingresa tu correo electrónico." };

    if (isSupabaseConfigured) {
      const remoteRes = await rpcAppLogin(cleanUser, clave);
      if (remoteRes) {
        if (!remoteRes.ok) {
          return { ok: false, error: remoteRes.error };
        }
        if (remoteRes.mode === "platform") {
          setSession({
            mode: "platform",
            platformPerfil: remoteRes.platformPerfil,
            platformNombre: remoteRes.platformNombre,
          });
          const bundle = await rpcFetchPlatformBundle();
          if (bundle) applyPlatformBundle(bundle);
          return { ok: true, isPlatform: true };
        }
        // mode === "household"
        const matches = remoteRes.matches;
        setHogares((prev) => {
          const ids = new Set(matches.map((m) => m.hogar.id));
          return [
            ...matches.map((m) => m.hogar),
            ...prev.filter((h) => !ids.has(h.id)),
          ];
        });
        setUsuarios((prev) => {
          const ids = new Set(matches.map((m) => m.usuario.id));
          return [
            ...matches.map((m) => m.usuario),
            ...prev.filter((u) => !ids.has(u.id)),
          ];
        });

        if (matches.length === 1) {
          setSession({ mode: "household", usuario: matches[0].usuario });
          const bundle = await rpcFetchHouseholdBundle(matches[0].hogar.id);
          if (bundle) applyHouseholdBundle(bundle);
          return { ok: true };
        }
        return { ok: true, choices: matches };
      }
    }

    if (cleanUser === "admin@hogar.pe") {
      loginPlatform("super_admin");
      return { ok: true, isPlatform: true };
    }

    const matches = usuarios
      .filter((u) => u.usuario.toLowerCase() === cleanUser && u.activo)
      .map((u) => {
        const hogar = hogares.find((h) => h.id === u.hogar_id);
        return hogar ? { hogar, usuario: u } : null;
      })
      .filter(
        (entry): entry is { hogar: Hogar; usuario: UsuarioHogar } =>
          entry !== null &&
          entry.hogar.estado !== "suspendido" &&
          entry.hogar.estado !== "cancelado",
      );

    if (matches.length === 0) {
      return {
        ok: false,
        error: "Usuario no encontrado, desactivado o sin espacios activos.",
      };
    }

    if (matches.length === 1) {
      setSession({ mode: "household", usuario: matches[0].usuario });
      return { ok: true };
    }

    return { ok: true, choices: matches };
  };

  const selectHouseholdAccount = (usuarioHogarId: string) => {
    const found = usuarios.find((u) => u.id === usuarioHogarId && u.activo);
    if (!found) return;
    setSession({ mode: "household", usuario: found });
    if (isSupabaseConfigured) {
      void rpcFetchHouseholdBundle(found.hogar_id).then((bundle) => {
        if (bundle) applyHouseholdBundle(bundle);
      });
    }
  };

  const availableAccountsForSession = session.usuario
    ? usuarios
        .filter(
          (u) =>
            u.usuario.toLowerCase() ===
              session.usuario?.usuario.toLowerCase() && u.activo,
        )
        .map((u) => {
          const hogar = hogares.find((h) => h.id === u.hogar_id);
          return hogar ? { hogar, usuario: u } : null;
        })
        .filter(
          (entry): entry is { hogar: Hogar; usuario: UsuarioHogar } =>
            entry !== null &&
            entry.hogar.estado !== "suspendido" &&
            entry.hogar.estado !== "cancelado",
        )
    : [];

  const loginHousehold = (
    codigoHogar: string,
    usuarioInput: string,
    clave: string,
  ) => {
    if (!clave.trim()) return { ok: false, error: "Ingresa tu contraseña." };
    const hogar = hogares.find(
      (h) => h.codigo.toLowerCase() === codigoHogar.trim().toLowerCase(),
    );
    if (!hogar) return { ok: false, error: "Código de hogar no encontrado." };
    if (hogar.estado === "suspendido" || hogar.estado === "cancelado") {
      return {
        ok: false,
        error: "Este hogar está suspendido. Contacta al administrador.",
      };
    }
    const found = usuarios.find(
      (u) =>
        u.hogar_id === hogar.id &&
        u.usuario.toLowerCase() === usuarioInput.trim().toLowerCase() &&
        u.activo,
    );
    if (!found) return { ok: false, error: "Usuario inválido o desactivado." };
    setSession({ mode: "household", usuario: found });
    return { ok: true };
  };

  const loginQuickRole = (rol: RolHogar) => {
    const found = usuarios.find(
      (u) => u.hogar_id === "h-perez" && u.rol === rol && u.activo,
    );
    if (found) setSession({ mode: "household", usuario: found });
  };

  const loginPlatform = (perfil: PerfilPlataforma) => {
    setSession({
      mode: "platform",
      platformPerfil: perfil,
      platformNombre:
        perfil === "super_admin"
          ? "Dueño SaaS (2FA Verificado)"
          : "Soporte Lectura",
    });
  };

  const logout = () => setSession({ mode: "guest" });

  const addUsuario = (input: {
    nombre: string;
    usuario: string;
    rol: RolHogar;
  }) => {
    const cleanEmail = input.usuario.trim().toLowerCase();
    if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      return {
        ok: false,
        error: "Ingresa un correo electrónico válido.",
      };
    }
    const exists = usuarios.some(
      (u) =>
        u.hogar_id === currentHogarId && u.usuario.toLowerCase() === cleanEmail,
    );
    if (exists)
      return {
        ok: false,
        error: "Ese correo ya tiene acceso en este hogar.",
      };
    const nuevo: UsuarioHogar = {
      id: `u-${Date.now()}`,
      hogar_id: currentHogarId,
      nombre: input.nombre.trim(),
      usuario: cleanEmail,
      rol: input.rol,
      activo: true,
    };
    setUsuarios((prev) => [...prev, nuevo]);
    syncRpc(
      "upsert_usuario",
      {
        p_id: null,
        p_hogar_id: currentHogarId,
        p_nombre: nuevo.nombre,
        p_correo: nuevo.usuario,
        p_rol: nuevo.rol,
        p_activo: true,
      },
      "household",
      currentHogarId,
    );
    return { ok: true };
  };

  const toggleUsuarioActivo = (id: string) => {
    const target = usuarios.find(
      (u) => u.id === id && u.hogar_id === currentHogarId,
    );
    if (!target) return { ok: false, error: "Usuario no encontrado." };
    if (target.activo && target.rol === "propietario") {
      const activeOwners = usuarios.filter(
        (u) =>
          u.hogar_id === currentHogarId && u.rol === "propietario" && u.activo,
      );
      if (activeOwners.length <= 1) {
        return {
          ok: false,
          error: "Debe quedar al menos un Propietario activo (RF-0.11).",
        };
      }
    }
    setUsuarios((prev) =>
      prev.map((u) => (u.id === id ? { ...u, activo: !u.activo } : u)),
    );
    syncRpc(
      "upsert_usuario",
      {
        p_id: target.id,
        p_hogar_id: currentHogarId,
        p_nombre: target.nombre,
        p_correo: target.usuario,
        p_rol: target.rol,
        p_activo: !target.activo,
      },
      "household",
      currentHogarId,
    );
    return { ok: true };
  };

  const updateUsuarioRol = (id: string, rol: RolHogar) => {
    const target = usuarios.find(
      (u) => u.id === id && u.hogar_id === currentHogarId,
    );
    if (!target) return { ok: false, error: "Usuario no encontrado." };
    if (target.rol === "propietario" && rol !== "propietario") {
      const activeOwners = usuarios.filter(
        (u) =>
          u.hogar_id === currentHogarId && u.rol === "propietario" && u.activo,
      );
      if (activeOwners.length <= 1) {
        return {
          ok: false,
          error: "Debe quedar al menos un Propietario activo (RF-0.11).",
        };
      }
    }
    setUsuarios((prev) => prev.map((u) => (u.id === id ? { ...u, rol } : u)));
    syncRpc(
      "upsert_usuario",
      {
        p_id: target.id,
        p_hogar_id: currentHogarId,
        p_nombre: target.nombre,
        p_correo: target.usuario,
        p_rol: rol,
        p_activo: target.activo,
      },
      "household",
      currentHogarId,
    );
    return { ok: true };
  };

  const toggleItemFalta = (
    cicloId: string,
    productoId: string,
    cantidad?: string,
    nota?: string,
  ) => {
    const existing = itemsCiclo.find(
      (it) => it.ciclo_id === cicloId && it.producto_id === productoId,
    );
    const ciclo = ciclos.find((c) => c.id === cicloId);
    if (existing) {
      if (existing.estado === "comprado") return;
      setItemsCiclo((prev) => prev.filter((it) => it.id !== existing.id));
      syncRpc(
        "toggle_item_falta",
        {
          p_hogar_id: currentHogarId,
          p_ciclo_id: cicloId,
          p_producto_id: productoId,
        },
        "household",
        currentHogarId,
      );
      return;
    }
    const prod = productos.find((p) => p.id === productoId);
    const nuevo: ItemCiclo = {
      id: `it-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      hogar_id: currentHogarId,
      ciclo_id: cicloId,
      producto_id: productoId,
      solicitado_por: session.usuario?.id ?? "u-sol",
      cantidad_solicitada: cantidad,
      nota,
      estado: "pendiente_de_comprar",
      fecha_estado: new Date().toISOString(),
      es_nuevo_en_ruta: ciclo?.estado === "en_compra",
    };
    setItemsCiclo((prev) => [...prev, nuevo]);
    syncRpc(
      "toggle_item_falta",
      {
        p_hogar_id: currentHogarId,
        p_ciclo_id: cicloId,
        p_producto_id: productoId,
        p_solicitado_por: session.usuario?.id ?? null,
        p_cantidad: cantidad ?? null,
        p_nota: nota ?? null,
      },
      "household",
      currentHogarId,
    );
    if (prod) {
      setProductos((prev) =>
        prev.map((p) =>
          p.id === prod.id ? { ...p, uso_count: p.uso_count + 1 } : p,
        ),
      );
      setNotificaciones((prev) => [
        `Pedido agregado: ${prod.nombre}`,
        ...prev.slice(0, 4),
      ]);
    }
  };

  const updateItemNote = (itemId: string, cantidad: string, nota: string) => {
    setItemsCiclo((prev) =>
      prev.map((it) =>
        it.id === itemId && it.estado !== "comprado"
          ? {
              ...it,
              cantidad_solicitada: cantidad || undefined,
              nota: nota || undefined,
            }
          : it,
      ),
    );
    syncRpc(
      "update_item_note",
      { p_item_id: itemId, p_cantidad: cantidad, p_nota: nota },
      "household",
      currentHogarId,
    );
  };

  const addProducto = (input: {
    nombre: string;
    categoriaId: string;
    icono: string;
    unidad: string;
    lugarId?: string;
  }) => {
    const existing = findDuplicateByName(
      input.nombre,
      productos.filter((p) => p.hogar_id === currentHogarId && p.activo),
    );
    if (existing) {
      return existing;
    }
    const nuevo: Producto = {
      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      hogar_id: currentHogarId,
      categoria_id: input.categoriaId,
      lugar_id: input.lugarId || undefined,
      nombre: input.nombre.trim(),
      icono: input.icono || "📦",
      unidad_defecto: input.unidad || "unidad",
      uso_count: 1,
      activo: true,
    };
    setProductos((prev) => [nuevo, ...prev]);
    syncRpc(
      "upsert_producto",
      {
        p_id: null,
        p_hogar_id: currentHogarId,
        p_categoria_id: input.categoriaId,
        p_nombre: nuevo.nombre,
        p_icono: nuevo.icono,
        p_unidad: nuevo.unidad_defecto,
        p_lugar_id: input.lugarId || null,
      },
      "household",
      currentHogarId,
    );
    return nuevo;
  };

  const updateProducto = (
    id: string,
    input: {
      nombre: string;
      categoriaId: string;
      icono: string;
      unidad: string;
      lugarId?: string;
    },
  ) => {
    const clean = input.nombre.trim();
    if (!clean) return { ok: false, error: "Ingresa un nombre válido." };
    const dup = findDuplicateByName(
      clean,
      productos.filter((p) => p.hogar_id === currentHogarId && p.activo),
      id,
    );
    if (dup) {
      return {
        ok: false,
        error: `Ya existe un producto llamado "${dup.nombre}".`,
      };
    }
    setProductos((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              nombre: clean,
              categoria_id: input.categoriaId,
              lugar_id: input.lugarId || undefined,
              icono: input.icono || p.icono,
              unidad_defecto: input.unidad.trim() || "unidad",
            }
          : p,
      ),
    );
    syncRpc(
      "upsert_producto",
      {
        p_id: id,
        p_hogar_id: currentHogarId,
        p_categoria_id: input.categoriaId,
        p_nombre: clean,
        p_icono: input.icono || "📦",
        p_unidad: input.unidad.trim() || "unidad",
        p_lugar_id: input.lugarId || null,
      },
      "household",
      currentHogarId,
    );
    return { ok: true };
  };

  const removeProducto = (id: string) => {
    setProductos((prev) =>
      prev.map((p) => (p.id === id ? { ...p, activo: false } : p)),
    );
    syncRpc(
      "delete_producto",
      { p_id: id, p_hogar_id: currentHogarId },
      "household",
      currentHogarId,
    );
  };

  const addCategoria = (input: { nombre: string; icono: string }) => {
    const clean = input.nombre.trim();
    if (!clean) return { ok: false, error: "Ingresa un nombre válido." };
    const dup = findDuplicateByName(
      clean,
      categorias.filter((c) => c.hogar_id === currentHogarId),
    );
    if (dup) {
      return {
        ok: false,
        error: `Ya existe una categoría llamada "${dup.nombre}".`,
      };
    }
    const maxOrden = categorias.reduce((m, c) => Math.max(m, c.orden), 0);
    const nueva: Categoria = {
      id: `cat-${Date.now()}`,
      hogar_id: currentHogarId,
      nombre: clean,
      icono: input.icono || "📦",
      orden: maxOrden + 1,
    };
    setCategorias((prev) => [...prev, nueva]);
    syncRpc(
      "upsert_categoria",
      {
        p_id: null,
        p_hogar_id: currentHogarId,
        p_nombre: clean,
        p_icono: nueva.icono,
      },
      "household",
      currentHogarId,
    );
    return { ok: true };
  };

  const updateCategoria = (
    id: string,
    input: { nombre: string; icono: string },
  ) => {
    const clean = input.nombre.trim();
    if (!clean) return { ok: false, error: "Ingresa un nombre válido." };
    const dup = findDuplicateByName(
      clean,
      categorias.filter((c) => c.hogar_id === currentHogarId),
      id,
    );
    if (dup) {
      return {
        ok: false,
        error: `Ya existe una categoría llamada "${dup.nombre}".`,
      };
    }
    setCategorias((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, nombre: clean, icono: input.icono || c.icono }
          : c,
      ),
    );
    syncRpc(
      "upsert_categoria",
      {
        p_id: id,
        p_hogar_id: currentHogarId,
        p_nombre: clean,
        p_icono: input.icono,
      },
      "household",
      currentHogarId,
    );
    return { ok: true };
  };

  const removeCategoria = (id: string) => {
    const hasProducts = productos.some(
      (p) => p.hogar_id === currentHogarId && p.activo && p.categoria_id === id,
    );
    if (hasProducts) {
      return {
        ok: false,
        error:
          "No se puede eliminar esta categoría porque tiene productos asignados.",
      };
    }
    setCategorias((prev) => prev.filter((c) => c.id !== id));
    syncRpc(
      "delete_categoria",
      { p_id: id, p_hogar_id: currentHogarId },
      "household",
      currentHogarId,
    );
    return { ok: true };
  };

  const reorderCategoria = (id: string, dir: -1 | 1) => {
    const sorted = [...categorias]
      .filter((c) => c.hogar_id === currentHogarId)
      .sort((a, b) => a.orden - b.orden);
    const idx = sorted.findIndex((c) => c.id === id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
    const a = sorted[idx];
    const b = sorted[swapIdx];
    setCategorias((prev) =>
      prev.map((c) => {
        if (c.id === a.id) return { ...c, orden: b.orden };
        if (c.id === b.id) return { ...c, orden: a.orden };
        return c;
      }),
    );
  };

  const addLugar = (nombre: string) => {
    const nuevo: LugarCompra = {
      id: `lug-${Date.now()}`,
      hogar_id: currentHogarId,
      nombre: nombre.trim(),
      orden: lugares.length + 1,
      activo: true,
    };
    setLugares((prev) => [...prev, nuevo]);
    syncRpc(
      "upsert_lugar",
      { p_id: null, p_hogar_id: currentHogarId, p_nombre: nuevo.nombre },
      "household",
      currentHogarId,
    );
  };

  const updateLugar = (id: string, nombre: string) => {
    const clean = nombre.trim();
    if (!clean) return;
    setLugares((prev) =>
      prev.map((l) => (l.id === id ? { ...l, nombre: clean } : l)),
    );
    syncRpc(
      "upsert_lugar",
      { p_id: id, p_hogar_id: currentHogarId, p_nombre: clean },
      "household",
      currentHogarId,
    );
  };

  const updateLugarModoRuta = (
    lugarId: string,
    modo: "categorias" | "productos",
  ) => {
    setLugares((prev) =>
      prev.map((l) => (l.id === lugarId ? { ...l, modo_ruta: modo } : l)),
    );
    syncRpc(
      "update_lugar_modo_ruta",
      { p_id: lugarId, p_hogar_id: currentHogarId, p_modo_ruta: modo },
      "household",
      currentHogarId,
    );
  };

  const updateLugarOrdenCategorias = (
    lugarId: string,
    ordenCategorias: string[],
  ) => {
    setLugares((prev) =>
      prev.map((l) =>
        l.id === lugarId ? { ...l, orden_categorias: ordenCategorias } : l,
      ),
    );
    syncRpc(
      "update_lugar_orden_categorias",
      {
        p_id: lugarId,
        p_hogar_id: currentHogarId,
        p_orden_categorias: ordenCategorias,
      },
      "household",
      currentHogarId,
    );
  };

  const updateLugarOrdenProductos = (
    lugarId: string,
    ordenProductos: string[],
  ) => {
    setLugares((prev) =>
      prev.map((l) =>
        l.id === lugarId ? { ...l, orden_productos: ordenProductos } : l,
      ),
    );
    syncRpc(
      "update_lugar_orden_productos",
      {
        p_id: lugarId,
        p_hogar_id: currentHogarId,
        p_orden_productos: ordenProductos,
      },
      "household",
      currentHogarId,
    );
  };

  const removeLugar = (id: string) => {
    setLugares((prev) =>
      prev.map((l) => (l.id === id ? { ...l, activo: false } : l)),
    );
    syncRpc(
      "delete_lugar",
      { p_id: id, p_hogar_id: currentHogarId },
      "household",
      currentHogarId,
    );
  };

  const addTipoLista = (nombre: string) => {
    const clean = nombre.trim();
    if (!clean) return;
    setTiposLista((prev) =>
      prev.some((t) => t.toLowerCase() === clean.toLowerCase())
        ? prev
        : [...prev, clean],
    );
    syncRpc(
      "manage_tipo_lista",
      { p_action: "add", p_hogar_id: currentHogarId, p_nombre: clean },
      "household",
      currentHogarId,
    );
  };

  const updateTipoLista = (oldName: string, newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    setTiposLista((prev) => prev.map((t) => (t === oldName ? clean : t)));
    setCiclos((prev) =>
      prev.map((c) => (c.tipo === oldName ? { ...c, tipo: clean } : c)),
    );
    syncRpc(
      "manage_tipo_lista",
      {
        p_action: "update",
        p_hogar_id: currentHogarId,
        p_nombre: oldName,
        p_new_nombre: clean,
      },
      "household",
      currentHogarId,
    );
  };

  const removeTipoLista = (nombre: string) => {
    setTiposLista((prev) => prev.filter((t) => t !== nombre));
    syncRpc(
      "manage_tipo_lista",
      { p_action: "delete", p_hogar_id: currentHogarId, p_nombre: nombre },
      "household",
      currentHogarId,
    );
  };

  const createCiclo = (input: {
    nombre: string;
    tipo: string;
    lugarId?: string;
    fechaEstimada?: string;
    notas?: string;
    copyFromCicloId?: string;
  }) => {
    const slug = input.nombre
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 24);
    const shareToken = `${slug || "lista"}-${Math.random().toString(36).slice(2, 7)}`;
    const nuevo: Ciclo = {
      id: `cic-${Date.now()}`,
      hogar_id: currentHogarId,
      nombre: input.nombre.trim(),
      tipo: input.tipo,
      estado: "abierto",
      share_token: shareToken,
      lugar_id: input.lugarId || undefined,
      fecha_estimada: input.fechaEstimada,
      notas: input.notas,
      created_at: new Date().toISOString(),
    };
    setCiclos((prev) => [nuevo, ...prev]);

    if (input.copyFromCicloId) {
      const sourceItems = itemsCiclo.filter(
        (it) => it.ciclo_id === input.copyFromCicloId,
      );
      const cloned: ItemCiclo[] = sourceItems.map((it, idx) => ({
        id: `it-copy-${Date.now()}-${idx}`,
        hogar_id: currentHogarId,
        ciclo_id: nuevo.id,
        producto_id: it.producto_id,
        solicitado_por: session.usuario?.id ?? it.solicitado_por,
        cantidad_solicitada: it.cantidad_solicitada,
        nota: it.nota,
        estado: "pendiente_de_comprar",
        fecha_estado: new Date().toISOString(),
      }));
      setItemsCiclo((prev) => [...prev, ...cloned]);
    }
    syncRpc(
      "create_ciclo",
      {
        p_hogar_id: currentHogarId,
        p_nombre: nuevo.nombre,
        p_tipo: nuevo.tipo,
        p_share_token: shareToken,
        p_copy_from_ciclo_id: input.copyFromCicloId ?? null,
        p_solicitado_por: session.usuario?.id ?? null,
        p_lugar_id: input.lugarId || null,
      },
      "household",
      currentHogarId,
    );
    return nuevo;
  };

  const startCompraEnLugar = (cicloId: string, lugarId: string) => {
    setActiveLugarByCiclo((prev) => ({ ...prev, [cicloId]: lugarId }));
    setCiclos((prev) =>
      prev.map((c) =>
        c.id === cicloId && c.estado === "abierto"
          ? { ...c, estado: "en_compra" }
          : c,
      ),
    );
  };

  const markItemComprador = async (input: {
    itemId: string;
    estado: EstadoItem;
    lugarId?: string;
    precioCentimos?: number;
    cantidadComprada?: string;
  }) => {
    const now = new Date().toISOString();
    setItemsCiclo((prev) =>
      prev.map((it) =>
        it.id === input.itemId
          ? {
              ...it,
              estado: input.estado,
              lugar_id:
                input.estado === "comprado"
                  ? (input.lugarId ?? it.lugar_id)
                  : it.lugar_id,
              precio_centimos: input.precioCentimos ?? it.precio_centimos,
              cantidad_comprada: input.cantidadComprada ?? it.cantidad_comprada,
              comprado_por: session.usuario?.id ?? "u-comp",
              fecha_estado: now,
              es_nuevo_en_ruta: false,
            }
          : it,
      ),
    );

    if (!online) {
      await enqueueOfflineMutation({
        id: `mut-${Date.now()}`,
        itemId: input.itemId,
        estado: input.estado,
        lugarId: input.lugarId,
        precioCentimos: input.precioCentimos,
        cantidadComprada: input.cantidadComprada,
        createdAt: now,
      });
      const queued = await listOfflineMutations();
      setPendingSyncCount(queued.length);
    } else {
      syncRpc(
        "mark_item_comprador",
        {
          p_item_id: input.itemId,
          p_estado: input.estado,
          p_lugar_id: input.lugarId ?? null,
          p_precio_centimos: input.precioCentimos ?? null,
          p_cantidad_comprada: input.cantidadComprada ?? null,
          p_comprado_por: session.usuario?.id ?? null,
        },
        "household",
        currentHogarId,
      );
    }
  };

  const closeCiclo = (
    cicloId: string,
    transferMode: "none" | "new" | "existing",
    targetCicloId?: string,
  ) => {
    const now = new Date().toISOString();
    setCiclos((prev) =>
      prev.map((c) =>
        c.id === cicloId ? { ...c, estado: "cerrado", fecha_cierre: now } : c,
      ),
    );

    const unresolved = itemsCiclo.filter(
      (it) => it.ciclo_id === cicloId && it.estado !== "comprado",
    );

    if (unresolved.length > 0 && transferMode !== "none") {
      let destId = targetCicloId;
      if (transferMode === "new") {
        const origin = ciclos.find((c) => c.id === cicloId);
        const created = createCiclo({
          nombre: `${origin?.nombre ?? "Compras"} (continuación)`,
          tipo: origin?.tipo ?? "semanal",
        });
        destId = created.id;
      }
      if (destId) {
        const resolvedDestId = destId;
        setItemsCiclo((prev) => {
          const existingProds = new Set(
            prev
              .filter((x) => x.ciclo_id === resolvedDestId)
              .map((x) => x.producto_id),
          );
          const moved: ItemCiclo[] = unresolved
            .filter((u) => !existingProds.has(u.producto_id))
            .map((u, idx) => ({
              ...u,
              id: `it-move-${Date.now()}-${idx}`,
              ciclo_id: resolvedDestId,
              estado: "pendiente_de_comprar",
              fecha_estado: now,
            }));
          return [...prev, ...moved];
        });
      }
    }

    setNotificaciones((prev) => [
      `Compra finalizada (${unresolved.length} pendientes/no encontrados).`,
      ...prev.slice(0, 4),
    ]);
    syncRpc(
      "close_ciclo",
      {
        p_ciclo_id: cicloId,
        p_hogar_id: currentHogarId,
        p_transfer_mode: transferMode,
      },
      "household",
      currentHogarId,
    );
  };

  const deleteCiclo = (cicloId: string) => {
    setCiclos((prev) => prev.filter((c) => c.id !== cicloId));
    setItemsCiclo((prev) => prev.filter((it) => it.ciclo_id !== cicloId));
    syncRpc(
      "delete_ciclo",
      { p_ciclo_id: cicloId, p_hogar_id: currentHogarId },
      "household",
      currentHogarId,
    );
  };

  const getLastPriceForProduct = (productoId: string) => {
    const matches = itemsCiclo
      .filter(
        (it) =>
          it.producto_id === productoId &&
          it.estado === "comprado" &&
          it.precio_centimos !== undefined,
      )
      .sort((a, b) => b.fecha_estado.localeCompare(a.fecha_estado));
    if (matches.length === 0) return null;
    const latest = matches[0];
    if (latest.precio_centimos === undefined) return null;
    const lugar =
      lugares.find((l) => l.id === latest.lugar_id)?.nombre ?? "Sin lugar";
    return { precioCentimos: latest.precio_centimos, lugarNombre: lugar };
  };

  const getSharedListByToken = (token: string) => {
    const ciclo = ciclos.find((c) => c.share_token === token);
    if (!ciclo) return null;
    const hogar = hogares.find((h) => h.id === ciclo.hogar_id);
    const listItems = itemsCiclo
      .filter((it) => it.ciclo_id === ciclo.id)
      .map((item) => {
        const producto = productos.find((p) => p.id === item.producto_id);
        if (!producto) return null;
        const cat = categorias.find((c) => c.id === producto.categoria_id);
        const lug = lugares.find(
          (l) =>
            l.id === (ciclo.lugar_id ?? item.lugar_id ?? producto.lugar_id),
        );
        return {
          item,
          producto,
          categoriaNombre: cat?.nombre ?? "Otros",
          categoriaOrden: cat?.orden ?? 999,
          lugarNombre: lug?.nombre,
          lugarModoRuta: lug?.modo_ruta ?? "categorias",
          lugarOrdenCategorias: lug?.orden_categorias ?? [],
          lugarOrdenProductos: lug?.orden_productos ?? [],
        };
      })
      .filter(
        (
          entry,
        ): entry is {
          item: ItemCiclo;
          producto: Producto;
          categoriaNombre: string;
          categoriaOrden: number;
          lugarNombre: string | undefined;
          lugarModoRuta: "categorias" | "productos";
          lugarOrdenCategorias: string[];
          lugarOrdenProductos: string[];
        } => entry !== null,
      );
    return {
      ciclo,
      hogarNombre: hogar?.nombre ?? "Hogar",
      items: listItems,
      categorias: categorias
        .filter((c) => c.hogar_id === ciclo.hogar_id)
        .sort((a, b) => a.orden - b.orden),
      catalogoProductos: productos.filter(
        (p) => p.hogar_id === ciclo.hogar_id && p.activo,
      ),
    };
  };

  const addItemByComprador = (input: {
    cicloId: string;
    productoId: string;
    estado?: EstadoItem;
    nota?: string;
  }) => {
    const ciclo = ciclos.find((c) => c.id === input.cicloId);
    if (!ciclo || ciclo.estado === "cerrado") return;
    const exists = itemsCiclo.some(
      (it) => it.ciclo_id === ciclo.id && it.producto_id === input.productoId,
    );
    if (exists) return;

    const now = new Date().toISOString();
    const estado: EstadoItem = input.estado ?? "pendiente_de_comprar";
    const nuevo: ItemCiclo = {
      id: `it-comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      hogar_id: ciclo.hogar_id,
      ciclo_id: ciclo.id,
      producto_id: input.productoId,
      solicitado_por: session.usuario?.id ?? "u-comp",
      nota: input.nota?.trim() || undefined,
      estado,
      comprado_por:
        estado === "comprado" ? (session.usuario?.id ?? "u-comp") : undefined,
      fecha_estado: now,
      agregado_por_comprador: true,
    };

    if (ciclo.estado === "abierto") {
      setCiclos((prev) =>
        prev.map((c) =>
          c.id === ciclo.id ? { ...c, estado: "en_compra" } : c,
        ),
      );
    }
    setItemsCiclo((prev) => [...prev, nuevo]);
    setProductos((prev) =>
      prev.map((p) =>
        p.id === input.productoId ? { ...p, uso_count: p.uso_count + 1 } : p,
      ),
    );
    syncRpc(
      "add_shared_item_by_token",
      {
        p_token: ciclo.share_token,
        p_producto_id: input.productoId,
        p_estado: estado,
        p_nota: input.nota?.trim() || null,
      },
      "household",
      ciclo.hogar_id,
    );
  };

  const addItemByShareToken = (input: {
    token: string;
    productoId: string;
    estado?: EstadoItem;
    nota?: string;
  }) => {
    const ciclo = ciclos.find((c) => c.share_token === input.token);
    if (!ciclo) return;
    addItemByComprador({
      cicloId: ciclo.id,
      productoId: input.productoId,
      estado: input.estado,
      nota: input.nota,
    });
  };

  const markItemByShareToken = (input: {
    token: string;
    itemId: string;
    estado: EstadoItem;
    precioCentimos?: number;
  }) => {
    const ciclo = ciclos.find((c) => c.share_token === input.token);
    if (!ciclo || ciclo.estado === "cerrado") return;
    const now = new Date().toISOString();

    if (ciclo.estado === "abierto") {
      setCiclos((prev) =>
        prev.map((c) =>
          c.id === ciclo.id ? { ...c, estado: "en_compra" } : c,
        ),
      );
    }

    setItemsCiclo((prev) =>
      prev.map((it) =>
        it.id === input.itemId && it.ciclo_id === ciclo.id
          ? {
              ...it,
              estado: input.estado,
              precio_centimos:
                input.precioCentimos !== undefined
                  ? input.precioCentimos
                  : it.precio_centimos,
              comprado_por: "link-compartido",
              fecha_estado: now,
              es_nuevo_en_ruta: false,
            }
          : it,
      ),
    );
  };

  // Módulo P
  const createHogarPlatform = (input: {
    nombre: string;
    codigo: string;
    propietarioNombre: string;
    propietarioCorreo: string;
    planId: string;
  }) => {
    const id = `h-${Date.now()}`;
    const nuevoHogar: Hogar = {
      id,
      codigo: input.codigo.trim().toLowerCase(),
      nombre: input.nombre.trim(),
      moneda: "PEN",
      estado: "prueba",
      ultima_actividad: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };
    setHogares((prev) => [nuevoHogar, ...prev]);
    setHogarModulos((prev) => ({ ...prev, [id]: true }));
    setSuscripciones((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}`,
        hogar_id: id,
        plan_id: input.planId,
        inicio: new Date().toISOString().slice(0, 10),
        vencimiento: new Date(Date.now() + 30 * 86400000)
          .toISOString()
          .slice(0, 10),
        estado_pago: "al_dia",
        dias_gracia: 7,
      },
    ]);
    setUsuarios((prev) => [
      ...prev,
      {
        id: `u-owner-${Date.now()}`,
        hogar_id: id,
        nombre: input.propietarioNombre.trim(),
        usuario: input.propietarioCorreo.trim().toLowerCase(),
        rol: "propietario",
        activo: true,
      },
    ]);
    setAuditoria((prev) => [
      {
        id: `aud-${Date.now()}`,
        admin_nombre: session.platformNombre ?? "Super Admin",
        accion: "CREAR_HOGAR",
        hogar_nombre: nuevoHogar.nombre,
        detalle: `Código ${nuevoHogar.codigo}`,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    syncRpc(
      "create_hogar_platform",
      {
        p_nombre: nuevoHogar.nombre,
        p_codigo: nuevoHogar.codigo,
        p_prop_nombre: input.propietarioNombre.trim(),
        p_prop_correo: input.propietarioCorreo.trim().toLowerCase(),
        p_plan_id: input.planId,
      },
      "platform",
    );
  };

  const updateHogarPlatform = (
    hogarId: string,
    input: { nombre: string; codigo: string; planId?: string },
  ) => {
    const cleanNombre = input.nombre.trim();
    const cleanCodigo = input.codigo.trim().toLowerCase();
    if (!cleanNombre || !cleanCodigo) return;
    setHogares((prev) =>
      prev.map((h) =>
        h.id === hogarId
          ? { ...h, nombre: cleanNombre, codigo: cleanCodigo }
          : h,
      ),
    );
    if (input.planId) {
      setSuscripciones((prev) =>
        prev.map((s) =>
          s.hogar_id === hogarId ? { ...s, plan_id: input.planId! } : s,
        ),
      );
    }
    setAuditoria((prev) => [
      {
        id: `aud-${Date.now()}`,
        admin_nombre: session.platformNombre ?? "Super Admin",
        accion: "EDITAR_HOGAR",
        hogar_nombre: cleanNombre,
        detalle: `Código ${cleanCodigo}`,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    syncRpc(
      "update_hogar_platform",
      {
        p_hogar_id: hogarId,
        p_nombre: cleanNombre,
        p_codigo: cleanCodigo,
        p_plan_id: input.planId ?? null,
      },
      "platform",
      hogarId,
    );
  };

  const deleteHogarPlatform = (hogarId: string) => {
    const target = hogares.find((h) => h.id === hogarId);
    setHogares((prev) => prev.filter((h) => h.id !== hogarId));
    setUsuarios((prev) => prev.filter((u) => u.hogar_id !== hogarId));
    setSuscripciones((prev) => prev.filter((s) => s.hogar_id !== hogarId));
    setCiclos((prev) => prev.filter((c) => c.hogar_id !== hogarId));
    setItemsCiclo((prev) => prev.filter((it) => it.hogar_id !== hogarId));
    setProductos((prev) => prev.filter((p) => p.hogar_id !== hogarId));
    setCategorias((prev) => prev.filter((c) => c.hogar_id !== hogarId));
    setLugares((prev) => prev.filter((l) => l.hogar_id !== hogarId));
    setAuditoria((prev) => [
      {
        id: `aud-${Date.now()}`,
        admin_nombre: session.platformNombre ?? "Super Admin",
        accion: "ELIMINAR_HOGAR",
        hogar_nombre: target?.nombre ?? hogarId,
        detalle: "Hogar y datos asociados eliminados",
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    syncRpc(
      "delete_hogar_platform",
      { p_hogar_id: hogarId },
      "platform",
      hogarId,
    );
  };

  const addUsuarioPlatform = (input: {
    hogarId: string;
    nombre: string;
    correo: string;
    rol: RolHogar;
  }) => {
    const cleanEmail = input.correo.trim().toLowerCase();
    if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      return { ok: false, error: "Ingresa un correo electrónico válido." };
    }
    const exists = usuarios.some(
      (u) =>
        u.hogar_id === input.hogarId && u.usuario.toLowerCase() === cleanEmail,
    );
    if (exists) {
      return { ok: false, error: "Ese correo ya existe en esta familia." };
    }
    const nuevo: UsuarioHogar = {
      id: `u-${Date.now()}`,
      hogar_id: input.hogarId,
      nombre: input.nombre.trim(),
      usuario: cleanEmail,
      rol: input.rol,
      activo: true,
    };
    setUsuarios((prev) => [...prev, nuevo]);
    syncRpc(
      "upsert_usuario",
      {
        p_id: null,
        p_hogar_id: input.hogarId,
        p_nombre: nuevo.nombre,
        p_correo: nuevo.usuario,
        p_rol: nuevo.rol,
        p_activo: true,
      },
      "platform",
      input.hogarId,
    );
    return { ok: true };
  };

  const updateUsuarioPlatform = (
    id: string,
    input: { nombre: string; correo: string; rol: RolHogar; activo: boolean },
  ) => {
    const cleanEmail = input.correo.trim().toLowerCase();
    if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      return { ok: false, error: "Ingresa un correo electrónico válido." };
    }
    const target = usuarios.find((u) => u.id === id);
    setUsuarios((prev) =>
      prev.map((u) =>
        u.id === id
          ? {
              ...u,
              nombre: input.nombre.trim() || u.nombre,
              usuario: cleanEmail,
              rol: input.rol,
              activo: input.activo,
            }
          : u,
      ),
    );
    if (target) {
      syncRpc(
        "upsert_usuario",
        {
          p_id: id,
          p_hogar_id: target.hogar_id,
          p_nombre: input.nombre.trim() || target.nombre,
          p_correo: cleanEmail,
          p_rol: input.rol,
          p_activo: input.activo,
        },
        "platform",
        target.hogar_id,
      );
    }
    return { ok: true };
  };

  const deleteUsuarioPlatform = (id: string) => {
    const target = usuarios.find((u) => u.id === id);
    setUsuarios((prev) => prev.filter((u) => u.id !== id));
    syncRpc("delete_usuario", { p_id: id }, "platform", target?.hogar_id);
  };

  const setHogarEstado = (hogarId: string, estado: EstadoHogar) => {
    setHogares((prev) =>
      prev.map((h) => (h.id === hogarId ? { ...h, estado } : h)),
    );
    const hNombre = hogares.find((h) => h.id === hogarId)?.nombre ?? hogarId;
    setAuditoria((prev) => [
      {
        id: `aud-${Date.now()}`,
        admin_nombre: session.platformNombre ?? "Super Admin",
        accion: `ESTADO_${estado.toUpperCase()}`,
        hogar_nombre: hNombre,
        detalle: `Hogar cambiado a ${estado}`,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    syncRpc(
      "set_hogar_estado",
      { p_hogar_id: hogarId, p_estado: estado },
      "platform",
      hogarId,
    );
  };

  const toggleHogarCompras = (hogarId: string) => {
    const next = !(hogarModulos[hogarId] ?? true);
    setHogarModulos((prev) => ({ ...prev, [hogarId]: next }));
    const hNombre = hogares.find((h) => h.id === hogarId)?.nombre ?? hogarId;
    setAuditoria((prev) => [
      {
        id: `aud-${Date.now()}`,
        admin_nombre: session.platformNombre ?? "Super Admin",
        accion: next ? "HABILITAR_MODULO" : "DESHABILITAR_MODULO",
        hogar_nombre: hNombre,
        detalle: `Módulo compras -> ${next ? "activo" : "inactivo"}`,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    syncRpc(
      "toggle_hogar_compras",
      { p_hogar_id: hogarId },
      "platform",
      hogarId,
    );
  };

  const registerPagoManual = (input: {
    suscripcionId: string;
    montoCentimos: number;
    medio: string;
    nota?: string;
  }) => {
    const pago: PagoManual = {
      id: `pag-${Date.now()}`,
      suscripcion_id: input.suscripcionId,
      fecha: new Date().toISOString().slice(0, 10),
      monto_centimos: input.montoCentimos,
      medio: input.medio,
      nota: input.nota,
    };
    setPagos((prev) => [pago, ...prev]);
    setSuscripciones((prev) =>
      prev.map((s) =>
        s.id === input.suscripcionId ? { ...s, estado_pago: "al_dia" } : s,
      ),
    );
  };

  const runOverdueCheck = () => {
    let suspendedCount = 0;
    const overdueHogares = new Set(
      suscripciones
        .filter((s) => s.estado_pago === "vencido")
        .map((s) => s.hogar_id),
    );
    setHogares((prev) =>
      prev.map((h) => {
        if (overdueHogares.has(h.id) && h.estado !== "suspendido") {
          suspendedCount += 1;
          return { ...h, estado: "suspendido" };
        }
        return h;
      }),
    );
    return suspendedCount;
  };

  return (
    <HogarContext.Provider
      value={{
        session,
        online,
        setOnline,
        pendingSyncCount,
        syncNow,
        loginByUser,
        selectHouseholdAccount,
        availableAccountsForSession,
        loginHousehold,
        loginQuickRole,
        loginPlatform,
        logout,
        hogarActivo,
        comprasHabilitado,
        usuarios: usuarios.filter((u) => u.hogar_id === currentHogarId),
        categorias: categorias
          .filter((c) => c.hogar_id === currentHogarId)
          .sort((a, b) => a.orden - b.orden),
        productos: productos.filter(
          (p) => p.hogar_id === currentHogarId && p.activo,
        ),
        lugares: lugares
          .filter((l) => l.hogar_id === currentHogarId && l.activo)
          .sort((a, b) => a.orden - b.orden),
        tiposLista,
        ciclos: ciclos.filter((c) => c.hogar_id === currentHogarId),
        itemsCiclo: itemsCiclo.filter((it) => it.hogar_id === currentHogarId),
        notificaciones,
        clearNotificaciones: () => setNotificaciones([]),
        addUsuario,
        toggleUsuarioActivo,
        updateUsuarioRol,
        toggleItemFalta,
        updateItemNote,
        addProducto,
        updateProducto,
        removeProducto,
        addCategoria,
        updateCategoria,
        removeCategoria,
        reorderCategoria,
        addLugar,
        updateLugar,
        updateLugarModoRuta,
        updateLugarOrdenCategorias,
        updateLugarOrdenProductos,
        removeLugar,
        addTipoLista,
        updateTipoLista,
        removeTipoLista,
        createCiclo,
        startCompraEnLugar,
        activeLugarByCiclo,
        markItemComprador,
        closeCiclo,
        deleteCiclo,
        getLastPriceForProduct,
        getSharedListByToken,
        markItemByShareToken,
        addItemByComprador,
        addItemByShareToken,
        hogares,
        allUsuarios: usuarios,
        planes,
        suscripciones,
        pagos,
        auditoria,
        hogarModulos,
        createHogarPlatform,
        updateHogarPlatform,
        deleteHogarPlatform,
        addUsuarioPlatform,
        updateUsuarioPlatform,
        deleteUsuarioPlatform,
        setHogarEstado,
        toggleHogarCompras,
        registerPagoManual,
        runOverdueCheck,
      }}
    >
      {children}
    </HogarContext.Provider>
  );
}

export function useHogar() {
  const ctx = useContext(HogarContext);
  if (!ctx) throw new Error("useHogar debe usarse dentro de HogarProvider");
  return ctx;
}
