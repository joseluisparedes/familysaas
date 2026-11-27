-- Esquema dedicado para el sistema SaaS multi-hogar "Hogar"
CREATE SCHEMA IF NOT EXISTS hogar;

GRANT USAGE ON SCHEMA hogar TO anon, authenticated, service_role;

-- 1. Catálogo de módulos y planes SaaS (Módulo P)
CREATE TABLE IF NOT EXISTS hogar.modulos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text UNIQUE NOT NULL,
  nombre text NOT NULL,
  descripcion text,
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hogar.planes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  precio_centimos integer NOT NULL DEFAULT 0,
  periodicidad text NOT NULL CHECK (periodicidad IN ('mensual', 'anual')),
  max_usuarios integer NOT NULL DEFAULT 6,
  max_ciclos_activos integer NOT NULL DEFAULT 3,
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hogar.plan_modulos (
  plan_id uuid NOT NULL REFERENCES hogar.planes(id) ON DELETE CASCADE,
  modulo_id uuid NOT NULL REFERENCES hogar.modulos(id) ON DELETE CASCADE,
  PRIMARY KEY (plan_id, modulo_id)
);

-- 2. Hogares (Tenants) y Suscripciones
CREATE TABLE IF NOT EXISTS hogar.hogares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text UNIQUE NOT NULL,
  nombre text NOT NULL,
  moneda text NOT NULL DEFAULT 'PEN',
  estado text NOT NULL DEFAULT 'prueba' CHECK (estado IN ('prueba', 'activo', 'suspendido', 'cancelado')),
  logo_url text,
  ultima_actividad timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hogar.hogar_modulos (
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  modulo_id uuid NOT NULL REFERENCES hogar.modulos(id) ON DELETE CASCADE,
  habilitado boolean NOT NULL DEFAULT true,
  PRIMARY KEY (hogar_id, modulo_id)
);

CREATE TABLE IF NOT EXISTS hogar.suscripciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES hogar.planes(id),
  inicio date NOT NULL DEFAULT CURRENT_DATE,
  vencimiento date NOT NULL DEFAULT (CURRENT_DATE + interval '30 days')::date,
  estado_pago text NOT NULL DEFAULT 'al_dia' CHECK (estado_pago IN ('al_dia', 'vencido')),
  dias_gracia integer NOT NULL DEFAULT 7,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_suscripciones_hogar ON hogar.suscripciones(hogar_id);

CREATE TABLE IF NOT EXISTS hogar.pagos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  suscripcion_id uuid NOT NULL REFERENCES hogar.suscripciones(id) ON DELETE CASCADE,
  fecha date NOT NULL DEFAULT CURRENT_DATE,
  monto_centimos integer NOT NULL CHECK (monto_centimos >= 0),
  medio text NOT NULL,
  nota text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hogar.platform_admins (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre text NOT NULL,
  correo text UNIQUE NOT NULL,
  perfil text NOT NULL CHECK (perfil IN ('super_admin', 'soporte')),
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hogar.auditoria_plataforma (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES hogar.platform_admins(id),
  accion text NOT NULL,
  hogar_id uuid REFERENCES hogar.hogares(id) ON DELETE SET NULL,
  detalle_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Módulo 0: Usuarios del hogar
CREATE TABLE IF NOT EXISTS hogar.usuarios (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  nombre text NOT NULL,
  usuario text NOT NULL,
  rol text NOT NULL CHECK (rol IN ('propietario', 'comprador', 'solicitante')),
  activo boolean NOT NULL DEFAULT true,
  foto_url text,
  debe_cambiar_clave boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hogar_id, usuario)
);
CREATE INDEX IF NOT EXISTS idx_usuarios_hogar ON hogar.usuarios(hogar_id);

-- 4. Módulo 1: Catálogo, Lugares, Ciclos e Ítems
CREATE TABLE IF NOT EXISTS hogar.categorias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  nombre text NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  icono text NOT NULL DEFAULT '🛒',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_categorias_hogar ON hogar.categorias(hogar_id);

CREATE TABLE IF NOT EXISTS hogar.productos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  categoria_id uuid NOT NULL REFERENCES hogar.categorias(id) ON DELETE RESTRICT,
  nombre text NOT NULL,
  foto_url text,
  icono text NOT NULL DEFAULT '📦',
  unidad_defecto text NOT NULL DEFAULT 'unidad',
  uso_count integer NOT NULL DEFAULT 0,
  creado_por uuid REFERENCES hogar.usuarios(id),
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_productos_hogar ON hogar.productos(hogar_id);

CREATE TABLE IF NOT EXISTS hogar.lugares_compra (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  nombre text NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  activo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_lugares_hogar ON hogar.lugares_compra(hogar_id);

CREATE TABLE IF NOT EXISTS hogar.ciclos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  nombre text NOT NULL,
  tipo text NOT NULL DEFAULT 'semanal',
  estado text NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto', 'en_compra', 'cerrado')),
  fecha_estimada date,
  notas text,
  creado_por uuid REFERENCES hogar.usuarios(id),
  fecha_cierre timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ciclos_hogar ON hogar.ciclos(hogar_id);

CREATE TABLE IF NOT EXISTS hogar.items_ciclo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  ciclo_id uuid NOT NULL REFERENCES hogar.ciclos(id) ON DELETE CASCADE,
  producto_id uuid NOT NULL REFERENCES hogar.productos(id) ON DELETE RESTRICT,
  solicitado_por uuid REFERENCES hogar.usuarios(id),
  cantidad_solicitada text,
  nota text,
  estado text NOT NULL DEFAULT 'pendiente_de_comprar' CHECK (estado IN ('pendiente_de_comprar', 'comprado', 'no_encontrado', 'pendiente')),
  cantidad_comprada text,
  precio_centimos integer CHECK (precio_centimos >= 0),
  lugar_id uuid REFERENCES hogar.lugares_compra(id),
  comprado_por uuid REFERENCES hogar.usuarios(id),
  fecha_estado timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ciclo_id, producto_id)
);
CREATE INDEX IF NOT EXISTS idx_items_ciclo_hogar ON hogar.items_ciclo(hogar_id);
CREATE INDEX IF NOT EXISTS idx_items_ciclo_ciclo ON hogar.items_ciclo(ciclo_id);

CREATE TABLE IF NOT EXISTS hogar.sesiones_compra (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  ciclo_id uuid NOT NULL REFERENCES hogar.ciclos(id) ON DELETE CASCADE,
  comprador_id uuid REFERENCES hogar.usuarios(id),
  lugar_id uuid NOT NULL REFERENCES hogar.lugares_compra(id),
  inicio timestamptz NOT NULL DEFAULT now(),
  fin timestamptz
);
CREATE INDEX IF NOT EXISTS idx_sesiones_hogar ON hogar.sesiones_compra(hogar_id);

CREATE TABLE IF NOT EXISTS hogar.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  usuario_id uuid NOT NULL REFERENCES hogar.usuarios(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (usuario_id, endpoint)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA hogar TO authenticated, service_role;
GRANT SELECT ON hogar.modulos, hogar.planes, hogar.plan_modulos TO anon;
