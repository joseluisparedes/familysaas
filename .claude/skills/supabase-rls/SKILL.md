---
name: supabase-rls
description: Verificar migraciones del esquema hogar, políticas RLS y aislamiento entre hogares en Supabase.
---

# Verificación de Esquema `hogar` y RLS

1. Confirmar que el esquema `hogar` está expuesto en Supabase API (`pgrst.db_schemas` o Dashboard > Settings > API > Exposed schemas).
2. Verificar que todas las tablas en `hogar` tienen `relrowsecurity = true`.
3. Ejecutar pruebas de aislamiento: Hogar A recibe 0 filas / error al intentar leer o mutar registros de Hogar B.
