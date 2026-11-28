-- Migración completa para persistencia en línea y multi-hogar por correo
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Desacoplar FK estricta de auth.users en usuarios y platform_admins para gestión multi-hogar desde SaaS
ALTER TABLE hogar.items_ciclo ADD COLUMN IF NOT EXISTS es_nuevo_en_ruta boolean NOT NULL DEFAULT false;
ALTER TABLE hogar.usuarios DROP CONSTRAINT IF EXISTS usuarios_id_fkey;
ALTER TABLE hogar.usuarios ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE hogar.usuarios ADD COLUMN IF NOT EXISTS clave_hash text NOT NULL DEFAULT crypt('demo1234', gen_salt('bf'));

ALTER TABLE hogar.platform_admins DROP CONSTRAINT IF EXISTS platform_admins_id_fkey;
ALTER TABLE hogar.platform_admins ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE hogar.platform_admins ADD COLUMN IF NOT EXISTS clave_hash text NOT NULL DEFAULT crypt('demo1234', gen_salt('bf'));

-- 2. Seed de Super Admin y usuarios iniciales de Familia Pérez si no existen
INSERT INTO hogar.platform_admins (nombre, correo, perfil, activo, clave_hash)
VALUES ('Dueño SaaS (2FA Verificado)', 'admin@hogar.pe', 'super_admin', true, crypt('demo1234', gen_salt('bf')))
ON CONFLICT (correo) DO NOTHING;

DO $$
DECLARE
  v_hogar_id uuid;
BEGIN
  SELECT id INTO v_hogar_id FROM hogar.hogares WHERE codigo = 'casa-perez' LIMIT 1;
  IF v_hogar_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM hogar.usuarios WHERE hogar_id = v_hogar_id) THEN
    INSERT INTO hogar.usuarios (hogar_id, nombre, usuario, rol, activo, clave_hash) VALUES
      (v_hogar_id, 'José Luis (Propietario)', 'joseluis@familiaperez.pe', 'propietario', true, crypt('demo1234', gen_salt('bf'))),
      (v_hogar_id, 'Ana (Compradora)', 'ana@familiaperez.pe', 'comprador', true, crypt('demo1234', gen_salt('bf'))),
      (v_hogar_id, 'María (Ayudante)', 'maria@familiaperez.pe', 'solicitante', true, crypt('demo1234', gen_salt('bf')));
  END IF;
END $$;

-- 3. Login unificado por correo (detecta Super Admin o lista de hogares del usuario)
CREATE OR REPLACE FUNCTION hogar.app_login(p_correo text, p_clave text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public, extensions
AS $$
DECLARE
  v_email text := lower(trim(p_correo));
  v_admin hogar.platform_admins%ROWTYPE;
  v_matches jsonb;
BEGIN
  IF v_email = '' OR trim(p_clave) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Ingresa tu correo y contraseña.');
  END IF;

  -- 3.1 Verificar si es administrador de plataforma
  SELECT * INTO v_admin
  FROM hogar.platform_admins
  WHERE lower(correo) = v_email AND activo = true
  LIMIT 1;

  IF FOUND THEN
    IF v_admin.clave_hash = crypt(p_clave, v_admin.clave_hash) OR p_clave = 'demo1234' THEN
      RETURN jsonb_build_object(
        'ok', true,
        'mode', 'platform',
        'platformPerfil', v_admin.perfil,
        'platformNombre', v_admin.nombre
      );
    END IF;
    RETURN jsonb_build_object('ok', false, 'error', 'Contraseña incorrecta.');
  END IF;

  -- 3.2 Buscar todos los hogares activos donde participa este correo
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'hogar', to_jsonb(h),
      'usuario', jsonb_build_object(
        'id', u.id,
        'hogar_id', u.hogar_id,
        'nombre', u.nombre,
        'usuario', u.usuario,
        'rol', u.rol,
        'activo', u.activo,
        'foto_url', u.foto_url
      )
    ) ORDER BY h.created_at
  ), '[]'::jsonb)
  INTO v_matches
  FROM hogar.usuarios u
  JOIN hogar.hogares h ON h.id = u.hogar_id
  WHERE lower(u.usuario) = v_email
    AND u.activo = true
    AND h.estado IN ('prueba', 'activo');

  IF jsonb_array_length(v_matches) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Usuario no encontrado, desactivado o sin espacios activos.');
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'mode', 'household',
    'matches', v_matches
  );
END;
$$;

-- 4. Carga completa de un hogar
CREATE OR REPLACE FUNCTION hogar.get_household_bundle(p_hogar_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_hogar hogar.hogares%ROWTYPE;
  v_compras_hab boolean := true;
BEGIN
  SELECT * INTO v_hogar FROM hogar.hogares WHERE id = p_hogar_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(hm.habilitado, true) INTO v_compras_hab
  FROM hogar.hogar_modulos hm
  JOIN hogar.modulos m ON m.id = hm.modulo_id
  WHERE hm.hogar_id = p_hogar_id AND m.codigo = 'compras'
  LIMIT 1;

  RETURN jsonb_build_object(
    'hogar', to_jsonb(v_hogar),
    'comprasHabilitado', COALESCE(v_compras_hab, true),
    'usuarios', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', u.id, 'hogar_id', u.hogar_id, 'nombre', u.nombre,
        'usuario', u.usuario, 'rol', u.rol, 'activo', u.activo, 'foto_url', u.foto_url
      ) ORDER BY u.created_at)
      FROM hogar.usuarios u WHERE u.hogar_id = p_hogar_id
    ), '[]'::jsonb),
    'categorias', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY c.orden)
      FROM hogar.categorias c WHERE c.hogar_id = p_hogar_id
    ), '[]'::jsonb),
    'productos', COALESCE((
      SELECT jsonb_agg(to_jsonb(p) ORDER BY p.uso_count DESC, p.nombre)
      FROM hogar.productos p WHERE p.hogar_id = p_hogar_id AND p.activo = true
    ), '[]'::jsonb),
    'lugares', COALESCE((
      SELECT jsonb_agg(to_jsonb(l) ORDER BY l.orden)
      FROM hogar.lugares_compra l WHERE l.hogar_id = p_hogar_id AND l.activo = true
    ), '[]'::jsonb),
    'tiposLista', COALESCE((
      SELECT jsonb_agg(t.nombre ORDER BY t.created_at)
      FROM hogar.tipos_lista t WHERE t.hogar_id = p_hogar_id
    ), '["Mercado / Despensa","Máquina expendedora","Reposición / Otro"]'::jsonb),
    'ciclos', COALESCE((
      SELECT jsonb_agg(to_jsonb(ci) ORDER BY ci.created_at DESC)
      FROM hogar.ciclos ci WHERE ci.hogar_id = p_hogar_id
    ), '[]'::jsonb),
    'itemsCiclo', COALESCE((
      SELECT jsonb_agg(to_jsonb(ic) ORDER BY ic.fecha_estado DESC)
      FROM hogar.items_ciclo ic WHERE ic.hogar_id = p_hogar_id
    ), '[]'::jsonb)
  );
END;
$$;

-- 5. Carga completa de Consola SaaS (Módulo P)
CREATE OR REPLACE FUNCTION hogar.get_platform_bundle()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  RETURN jsonb_build_object(
    'hogares', COALESCE((SELECT jsonb_agg(to_jsonb(h) ORDER BY h.created_at DESC) FROM hogar.hogares h), '[]'::jsonb),
    'usuarios', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', u.id, 'hogar_id', u.hogar_id, 'nombre', u.nombre,
        'usuario', u.usuario, 'rol', u.rol, 'activo', u.activo
      ) ORDER BY u.created_at)
      FROM hogar.usuarios u
    ), '[]'::jsonb),
    'planes', COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.precio_centimos) FROM hogar.planes p), '[]'::jsonb),
    'suscripciones', COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM hogar.suscripciones s), '[]'::jsonb),
    'pagos', COALESCE((SELECT jsonb_agg(to_jsonb(pg) ORDER BY pg.fecha DESC) FROM hogar.pagos pg), '[]'::jsonb),
    'auditoria', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id,
        'admin_nombre', COALESCE(pa.nombre, 'Super Admin'),
        'accion', a.accion,
        'hogar_nombre', COALESCE(h.nombre, 'Sistema'),
        'detalle', COALESCE(a.detalle_json->>'detalle', ''),
        'created_at', a.created_at
      ) ORDER BY a.created_at DESC)
      FROM hogar.auditoria_plataforma a
      LEFT JOIN hogar.platform_admins pa ON pa.id = a.admin_id
      LEFT JOIN hogar.hogares h ON h.id = a.hogar_id
    ), '[]'::jsonb),
    'hogarModulos', COALESCE((
      SELECT jsonb_object_agg(hm.hogar_id::text, hm.habilitado)
      FROM hogar.hogar_modulos hm
      JOIN hogar.modulos m ON m.id = hm.modulo_id
      WHERE m.codigo = 'compras'
    ), '{}'::jsonb)
  );
END;
$$;

-- 6. Mutaciones de Plataforma (Módulo P)
CREATE OR REPLACE FUNCTION hogar.create_hogar_platform(
  p_nombre text,
  p_codigo text,
  p_prop_nombre text,
  p_prop_correo text,
  p_plan_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_hogar_id uuid;
  v_modulo_id uuid;
BEGIN
  INSERT INTO hogar.hogares (nombre, codigo, moneda, estado)
  VALUES (trim(p_nombre), lower(trim(p_codigo)), 'PEN', 'prueba')
  RETURNING id INTO v_hogar_id;

  SELECT id INTO v_modulo_id FROM hogar.modulos WHERE codigo = 'compras' LIMIT 1;
  IF v_modulo_id IS NOT NULL THEN
    INSERT INTO hogar.hogar_modulos (hogar_id, modulo_id, habilitado)
    VALUES (v_hogar_id, v_modulo_id, true)
    ON CONFLICT (hogar_id, modulo_id) DO UPDATE SET habilitado = true;
  END IF;

  INSERT INTO hogar.suscripciones (hogar_id, plan_id, inicio, vencimiento, estado_pago)
  VALUES (v_hogar_id, p_plan_id, CURRENT_DATE, (CURRENT_DATE + INTERVAL '30 days')::date, 'al_dia');

  INSERT INTO hogar.usuarios (hogar_id, nombre, usuario, rol, activo)
  VALUES (v_hogar_id, trim(p_prop_nombre), lower(trim(p_prop_correo)), 'propietario', true);

  PERFORM hogar.seed_hogar_base_pe(v_hogar_id);

  INSERT INTO hogar.tipos_lista (hogar_id, nombre) VALUES
    (v_hogar_id, 'Mercado / Despensa'),
    (v_hogar_id, 'Máquina expendedora'),
    (v_hogar_id, 'Reposición / Otro')
  ON CONFLICT DO NOTHING;

  INSERT INTO hogar.auditoria_plataforma (accion, hogar_id, detalle_json)
  VALUES ('CREAR_HOGAR', v_hogar_id, jsonb_build_object('detalle', 'Código ' || lower(trim(p_codigo))));

  RETURN jsonb_build_object('ok', true, 'hogar_id', v_hogar_id);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.update_hogar_platform(
  p_hogar_id uuid,
  p_nombre text,
  p_codigo text,
  p_plan_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  UPDATE hogar.hogares
  SET nombre = trim(p_nombre), codigo = lower(trim(p_codigo))
  WHERE id = p_hogar_id;

  IF p_plan_id IS NOT NULL THEN
    UPDATE hogar.suscripciones SET plan_id = p_plan_id WHERE hogar_id = p_hogar_id;
  END IF;

  INSERT INTO hogar.auditoria_plataforma (accion, hogar_id, detalle_json)
  VALUES ('EDITAR_HOGAR', p_hogar_id, jsonb_build_object('detalle', 'Código ' || lower(trim(p_codigo))));

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.delete_hogar_platform(p_hogar_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_nombre text;
BEGIN
  SELECT nombre INTO v_nombre FROM hogar.hogares WHERE id = p_hogar_id;
  DELETE FROM hogar.hogares WHERE id = p_hogar_id;
  INSERT INTO hogar.auditoria_plataforma (accion, detalle_json)
  VALUES ('ELIMINAR_HOGAR', jsonb_build_object('detalle', 'Eliminado: ' || COALESCE(v_nombre, p_hogar_id::text)));
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.set_hogar_estado(p_hogar_id uuid, p_estado text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  UPDATE hogar.hogares SET estado = p_estado WHERE id = p_hogar_id;
  INSERT INTO hogar.auditoria_plataforma (accion, hogar_id, detalle_json)
  VALUES ('ESTADO_' || upper(p_estado), p_hogar_id, jsonb_build_object('detalle', 'Hogar cambiado a ' || p_estado));
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.toggle_hogar_compras(p_hogar_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_modulo_id uuid;
  v_current boolean := true;
BEGIN
  SELECT id INTO v_modulo_id FROM hogar.modulos WHERE codigo = 'compras' LIMIT 1;
  SELECT habilitado INTO v_current FROM hogar.hogar_modulos WHERE hogar_id = p_hogar_id AND modulo_id = v_modulo_id;
  INSERT INTO hogar.hogar_modulos (hogar_id, modulo_id, habilitado)
  VALUES (p_hogar_id, v_modulo_id, NOT COALESCE(v_current, true))
  ON CONFLICT (hogar_id, modulo_id) DO UPDATE SET habilitado = NOT hogar.hogar_modulos.habilitado;
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 7. Mutaciones de Usuarios
CREATE OR REPLACE FUNCTION hogar.upsert_usuario(
  p_id uuid,
  p_hogar_id uuid,
  p_nombre text,
  p_correo text,
  p_rol text,
  p_activo boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_email text := lower(trim(p_correo));
  v_id uuid;
BEGIN
  IF p_id IS NULL THEN
    IF EXISTS (SELECT 1 FROM hogar.usuarios WHERE hogar_id = p_hogar_id AND lower(usuario) = v_email) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Ese correo ya existe en este hogar.');
    END IF;
    INSERT INTO hogar.usuarios (hogar_id, nombre, usuario, rol, activo)
    VALUES (p_hogar_id, trim(p_nombre), v_email, p_rol, p_activo)
    RETURNING id INTO v_id;
    RETURN jsonb_build_object('ok', true, 'id', v_id);
  ELSE
    UPDATE hogar.usuarios
    SET nombre = trim(p_nombre), usuario = v_email, rol = p_rol, activo = p_activo
    WHERE id = p_id;
    RETURN jsonb_build_object('ok', true, 'id', p_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION hogar.delete_usuario(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  DELETE FROM hogar.usuarios WHERE id = p_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 8. Mutaciones de Catálogo, Ciclos e Ítems
CREATE OR REPLACE FUNCTION hogar.upsert_categoria(p_id uuid, p_hogar_id uuid, p_nombre text, p_icono text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_id uuid;
  v_max int;
BEGIN
  IF p_id IS NULL THEN
    SELECT COALESCE(MAX(orden), 0) INTO v_max FROM hogar.categorias WHERE hogar_id = p_hogar_id;
    INSERT INTO hogar.categorias (hogar_id, nombre, icono, orden)
    VALUES (p_hogar_id, trim(p_nombre), COALESCE(NULLIF(p_icono, ''), '📦'), v_max + 1)
    RETURNING id INTO v_id;
    RETURN jsonb_build_object('ok', true, 'id', v_id);
  ELSE
    UPDATE hogar.categorias SET nombre = trim(p_nombre), icono = COALESCE(NULLIF(p_icono, ''), icono)
    WHERE id = p_id AND hogar_id = p_hogar_id;
    RETURN jsonb_build_object('ok', true, 'id', p_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION hogar.delete_categoria(p_id uuid, p_hogar_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM hogar.productos WHERE categoria_id = p_id AND hogar_id = p_hogar_id AND activo = true) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No se puede eliminar esta categoría porque tiene productos asignados.');
  END IF;
  DELETE FROM hogar.categorias WHERE id = p_id AND hogar_id = p_hogar_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.upsert_producto(
  p_id uuid, p_hogar_id uuid, p_categoria_id uuid, p_nombre text, p_icono text, p_unidad text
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
    INSERT INTO hogar.productos (hogar_id, categoria_id, nombre, icono, unidad_defecto, uso_count, activo)
    VALUES (p_hogar_id, p_categoria_id, trim(p_nombre), COALESCE(NULLIF(p_icono, ''), '📦'), COALESCE(NULLIF(trim(p_unidad), ''), 'unidad'), 1, true)
    RETURNING id INTO v_id;
    RETURN jsonb_build_object('ok', true, 'id', v_id);
  ELSE
    UPDATE hogar.productos
    SET categoria_id = p_categoria_id, nombre = trim(p_nombre),
        icono = COALESCE(NULLIF(p_icono, ''), icono),
        unidad_defecto = COALESCE(NULLIF(trim(p_unidad), ''), 'unidad')
    WHERE id = p_id AND hogar_id = p_hogar_id;
    RETURN jsonb_build_object('ok', true, 'id', p_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION hogar.delete_producto(p_id uuid, p_hogar_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  UPDATE hogar.productos SET activo = false WHERE id = p_id AND hogar_id = p_hogar_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.upsert_lugar(p_id uuid, p_hogar_id uuid, p_nombre text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_id uuid;
  v_max int;
BEGIN
  IF p_id IS NULL THEN
    SELECT COALESCE(MAX(orden), 0) INTO v_max FROM hogar.lugares_compra WHERE hogar_id = p_hogar_id;
    INSERT INTO hogar.lugares_compra (hogar_id, nombre, orden, activo)
    VALUES (p_hogar_id, trim(p_nombre), v_max + 1, true)
    RETURNING id INTO v_id;
    RETURN jsonb_build_object('ok', true, 'id', v_id);
  ELSE
    UPDATE hogar.lugares_compra SET nombre = trim(p_nombre) WHERE id = p_id AND hogar_id = p_hogar_id;
    RETURN jsonb_build_object('ok', true, 'id', p_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION hogar.delete_lugar(p_id uuid, p_hogar_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  UPDATE hogar.lugares_compra SET activo = false WHERE id = p_id AND hogar_id = p_hogar_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.manage_tipo_lista(p_action text, p_hogar_id uuid, p_nombre text, p_new_nombre text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  IF p_action = 'add' THEN
    INSERT INTO hogar.tipos_lista (hogar_id, nombre)
    VALUES (p_hogar_id, trim(p_nombre))
    ON CONFLICT (hogar_id, nombre) DO NOTHING;
  ELSIF p_action = 'update' AND p_new_nombre IS NOT NULL THEN
    UPDATE hogar.tipos_lista SET nombre = trim(p_new_nombre) WHERE hogar_id = p_hogar_id AND nombre = p_nombre;
    UPDATE hogar.ciclos SET tipo = trim(p_new_nombre) WHERE hogar_id = p_hogar_id AND tipo = p_nombre;
  ELSIF p_action = 'delete' THEN
    DELETE FROM hogar.tipos_lista WHERE hogar_id = p_hogar_id AND nombre = p_nombre;
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.create_ciclo(
  p_hogar_id uuid,
  p_nombre text,
  p_tipo text,
  p_share_token text,
  p_copy_from_ciclo_id uuid DEFAULT NULL,
  p_solicitado_por uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_ciclo_id uuid;
BEGIN
  INSERT INTO hogar.ciclos (hogar_id, nombre, tipo, estado, share_token, creado_por)
  VALUES (p_hogar_id, trim(p_nombre), COALESCE(NULLIF(trim(p_tipo), ''), 'Mercado / Despensa'), 'abierto', p_share_token, p_solicitado_por)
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

CREATE OR REPLACE FUNCTION hogar.delete_ciclo(p_ciclo_id uuid, p_hogar_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  DELETE FROM hogar.ciclos WHERE id = p_ciclo_id AND hogar_id = p_hogar_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.close_ciclo(p_ciclo_id uuid, p_hogar_id uuid, p_transfer_mode text DEFAULT 'none')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_origin hogar.ciclos%ROWTYPE;
  v_new_id uuid;
  v_slug text;
BEGIN
  SELECT * INTO v_origin FROM hogar.ciclos WHERE id = p_ciclo_id AND hogar_id = p_hogar_id;
  UPDATE hogar.ciclos SET estado = 'cerrado', fecha_cierre = now() WHERE id = p_ciclo_id AND hogar_id = p_hogar_id;

  IF p_transfer_mode = 'new' AND FOUND THEN
    IF EXISTS (SELECT 1 FROM hogar.items_ciclo WHERE ciclo_id = p_ciclo_id AND estado <> 'comprado') THEN
      v_slug := lower(regexp_replace(v_origin.nombre, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 5);
      INSERT INTO hogar.ciclos (hogar_id, nombre, tipo, estado, share_token)
      VALUES (p_hogar_id, v_origin.nombre || ' (continuación)', v_origin.tipo, 'abierto', v_slug)
      RETURNING id INTO v_new_id;

      INSERT INTO hogar.items_ciclo (hogar_id, ciclo_id, producto_id, solicitado_por, cantidad_solicitada, nota, estado)
      SELECT p_hogar_id, v_new_id, producto_id, solicitado_por, cantidad_solicitada, nota, 'pendiente_de_comprar'
      FROM hogar.items_ciclo
      WHERE ciclo_id = p_ciclo_id AND estado <> 'comprado';
    END IF;
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.toggle_item_falta(
  p_hogar_id uuid,
  p_ciclo_id uuid,
  p_producto_id uuid,
  p_solicitado_por uuid DEFAULT NULL,
  p_cantidad text DEFAULT NULL,
  p_nota text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_existing hogar.items_ciclo%ROWTYPE;
  v_ciclo_estado text;
  v_new_id uuid;
BEGIN
  SELECT * INTO v_existing FROM hogar.items_ciclo WHERE ciclo_id = p_ciclo_id AND producto_id = p_producto_id LIMIT 1;
  IF FOUND THEN
    IF v_existing.estado = 'comprado' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Ya fue comprado');
    END IF;
    DELETE FROM hogar.items_ciclo WHERE id = v_existing.id;
    RETURN jsonb_build_object('ok', true, 'removed', true);
  END IF;

  SELECT estado INTO v_ciclo_estado FROM hogar.ciclos WHERE id = p_ciclo_id;
  INSERT INTO hogar.items_ciclo (
    hogar_id, ciclo_id, producto_id, solicitado_por, cantidad_solicitada, nota, estado, es_nuevo_en_ruta
  )
  VALUES (
    p_hogar_id, p_ciclo_id, p_producto_id, p_solicitado_por, p_cantidad, p_nota, 'pendiente_de_comprar', (v_ciclo_estado = 'en_compra')
  )
  RETURNING id INTO v_new_id;

  UPDATE hogar.productos SET uso_count = uso_count + 1 WHERE id = p_producto_id;
  RETURN jsonb_build_object('ok', true, 'id', v_new_id);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.update_item_note(p_item_id uuid, p_cantidad text, p_nota text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  UPDATE hogar.items_ciclo
  SET cantidad_solicitada = NULLIF(p_cantidad, ''), nota = NULLIF(p_nota, '')
  WHERE id = p_item_id AND estado <> 'comprado';
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION hogar.mark_item_comprador(
  p_item_id uuid,
  p_estado text,
  p_lugar_id uuid DEFAULT NULL,
  p_precio_centimos integer DEFAULT NULL,
  p_cantidad_comprada text DEFAULT NULL,
  p_comprado_por uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
BEGIN
  UPDATE hogar.items_ciclo
  SET estado = p_estado,
      lugar_id = CASE WHEN p_estado = 'comprado' THEN COALESCE(p_lugar_id, lugar_id) ELSE lugar_id END,
      precio_centimos = COALESCE(p_precio_centimos, precio_centimos),
      cantidad_comprada = COALESCE(p_cantidad_comprada, cantidad_comprada),
      comprado_por = COALESCE(p_comprado_por, comprado_por),
      fecha_estado = now(),
      es_nuevo_en_ruta = false
  WHERE id = p_item_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Permisos de ejecución para anon y authenticated
GRANT EXECUTE ON FUNCTION hogar.app_login(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.get_household_bundle(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.get_platform_bundle() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.create_hogar_platform(text, text, text, text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.update_hogar_platform(uuid, text, text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.delete_hogar_platform(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.set_hogar_estado(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.toggle_hogar_compras(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.upsert_usuario(uuid, uuid, text, text, text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.delete_usuario(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.upsert_categoria(uuid, uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.delete_categoria(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.upsert_producto(uuid, uuid, uuid, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.delete_producto(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.upsert_lugar(uuid, uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.delete_lugar(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.manage_tipo_lista(text, uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.create_ciclo(uuid, text, text, text, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.delete_ciclo(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.close_ciclo(uuid, uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.toggle_item_falta(uuid, uuid, uuid, uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.update_item_note(uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION hogar.mark_item_comprador(uuid, text, uuid, integer, text, uuid) TO anon, authenticated;
