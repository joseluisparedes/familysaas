-- Script de inicialización inicial para FamilySaaS (esquema hogar)
-- Ejecutar en Supabase SQL Editor si las tablas aún están vacías

DO $$
DECLARE
  v_hogar_id uuid;
  v_plan_id uuid;
  v_modulo_id uuid;
BEGIN
  -- 1. Crear hogar inicial si no existe
  SELECT id INTO v_hogar_id FROM hogar.hogares WHERE codigo = 'casa-perez';
  IF v_hogar_id IS NULL THEN
    INSERT INTO hogar.hogares (codigo, nombre, moneda, estado)
    VALUES ('casa-perez', 'Familia Pérez', 'PEN', 'activo')
    RETURNING id INTO v_hogar_id;
  END IF;

  -- 2. Habilitar módulo compras para Familia Pérez
  SELECT id INTO v_modulo_id FROM hogar.modulos WHERE codigo = 'compras';
  IF v_modulo_id IS NOT NULL THEN
    INSERT INTO hogar.hogar_modulos (hogar_id, modulo_id, habilitado)
    VALUES (v_hogar_id, v_modulo_id, true)
    ON CONFLICT (hogar_id, modulo_id) DO UPDATE SET habilitado = true;
  END IF;

  -- 3. Suscripción al plan Familiar
  SELECT id INTO v_plan_id FROM hogar.planes WHERE nombre = 'Familiar' LIMIT 1;
  IF v_plan_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM hogar.suscripciones WHERE hogar_id = v_hogar_id
  ) THEN
    INSERT INTO hogar.suscripciones (hogar_id, plan_id, fecha_inicio, fecha_vencimiento, estado_pago)
    VALUES (v_hogar_id, v_plan_id, CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days', 'al_dia');
  END IF;

  -- 4. Poblar catálogo base peruano y lugares
  PERFORM hogar.seed_hogar_base_pe(v_hogar_id);

  -- 5. Tipos de lista iniciales
  INSERT INTO hogar.tipos_lista (hogar_id, nombre) VALUES
    (v_hogar_id, 'Mercado / Despensa'),
    (v_hogar_id, 'Máquina expendedora'),
    (v_hogar_id, 'Reposición / Otro')
  ON CONFLICT (hogar_id, nombre) DO NOTHING;
END $$;
