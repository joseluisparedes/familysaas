export type RolHogar = "propietario" | "comprador" | "solicitante";
export type PerfilPlataforma = "super_admin" | "soporte";
export type EstadoHogar = "prueba" | "activo" | "suspendido" | "cancelado";
export type EstadoCiclo = "abierto" | "en_compra" | "cerrado";
export type EstadoItem =
  | "pendiente_de_comprar"
  | "comprado"
  | "no_encontrado"
  | "pendiente";

export interface Hogar {
  id: string;
  codigo: string;
  nombre: string;
  moneda: string;
  estado: EstadoHogar;
  ultima_actividad: string;
  created_at: string;
}

export interface UsuarioHogar {
  id: string;
  hogar_id: string;
  nombre: string;
  usuario: string;
  rol: RolHogar;
  activo: boolean;
  foto_url?: string;
}

export interface Categoria {
  id: string;
  hogar_id: string;
  nombre: string;
  orden: number;
  icono: string;
}

export interface Producto {
  id: string;
  hogar_id: string;
  categoria_id: string;
  lugar_id?: string;
  nombre: string;
  icono: string;
  unidad_defecto: string;
  uso_count: number;
  activo: boolean;
}

export interface LugarCompra {
  id: string;
  hogar_id: string;
  nombre: string;
  orden: number;
  activo: boolean;
  modo_ruta?: "categorias" | "productos";
  orden_categorias?: string[];
  orden_productos?: string[];
}

export interface Ciclo {
  id: string;
  hogar_id: string;
  nombre: string;
  tipo: string;
  estado: EstadoCiclo;
  share_token: string;
  lugar_id?: string;
  fecha_estimada?: string;
  notas?: string;
  fecha_cierre?: string;
  created_at: string;
}

export interface ItemCiclo {
  id: string;
  hogar_id: string;
  ciclo_id: string;
  producto_id: string;
  solicitado_por: string;
  cantidad_solicitada?: string;
  nota?: string;
  estado: EstadoItem;
  cantidad_comprada?: string;
  precio_centimos?: number;
  lugar_id?: string;
  comprado_por?: string;
  fecha_estado: string;
  es_nuevo_en_ruta?: boolean;
  agregado_por_comprador?: boolean;
}

export interface PlanSaaS {
  id: string;
  nombre: string;
  precio_centimos: number;
  periodicidad: "mensual" | "anual";
  max_usuarios: number;
  max_ciclos_activos: number;
  modulos: string[];
}

export interface SuscripcionHogar {
  id: string;
  hogar_id: string;
  plan_id: string;
  inicio: string;
  vencimiento: string;
  estado_pago: "al_dia" | "vencido";
  dias_gracia: number;
}

export interface PagoManual {
  id: string;
  suscripcion_id: string;
  fecha: string;
  monto_centimos: number;
  medio: string;
  nota?: string;
}

export interface AuditoriaEvento {
  id: string;
  admin_nombre: string;
  accion: string;
  hogar_nombre?: string;
  detalle: string;
  created_at: string;
}
