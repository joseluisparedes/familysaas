-- Asociar lugar de compra a una lista (ciclo) para respetar su orden de recorrido
ALTER TABLE hogar.ciclos
  ADD COLUMN IF NOT EXISTS lugar_id uuid REFERENCES hogar.lugares_compra(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION hogar.create_ciclo(
  p_hogar_id uuid,
  p_nombre text,
  p_tipo text,
  p_share_token text,
  p_copy_from_ciclo_id uuid DEFAULT NULL,
  p_solicitado_por uuid DEFAULT NULL,
  p_lugar_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_ciclo_id uuid;
BEGIN
  INSERT INTO hogar.ciclos (hogar_id, nombre, tipo, estado, share_token, creado_por, lugar_id)
  VALUES (p_hogar_id, trim(p_nombre), COALESCE(NULLIF(trim(p_tipo), ''), 'Mercado / Despensa'), 'abierto', p_share_token, p_solicitado_por, p_lugar_id)
  RETURNING id INTO v_ciclo_id;

  IF p_copy_from_ciclo_id IS NOT NULL THEN
    INSERT INTO hogar.items_ciclo (hogar_id, ciclo_id, producto_id, solicitado_por, cantidad_solicitada, nota, estado)
    SELECT p_hogar_id, v_ciclo_id, ic.producto_id, COALESCE(p_solicitado_por, ic.solicitado_por), ic.cantidad_solicitada, ic.nota, 'pendiente_de_comprar'
    FROM hogar.items_ciclo ic
    WHERE ic.ciclo_id = p_copy_from_ciclo_id AND ic.hogar_id = p_hogar_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'id', v_ciclo_id);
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
      'categoriaOrden', COALESCE(cat.orden, 999),
      'lugarNombre', lug.nombre,
      'lugarModoRuta', COALESCE(lug.modo_ruta, 'categorias'),
      'lugarOrdenCategorias', COALESCE(lug.orden_categorias, '[]'::jsonb),
      'lugarOrdenProductos', COALESCE(lug.orden_productos, '[]'::jsonb)
    ) ORDER BY lug.orden NULLS LAST, cat.orden NULLS LAST, p.nombre
  ), '[]'::jsonb)
  INTO v_items
  FROM hogar.items_ciclo ic
  JOIN hogar.productos p ON p.id = ic.producto_id
  LEFT JOIN hogar.categorias cat ON cat.id = p.categoria_id
  LEFT JOIN hogar.lugares_compra lug ON lug.id = COALESCE(v_ciclo.lugar_id, ic.lugar_id, p.lugar_id)
  WHERE ic.ciclo_id = v_ciclo.id;

  RETURN jsonb_build_object(
    'ciclo', to_jsonb(v_ciclo),
    'hogarNombre', COALESCE(v_hogar_nombre, 'Hogar'),
    'items', v_items
  );
END;
$$;

GRANT EXECUTE ON FUNCTION hogar.create_ciclo(uuid, text, text, text, uuid, uuid, uuid) TO anon, authenticated;
