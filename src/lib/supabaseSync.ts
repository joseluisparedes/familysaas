import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type {
  AuditoriaEvento,
  Categoria,
  Ciclo,
  Hogar,
  ItemCiclo,
  LugarCompra,
  PagoManual,
  PerfilPlataforma,
  PlanSaaS,
  Producto,
  SuscripcionHogar,
  UsuarioHogar,
} from "@/types/hogar";

export interface HouseholdBundle {
  hogar: Hogar;
  comprasHabilitado: boolean;
  usuarios: UsuarioHogar[];
  categorias: Categoria[];
  productos: Producto[];
  lugares: LugarCompra[];
  tiposLista: string[];
  ciclos: Ciclo[];
  itemsCiclo: ItemCiclo[];
}

export interface PlatformBundle {
  hogares: Hogar[];
  usuarios: UsuarioHogar[];
  planes: PlanSaaS[];
  suscripciones: SuscripcionHogar[];
  pagos: PagoManual[];
  auditoria: AuditoriaEvento[];
  hogarModulos: Record<string, boolean>;
}

export type AppLoginResult =
  | { ok: false; error: string }
  | {
      ok: true;
      mode: "platform";
      platformPerfil: PerfilPlataforma;
      platformNombre: string;
    }
  | {
      ok: true;
      mode: "household";
      matches: Array<{ hogar: Hogar; usuario: UsuarioHogar }>;
    };

export async function rpcAppLogin(
  correo: string,
  clave: string,
): Promise<AppLoginResult | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc("app_login", {
    p_correo: correo,
    p_clave: clave,
  });
  if (error) {
    return { ok: false, error: `Error de conexión Supabase: ${error.message}` };
  }
  if (!data) {
    return { ok: false, error: "Respuesta vacía del servidor." };
  }
  return data as AppLoginResult;
}

export async function rpcFetchHouseholdBundle(
  hogarId: string,
): Promise<HouseholdBundle | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc("get_household_bundle", {
    p_hogar_id: hogarId,
  });
  if (error || !data) return null;
  return data as HouseholdBundle;
}

export async function rpcFetchPlatformBundle(): Promise<PlatformBundle | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc("get_platform_bundle");
  if (error || !data) return null;
  return data as PlatformBundle;
}

export async function callRpc<T = { ok: boolean; id?: string; error?: string }>(
  fnName: string,
  params?: Record<string, unknown>,
): Promise<T | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc(fnName, params ?? {});
  if (error) {
    console.warn(`[Supabase RPC ${fnName}]`, error.message);
    return null;
  }
  return data as T;
}

const LIVE_CHANNEL = "familysaas-live";

export function broadcastLiveSync(
  scope: "household" | "platform",
  hogarId?: string,
) {
  if (!isSupabaseConfigured) return;
  const ch = supabase.channel(LIVE_CHANNEL);
  ch.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      void ch
        .send({
          type: "broadcast",
          event: "sync",
          payload: { scope, hogarId: hogarId ?? null, ts: Date.now() },
        })
        .then(() => {
          setTimeout(() => {
            void supabase.removeChannel(ch);
          }, 500);
        });
    }
  });
}

export function subscribeLiveSync(
  onSync: (payload: { scope?: string; hogarId?: string | null }) => void,
) {
  if (!isSupabaseConfigured) return () => {};
  const ch = supabase
    .channel(LIVE_CHANNEL)
    .on("broadcast", { event: "sync" }, (msg) => {
      onSync(
        (msg.payload ?? {}) as { scope?: string; hogarId?: string | null },
      );
    })
    .subscribe();

  return () => {
    void supabase.removeChannel(ch);
  };
}
