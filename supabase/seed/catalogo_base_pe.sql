-- Seed inicial de módulos, planes y función para clonar catálogo base peruano a un hogar nuevo
INSERT INTO hogar.modulos (codigo, nombre, descripcion)
VALUES
  ('compras', 'Gestión de Compras por Ciclos', 'Lista visual para solicitante y recorrido por lugares para comprador')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO hogar.planes (nombre, precio_centimos, periodicidad, max_usuarios, max_ciclos_activos)
SELECT 'Familiar', 2900, 'mensual', 6, 3
WHERE NOT EXISTS (SELECT 1 FROM hogar.planes WHERE nombre = 'Familiar');

INSERT INTO hogar.planes (nombre, precio_centimos, periodicidad, max_usuarios, max_ciclos_activos)
SELECT 'Plus Anual', 29000, 'anual', 12, 10
WHERE NOT EXISTS (SELECT 1 FROM hogar.planes WHERE nombre = 'Plus Anual');

INSERT INTO hogar.plan_modulos (plan_id, modulo_id)
SELECT p.id, m.id
FROM hogar.planes p
CROSS JOIN hogar.modulos m
WHERE m.codigo = 'compras'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION hogar.seed_hogar_base_pe(p_hogar_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_lacteos uuid;
  v_verduras uuid;
  v_frutas uuid;
  v_carnes uuid;
  v_abarrotes uuid;
  v_limpieza uuid;
  v_higiene uuid;
  v_bebidas uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM hogar.categorias WHERE hogar_id = p_hogar_id) THEN
    RETURN;
  END IF;

  INSERT INTO hogar.categorias (hogar_id, nombre, orden, icono) VALUES (p_hogar_id, 'Lácteos', 1, '🥛') RETURNING id INTO v_lacteos;
  INSERT INTO hogar.categorias (hogar_id, nombre, orden, icono) VALUES (p_hogar_id, 'Verduras y tubérculos', 2, '🥔') RETURNING id INTO v_verduras;
  INSERT INTO hogar.categorias (hogar_id, nombre, orden, icono) VALUES (p_hogar_id, 'Frutas', 3, '🍌') RETURNING id INTO v_frutas;
  INSERT INTO hogar.categorias (hogar_id, nombre, orden, icono) VALUES (p_hogar_id, 'Carnes y huevos', 4, '🍗') RETURNING id INTO v_carnes;
  INSERT INTO hogar.categorias (hogar_id, nombre, orden, icono) VALUES (p_hogar_id, 'Abarrotes', 5, '🍚') RETURNING id INTO v_abarrotes;
  INSERT INTO hogar.categorias (hogar_id, nombre, orden, icono) VALUES (p_hogar_id, 'Limpieza', 6, '🧽') RETURNING id INTO v_limpieza;
  INSERT INTO hogar.categorias (hogar_id, nombre, orden, icono) VALUES (p_hogar_id, 'Higiene personal', 7, '🧴') RETURNING id INTO v_higiene;
  INSERT INTO hogar.categorias (hogar_id, nombre, orden, icono) VALUES (p_hogar_id, 'Bebidas', 8, '🧃') RETURNING id INTO v_bebidas;

  INSERT INTO hogar.productos (hogar_id, categoria_id, nombre, icono, unidad_defecto, uso_count) VALUES
    (p_hogar_id, v_lacteos, 'Leche evaporada', '🥛', 'lata', 12),
    (p_hogar_id, v_lacteos, 'Yogur natural', '🥣', 'litro', 10),
    (p_hogar_id, v_lacteos, 'Queso fresco', '🧀', 'kg', 8),
    (p_hogar_id, v_lacteos, 'Mantequilla', '🧈', 'paquete', 6),
    (p_hogar_id, v_verduras, 'Papa amarilla', '🥔', 'kg', 14),
    (p_hogar_id, v_verduras, 'Cebolla roja', '🧅', 'kg', 13),
    (p_hogar_id, v_verduras, 'Tomate', '🍅', 'kg', 11),
    (p_hogar_id, v_verduras, 'Limón', '🍋', 'kg', 15),
    (p_hogar_id, v_verduras, 'Zanahoria', '🥕', 'kg', 9),
    (p_hogar_id, v_frutas, 'Plátano de seda', '🍌', 'mano', 11),
    (p_hogar_id, v_frutas, 'Manzana delicia', '🍎', 'kg', 8),
    (p_hogar_id, v_frutas, 'Palta fuerte', '🥑', 'kg', 10),
    (p_hogar_id, v_carnes, 'Pechuga de pollo', '🍗', 'kg', 12),
    (p_hogar_id, v_carnes, 'Huevos pardos', '🥚', 'jaba', 14),
    (p_hogar_id, v_carnes, 'Carne molida', '🥩', 'kg', 7),
    (p_hogar_id, v_abarrotes, 'Arroz extra', '🍚', 'kg', 15),
    (p_hogar_id, v_abarrotes, 'Aceite vegetal', '🫗', 'litro', 9),
    (p_hogar_id, v_abarrotes, 'Azúcar rubia', '🧂', 'kg', 8),
    (p_hogar_id, v_abarrotes, 'Pan de molde', '🍞', 'bolsa', 11),
    (p_hogar_id, v_limpieza, 'Detergente en polvo', '🧺', 'bolsa', 7),
    (p_hogar_id, v_limpieza, 'Lavavajillas', '🧽', 'frasco', 6),
    (p_hogar_id, v_limpieza, 'Lejía', '🧴', 'litro', 5),
    (p_hogar_id, v_higiene, 'Papel higiénico', '🧻', 'paquete', 13),
    (p_hogar_id, v_higiene, 'Jabón de tocador', '🧼', 'unidad', 6),
    (p_hogar_id, v_bebidas, 'Agua sin gas', '💧', 'bidón', 12);

  INSERT INTO hogar.lugares_compra (hogar_id, nombre, orden) VALUES
    (p_hogar_id, 'Macro', 1),
    (p_hogar_id, 'Mercado', 2),
    (p_hogar_id, 'Plaza Vea', 3),
    (p_hogar_id, 'Bodega / Otro', 4);
END;
$$;
