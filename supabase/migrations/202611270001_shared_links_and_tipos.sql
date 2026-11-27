-- 1. Agregar share_token a hogar.ciclos
ALTER TABLE hogar.ciclos
  ADD COLUMN IF NOT EXISTS share_token text UNIQUE;

UPDATE hogar.ciclos
SET share_token = lower(regexp_replace(nombre, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(id::text, 1, 5)
WHERE share_token IS NULL;

-- 2. Tabla hogar.tipos_lista
CREATE TABLE IF NOT EXISTS hogar.tipos_lista (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hogar_id uuid NOT NULL REFERENCES hogar.hogares(id) ON DELETE CASCADE,
  nombre text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hogar_id, nombre)
);
CREATE INDEX IF NOT EXISTS idx_tipos_lista_hogar ON hogar.tipos_lista(hogar_id);

ALTER TABLE hogar.tipos_lista ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_tipos_lista_all ON hogar.tipos_lista;
CREATE POLICY p_tipos_lista_all ON hogar.tipos_lista FOR ALL TO authenticated
  USING (hogar_id = hogar.current_hogar_id())
  WITH CHECK (hogar_id = hogar.current_hogar_id());

-- 3. Políticas de escritura para Platform Admin (Módulo P)
DROP POLICY IF EXISTS p_hogares_admin_all ON hogar.hogares;
CREATE POLICY p_hogares_admin_all ON hogar.hogares FOR ALL TO authenticated
  USING (hogar.is_platform_admin())
  WITH CHECK (hogar.is_platform_admin());

DROP POLICY IF EXISTS p_hogar_modulos_admin_all ON hogar.hogar_modulos;
CREATE POLICY p_hogar_modulos_admin_all ON hogar.hogar_modulos FOR ALL TO authenticated
  USING (hogar.is_platform_admin())
  WITH CHECK (hogar.is_platform_admin());

DROP POLICY IF EXISTS p_suscripciones_admin_all ON hogar.suscripciones;
CREATE POLICY p_suscripciones_admin_all ON hogar.suscripciones FOR ALL TO authenticated
  USING (hogar.is_platform_admin())
  WITH CHECK (hogar.is_platform_admin());

DROP POLICY IF EXISTS p_pagos_admin_all ON hogar.pagos;
CREATE POLICY p_pagos_admin_all ON hogar.pagos FOR ALL TO authenticated
  USING (hogar.is_platform_admin())
  WITH CHECK (hogar.is_platform_admin());

DROP POLICY IF EXISTS p_auditoria_admin_insert ON hogar.auditoria_plataforma;
CREATE POLICY p_auditoria_admin_insert ON hogar.auditoria_plataforma FOR INSERT TO authenticated
  WITH CHECK (hogar.is_platform_admin());

-- 4. RPCs públicas para link compartido de compra (sin requerir login)
CREATE OR REPLACE FUNCTION hogar.get_shared_list_by_token(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_ciclo hogar.ciclos%ROWTYPE;
  v_hogar_nombre text;
  v_items jsonb;
BEGIN
  SELECT * INTO v_ciclo FROM hogar.ciclos WHERE share_token = p_token LIMIT 1;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT nombre INTO v_hogar_nombre FROM hogar.hogares WHERE id = v_ciclo.hogar_id;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'item', to_jsonb(ic),
      'producto', to_jsonb(p),
      'categoriaNombre', COALESCE(cat.nombre, 'Otros')
    ) ORDER BY cat.orden NULLS LAST, p.nombre
  ), '[]'::jsonb)
  INTO v_items
  FROM hogar.items_ciclo ic
  JOIN hogar.productos p ON p.id = ic.producto_id
  LEFT JOIN hogar.categorias cat ON cat.id = p.categoria_id
  WHERE ic.ciclo_id = v_ciclo.id;

  RETURN jsonb_build_object(
    'ciclo', to_jsonb(v_ciclo),
    'hogarNombre', COALESCE(v_hogar_nombre, 'Hogar'),
    'items', v_items
  );
END;
$$;

CREATE OR REPLACE FUNCTION hogar.mark_shared_item_by_token(
  p_token text,
  p_item_id uuid,
  p_estado text,
  p_precio_centimos integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_ciclo hogar.ciclos%ROWTYPE;
BEGIN
  IF p_estado NOT IN ('pendiente_de_comprar', 'comprado', 'no_encontrado', 'pendiente') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Estado inválido');
  END IF;

  SELECT * INTO v_ciclo FROM hogar.ciclos WHERE share_token = p_token LIMIT 1;
  IF NOT FOUND OR v_ciclo.estado = 'cerrado' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Lista no disponible o cerrada');
  END IF;

  IF v_ciclo.estado = 'abierto' THEN
    UPDATE hogar.ciclos SET estado = 'en_compra' WHERE id = v_ciclo.id;
  END IF;

  UPDATE hogar.items_ciclo
  SET estado = p_estado,
      precio_centimos = COALESCE(p_precio_centimos, precio_centimos),
      fecha_estado = now(),
      es_nuevo_en_ruta = false
  WHERE id = p_item_id AND ciclo_id = v_ciclo.id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT USAGE ON SCHEMA hogar TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.get_shared_list_by_token(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.mark_shared_item_by_token(text, uuid, text, integer) TO anon, authenticated;

-- 5. Habilitar Realtime en items_ciclo y ciclos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'hogar' AND tablename = 'items_ciclo'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE hogar.items_ciclo;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'hogar' AND tablename = 'ciclos'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE hogar.ciclos;
  END IF;
END $$;
