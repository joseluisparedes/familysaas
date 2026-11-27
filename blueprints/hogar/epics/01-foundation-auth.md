# Epic 01: Base, Esquema `hogar` y Módulo 0 (Autenticación y Roles)

## Stack del proyecto (resumen)
- **Frontend:** Vite 8.3.8 + React 19.3.1 + TypeScript 7.0.2 + Tailwind CSS 4.3.5 + `vite-plugin-pwa` 2.0.0 (`HashRouter` para GitHub Pages)
- **Backend / DB:** Supabase (`gftvhbhckrzkgpchnfjm`) con esquema dedicado `hogar` + RLS estricto por `hogar_id` + Edge Functions (Deno)
- **Calidad:** Biome 2.6.9, Vitest 5.1.2, Playwright 1.65.1

## Subárbol relevante
```
src/
├── styles/tokens.css
├── lib/supabase.ts
├── components/layout/AppShell.tsx
└── features/
    ├── auth/
    └── users/
supabase/
├── migrations/
├── seed/catalogo_base_pe.sql
└── functions/manage-household-user/index.ts
```

## Tareas

### E1-T1 — Inicializar PWA React, tokens de diseño y App Shell
- **Checkpoint:** `step-01-scaffold-pwa`
- **Archivos:** `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles/tokens.css`, `src/components/layout/AppShell.tsx`, `tests/e2e/smoke.spec.ts`
- **Criterios de aceptación:**
  - WHEN `npm run build` se ejecuta THE SYSTEM SHALL generar `dist/index.html` y `dist/sw.js` sin errores de TypeScript.
  - WHEN `npm run lint` se ejecuta THE SYSTEM SHALL salir con código 0 incluyendo `@theme` de Tailwind v4.
  - WHEN Playwright renderiza `/` en 1440x900 y 390x844 THE SYSTEM SHALL cumplir `scrollWidth <= clientWidth` y cero errores de consola.
- **Verify:** `npm run typecheck && npm run lint && npm run build`

### E1-T2 — Crear esquema Postgres `hogar`, políticas RLS y seed peruano
- **Checkpoint:** `step-02-schema-rls`
- **Dependencias:** `E1-T1`
- **Archivos:** `supabase/migrations/202611250001_hogar_schema.sql`, `supabase/migrations/202611250002_hogar_rls.sql`, `supabase/seed/catalogo_base_pe.sql`, `src/lib/supabase.ts`, `tests/unit/schema-sql.test.ts`
- **Criterios de aceptación:**
  - WHEN se aplica la migración inicial THE SYSTEM SHALL crear todas las tablas en el esquema `hogar` con RLS habilitado (`relrowsecurity = true`).
  - WHEN un usuario del Hogar A consulta `hogar.productos` o `hogar.ciclos` del Hogar B THE SYSTEM SHALL devolver 0 filas.
  - WHEN se crea un hogar nuevo THE SYSTEM SHALL copiar el catálogo base peruano y categorías iniciales al hogar.
- **Verify:** `npm run test -- tests/unit/schema-sql.test.ts`

### E1-T3 — Implementar Módulo 0 Login (Hogar+Usuario), sesión 30d y 2FA
- **Checkpoint:** `step-03-auth-login`
- **Dependencias:** `E1-T2`
- **Archivos:** `src/features/auth/LoginPage.tsx`, `src/features/auth/PlatformLoginPage.tsx`, `src/features/auth/AuthContext.tsx`, `src/features/auth/ProtectedRoute.tsx`, `tests/unit/auth.test.ts`
- **Criterios de aceptación:**
  - WHEN un usuario anónimo navega a una ruta protegida THE SYSTEM SHALL redirigir a `#/login`.
  - WHEN un usuario del hogar ingresa código de hogar, usuario y contraseña válidos THE SYSTEM SHALL iniciar sesión persistente y cargar su rol.
  - WHEN un Super Admin inicia sesión THE SYSTEM SHALL exigir verificación MFA TOTP antes de habilitar `#/platform`.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/auth.test.ts`

### E1-T4 — Implementar gestión de usuarios del hogar y Edge Function
- **Checkpoint:** `step-04-gestion-usuarios`
- **Dependencias:** `E1-T3`
- **Archivos:** `supabase/functions/manage-household-user/index.ts`, `src/features/users/UsersPage.tsx`, `src/features/users/UserFormModal.tsx`, `tests/unit/users.test.ts`
- **Criterios de aceptación:**
  - WHEN el Propietario crea un usuario Solicitante o Comprador THE SYSTEM SHALL invocar la Edge Function sin cerrar la sesión del Propietario.
  - WHEN el Propietario intenta desactivar al único Propietario activo THE SYSTEM SHALL rechazar la operación con error de validación (RF-0.11).
  - WHEN un usuario cambia su propia contraseña THE SYSTEM SHALL actualizar su credencial en Supabase Auth.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/users.test.ts`
