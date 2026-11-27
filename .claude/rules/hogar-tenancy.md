---
paths:
  - "supabase/migrations/**"
  - "supabase/functions/**"
  - "src/lib/supabase*"
  - "src/features/**"
---

# Reglas de Tenencia y Esquema `hogar`

- El cliente Supabase debe inicializarse con `db: { schema: "hogar" }`.
- Nunca escribas queries sin RLS activo en la tabla destino.
- Toda tabla de Módulo 0 y Módulo 1 debe incluir `hogar_id uuid NOT NULL REFERENCES hogar.hogares(id)` (directo o vía `ciclo_id` / `suscripcion_id`) e índice sobre `hogar_id`.
- Los roles válidos dentro de un hogar son exactamente: `'propietario'`, `'comprador'`, `'solicitante'`.
- El `super_admin` y `soporte` pertenecen a `hogar.platform_admins` (sin `hogar_id`) y tienen bloqueado el acceso SELECT a `hogar.ciclos`, `hogar.items_ciclo` y `hogar.productos` salvo registro explícito en `hogar.auditoria_plataforma`.
