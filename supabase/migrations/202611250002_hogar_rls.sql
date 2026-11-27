-- Funciones auxiliares de tenencia y RLS estricto para esquema hogar

CREATE OR REPLACE FUNCTION hogar.current_hogar_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT hogar_id FROM hogar.usuarios WHERE id = auth.uid() AND activo = true LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION hogar.current_rol()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT rol FROM hogar.usuarios WHERE id = auth.uid() AND activo = true LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION hogar.is_hogar_active(target_hogar uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM hogar.hogares
    WHERE id = target_hogar AND estado IN ('prueba', 'activo')
  );
$$;

CREATE OR REPLACE FUNCTION hogar.has_module_access(target_hogar uuid, mod_code text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(
    (SELECT hm.habilitado
     FROM hogar.hogar_modulos hm
     JOIN hogar.modulos m ON m.id = hm.modulo_id
     WHERE hm.hogar_id = target_hogar AND m.codigo = mod_code),
    EXISTS (
      SELECT 1
      FROM hogar.suscripciones s
      JOIN hogar.plan_modulos pm ON pm.plan_id = s.plan_id
      JOIN hogar.modulos m ON m.id = pm.modulo_id
      WHERE s.hogar_id = target_hogar AND m.codigo = mod_code
    )
  );
$$;

CREATE OR REPLACE FUNCTION hogar.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM hogar.platform_admins
    WHERE id = auth.uid() AND activo = true
  );
$$;

CREATE OR REPLACE FUNCTION hogar.resolve_login_email(p_codigo_hogar text, p_usuario text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT lower(u.usuario) || '@' || h.id::text || '.hogar.internal'
  FROM hogar.usuarios u
  JOIN hogar.hogares h ON h.id = u.hogar_id
  WHERE lower(h.codigo) = lower(trim(p_codigo_hogar))
    AND lower(u.usuario) = lower(trim(p_usuario))
    AND u.activo = true
    AND h.estado IN ('prueba', 'activo')
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION hogar.resolve_login_email(text, text) TO anon, authenticated;

-- Activar RLS en todas las tablas del esquema hogar
ALTER TABLE hogar.modulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.planes ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.plan_modulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.hogares ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.hogar_modulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.suscripciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.auditoria_plataforma ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.lugares_compra ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.ciclos ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.items_ciclo ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.sesiones_compra ENABLE ROW LEVEL SECURITY;
ALTER TABLE hogar.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Políticas de Plataforma (Módulo P)
CREATE POLICY p_modulos_read ON hogar.modulos FOR SELECT TO authenticated USING (true);
CREATE POLICY p_planes_read ON hogar.planes FOR SELECT TO authenticated USING (true);
CREATE POLICY p_plan_modulos_read ON hogar.plan_modulos FOR SELECT TO authenticated USING (true);

CREATE POLICY p_hogares_select ON hogar.hogares FOR SELECT TO authenticated
  USING (id = hogar.current_hogar_id() OR hogar.is_platform_admin());

CREATE POLICY p_hogar_modulos_select ON hogar.hogar_modulos FOR SELECT TO authenticated
  USING (hogar_id = hogar.current_hogar_id() OR hogar.is_platform_admin());

CREATE POLICY p_suscripciones_select ON hogar.suscripciones FOR SELECT TO authenticated
  USING (hogar_id = hogar.current_hogar_id() OR hogar.is_platform_admin());

CREATE POLICY p_pagos_select ON hogar.pagos FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM hogar.platform_admins pa
      WHERE pa.id = auth.uid() AND pa.activo = true AND pa.perfil = 'super_admin'
    )
  );

CREATE POLICY p_auditoria_select ON hogar.auditoria_plataforma FOR SELECT TO authenticated
  USING (hogar.is_platform_admin());

-- Políticas de Módulo 0 (Usuarios)
CREATE POLICY p_usuarios_select ON hogar.usuarios FOR SELECT TO authenticated
  USING (hogar_id = hogar.current_hogar_id());

CREATE POLICY p_usuarios_update_self_or_owner ON hogar.usuarios FOR UPDATE TO authenticated
  USING (
    hogar_id = hogar.current_hogar_id()
    AND (id = auth.uid() OR hogar.current_rol() = 'propietario')
  );

-- Políticas de Módulo 1 (Aislamiento estricto por hogar_id + hogar activo + módulo compras habilitado)
-- Super Admin NO tiene política SELECT aquí (RF-P.6)
CREATE POLICY p_categorias_all ON hogar.categorias FOR ALL TO authenticated
  USING (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
  )
  WITH CHECK (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
    AND hogar.current_rol() = 'propietario'
  );

CREATE POLICY p_productos_select ON hogar.productos FOR SELECT TO authenticated
  USING (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
  );

CREATE POLICY p_productos_insert ON hogar.productos FOR INSERT TO authenticated
  WITH CHECK (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
  );

CREATE POLICY p_productos_update ON hogar.productos FOR UPDATE TO authenticated
  USING (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.current_rol() = 'propietario'
  );

CREATE POLICY p_lugares_all ON hogar.lugares_compra FOR ALL TO authenticated
  USING (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
  )
  WITH CHECK (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.current_rol() = 'propietario'
  );

CREATE POLICY p_ciclos_all ON hogar.ciclos FOR ALL TO authenticated
  USING (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
  )
  WITH CHECK (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
    AND hogar.current_rol() IN ('propietario', 'comprador')
  );

CREATE POLICY p_items_ciclo_all ON hogar.items_ciclo FOR ALL TO authenticated
  USING (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
  )
  WITH CHECK (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
  );

CREATE POLICY p_sesiones_all ON hogar.sesiones_compra FOR ALL TO authenticated
  USING (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.has_module_access(hogar_id, 'compras')
  )
  WITH CHECK (
    hogar_id = hogar.current_hogar_id()
    AND hogar.is_hogar_active(hogar_id)
    AND hogar.current_rol() IN ('propietario', 'comprador')
  );

CREATE POLICY p_push_own ON hogar.push_subscriptions FOR ALL TO authenticated
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid() AND hogar_id = hogar.current_hogar_id());
