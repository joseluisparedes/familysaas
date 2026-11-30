-- Permitir al comprador agregar productos a la lista compartida y marcarlos como agregado_por_comprador
ALTER TABLE hogar.items_ciclo
  ADD COLUMN IF NOT EXISTS agregado_por_comprador boolean NOT NULL DEFAULT false;

-- Actualizar get_shared_list_by_token para incluir categorias y catalogoProductos del hogar
-- de modo que el comprador pueda buscar semánticamente y por categoría sin requerir sesión previa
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
  v_categorias jsonb;
  v_catalogo jsonb;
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

  SELECT COALESCE(jsonb_agg(to_jsonb(c) ORDER BY c.orden, c.nombre), '[]'::jsonb)
  INTO v_categorias
  FROM hogar.categorias c
  WHERE c.hogar_id = v_ciclo.hogar_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(p) ORDER BY p.uso_count DESC, p.nombre), '[]'::jsonb)
  INTO v_catalogo
  FROM hogar.productos p
  WHERE p.hogar_id = v_ciclo.hogar_id AND p.activo = true;

  RETURN jsonb_build_object(
    'ciclo', to_jsonb(v_ciclo),
    'hogarNombre', COALESCE(v_hogar_nombre, 'Hogar'),
    'items', v_items,
    'categorias', v_categorias,
    'catalogoProductos', v_catalogo
  );
END;
$$;

-- RPC para que el comprador agregue un producto al ciclo mediante el link compartido
CREATE OR REPLACE FUNCTION hogar.add_shared_item_by_token(
  p_token text,
  p_producto_id uuid,
  p_estado text DEFAULT 'pendiente_de_comprar',
  p_nota text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_ciclo hogar.ciclos%ROWTYPE;
  v_estado text;
  v_item hogar.items_ciclo%ROWTYPE;
BEGIN
  SELECT * INTO v_ciclo FROM hogar.ciclos WHERE share_token = p_token LIMIT 1;
  IF NOT FOUND OR v_ciclo.estado = 'cerrado' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Ciclo no disponible o cerrado');
  END IF;

  v_estado := CASE
    WHEN p_estado IN ('pendiente_de_comprar', 'comprado', 'no_encontrado') THEN p_estado
    ELSE 'pendiente_de_comprar'
  END;

  IF v_ciclo.estado = 'abierto' THEN
    UPDATE hogar.ciclos SET estado = 'en_compra' WHERE id = v_ciclo.id;
  END IF;

  SELECT * INTO v_item
  FROM hogar.items_ciclo
  WHERE ciclo_id = v_ciclo.id AND producto_id = p_producto_id
  LIMIT 1;

  IF NOT FOUND THEN
    INSERT INTO hogar.items_ciclo (
      hogar_id,
      ciclo_id,
      producto_id,
      solicitado_por,
      nota,
      estado,
      fecha_estado,
      agregado_por_comprador
    )
    VALUES (
      v_ciclo.hogar_id,
      v_ciclo.id,
      p_producto_id,
      v_ciclo.creado_por,
      NULLIF(trim(COALESCE(p_nota, '')), ''),
      v_estado,
      now(),
      true
    )
    RETURNING * INTO v_item;

    UPDATE hogar.productos
    SET uso_count = uso_count + 1
    WHERE id = p_producto_id AND hogar_id = v_ciclo.hogar_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'item', to_jsonb(v_item));
END;
$$;

GRANT EXECUTE ON FUNCTION hogar.get_shared_list_by_token(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.add_shared_item_by_token(text, uuid, text, text) TO anon, authenticated;
