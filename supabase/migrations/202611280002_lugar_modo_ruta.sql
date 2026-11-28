-- Selector de modo de recorrido por lugar: por categorías o por productos directamente
ALTER TABLE hogar.lugares_compra
  ADD COLUMN IF NOT EXISTS modo_ruta text NOT NULL DEFAULT 'categorias'
  CHECK (modo_ruta IN ('categorias', 'productos'));

CREATE OR REPLACE FUNCTION hogar.update_lugar_modo_ruta(
  p_id uuid,
  p_hogar_id uuid,
  p_modo_ruta text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  IF p_modo_ruta NOT IN ('categorias', 'productos') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Modo inválido');
  END IF;
  UPDATE hogar.lugares_compra
  SET modo_ruta = p_modo_ruta
  WHERE id = p_id AND hogar_id = p_hogar_id;
  RETURN jsonb_build_object('ok', true);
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
  LEFT JOIN hogar.lugares_compra lug ON lug.id = COALESCE(ic.lugar_id, p.lugar_id)
  WHERE ic.ciclo_id = v_ciclo.id;

  RETURN jsonb_build_object(
    'ciclo', to_jsonb(v_ciclo),
    'hogarNombre', COALESCE(v_hogar_nombre, 'Hogar'),
    'items', v_items
  );
END;
$$;

GRANT EXECUTE ON FUNCTION hogar.update_lugar_modo_ruta(uuid, uuid, text) TO anon, authenticated;
