# Epic 02: Módulo P — Administración de la Plataforma SaaS

## Stack del proyecto (resumen)
- **Frontend:** Vite 8.3.8 + React 19.3.1 + TypeScript 7.0.2 + Tailwind CSS 4.3.5 (`#/platform/*`)
- **Backend / DB:** Supabase esquema `hogar` + Edge Functions (`platform-admin`, `check-overdue-households`)
- **Aislamiento:** Super Admin y Soporte nunca leen `ciclos`, `items_ciclo` ni `productos` salvo modo soporte auditado.

## Subárbol relevante
```
src/features/platform/
├── PlatformLayout.tsx
├── HogaresPage.tsx
├── CreateHogarModal.tsx
├── PlanesPage.tsx
├── HogarModulesDrawer.tsx
├── SuscripcionesPage.tsx
├── RegisterPaymentModal.tsx
├── DashboardPlatformPage.tsx
└── AuditoriaPage.tsx
supabase/functions/
├── platform-admin/index.ts
└── check-overdue-households/index.ts
```

## Tareas

### E2-T1 — Construir Módulo P Panel Super Admin y alta de hogares
- **Checkpoint:** `step-05-platform-hogares`
- **Dependencias:** `E1-T3`
- **Archivos:** `supabase/functions/platform-admin/index.ts`, `src/features/platform/PlatformLayout.tsx`, `src/features/platform/HogaresPage.tsx`, `src/features/platform/CreateHogarModal.tsx`, `tests/unit/platform-hogares.test.ts`
- **Criterios de aceptación:**
  - WHEN el Super Admin crea un hogar con Propietario y plan THE SYSTEM SHALL crear el hogar, suscripción, acceso inicial y catálogo base.
  - WHEN el Super Admin suspende o reactiva un hogar THE SYSTEM SHALL actualizar `estado` y registrar la acción en `auditoria_plataforma`.
  - WHEN un usuario de hogar intenta acceder a `#/platform` THE SYSTEM SHALL denegar acceso y redirigir a la app familiar.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/platform-hogares.test.ts`

### E2-T2 — Implementar planes, catálogo de módulos y excepciones por hogar
- **Checkpoint:** `step-06-planes-modulos`
- **Dependencias:** `E2-T1`
- **Archivos:** `src/features/platform/PlanesPage.tsx`, `src/features/platform/HogarModulesDrawer.tsx`, `src/hooks/useModuleAccess.ts`, `tests/unit/entitlements.test.ts`
- **Criterios de aceptación:**
  - WHEN el Super Admin desactiva el módulo Compras para el Hogar B THE SYSTEM SHALL ocultar el módulo del menú del Hogar B sin afectar al Hogar A.
  - WHEN el Hogar B intenta consultar endpoints de Compras con módulo desactivado THE SYSTEM SHALL rechazar la lectura/escritura por RLS.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/entitlements.test.ts`

### E2-T3 — Implementar suscripciones, pagos manuales y suspensión por mora
- **Checkpoint:** `step-07-pagos-mora`
- **Dependencias:** `E2-T1`
- **Archivos:** `supabase/functions/check-overdue-households/index.ts`, `src/features/platform/SuscripcionesPage.tsx`, `src/features/platform/RegisterPaymentModal.tsx`, `tests/unit/billing-manual.test.ts`
- **Criterios de aceptación:**
  - WHEN el Super Admin registra un pago manual (Yape/Plin/Transferencia) THE SYSTEM SHALL guardar el pago y actualizar `estado_pago = al_dia`.
  - WHEN una suscripción supera el plazo de gracia vencido THE SYSTEM SHALL marcar el hogar como `suspendido` mediante la Edge Function programada.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/billing-manual.test.ts`

### E2-T4 — Construir indicadores globales, auditoría y perfil Soporte
- **Checkpoint:** `step-08-indicadores-auditoria`
- **Dependencias:** `E2-T2`, `E2-T3`
- **Archivos:** `src/features/platform/DashboardPlatformPage.tsx`, `src/features/platform/AuditoriaPage.tsx`, `tests/unit/platform-metrics.test.ts`
- **Criterios de aceptación:**
  - WHEN se abre el dashboard de Módulo P THE SYSTEM SHALL mostrar conteo de hogares por estado, por plan, inactivos (30d) e ingresos del mes.
  - WHEN un usuario con perfil `soporte` accede a Módulo P THE SYSTEM SHALL ocultar el módulo de cobros y bloquear mutaciones.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/platform-metrics.test.ts`
