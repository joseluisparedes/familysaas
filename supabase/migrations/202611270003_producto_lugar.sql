-- Asociar lugar de compra habitual a cada producto
ALTER TABLE hogar.productos
  ADD COLUMN IF NOT EXISTS lugar_id uuid REFERENCES hogar.lugares_compra(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION hogar.upsert_producto(
  p_id uuid,
  p_hogar_id uuid,
  p_categoria_id uuid,
  p_nombre text,
  p_icono text,
  p_unidad text,
  p_lugar_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO hogar.productos (hogar_id, categoria_id, lugar_id, nombre, icono, unidad_defecto, uso_count, activo)
    VALUES (p_hogar_id, p_categoria_id, p_lugar_id, trim(p_nombre), COALESCE(NULLIF(p_icono, ''), '📦'), COALESCE(NULLIF(trim(p_unidad), ''), 'unidad'), 1, true)
    RETURNING id INTO v_id;
    RETURN jsonb_build_object('ok', true, 'id', v_id);
  ELSE
    UPDATE hogar.productos
    SET categoria_id = p_categoria_id,
        lugar_id = p_lugar_id,
        nombre = trim(p_nombre),
        icono = COALESCE(NULLIF(p_icono, ''), icono),
        unidad_defecto = COALESCE(NULLIF(trim(p_unidad), ''), 'unidad')
    WHERE id = p_id AND hogar_id = p_hogar_id;
    RETURN jsonb_build_object('ok', true, 'id', p_id);
  END IF;
END;
$$;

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
      'categoriaNombre', COALESCE(cat.nombre, 'Otros'),
      'lugarNombre', lug.nombre
    ) ORDER BY lug.orden NULLS LAST, cat.orden NULLS LAST, p.nombre
  ), '[]'::jsonb)
  INTO v_items
  FROM hogar.items_ciclo ic
  JOIN hogar.productos p ON p.id = ic.producto_id
  LEFT JOIN hogar.categorias cat ON cat.id = p.categoria_id
  LEFT JOIN hogar.lugares_compra lug ON lug.id = COALESCE(ic.lugar_id, p.lugar_id)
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
  v_default_lugar uuid;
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

  SELECT p.lugar_id INTO v_default_lugar
  FROM hogar.items_ciclo ic
  JOIN hogar.productos p ON p.id = ic.producto_id
  WHERE ic.id = p_item_id AND ic.ciclo_id = v_ciclo.id;

  UPDATE hogar.items_ciclo
  SET estado = p_estado,
      lugar_id = CASE WHEN p_estado = 'comprado' THEN COALESCE(lugar_id, v_default_lugar) ELSE lugar_id END,
      precio_centimos = COALESCE(p_precio_centimos, precio_centimos),
      fecha_estado = now(),
      es_nuevo_en_ruta = false
  WHERE id = p_item_id AND ciclo_id = v_ciclo.id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION hogar.upsert_producto(uuid, uuid, uuid, text, text, text, uuid) TO anon, authenticated;
