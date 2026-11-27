# Blueprint: Sistema Familiar "Hogar" (SaaS)

> **Modo de emisión:** Bundle (`./blueprints/hogar/`) — 14 pasos en §9 (≥ 12), organizado en 3 épicas (`01-foundation-auth`, `02-platform-modulo-p`, `03-compras-modulo-1`) y `tasks.json`.

---

## 1. Project Overview & Non-Goals

**Hogar** es un aplicativo SaaS **multi-hogar** (multi-tenant) *mobile-first* (PWA instalable en Android e iOS) en español (Perú) y moneda base soles (`PEN`), diseñado para que cada familia gestione sus compras por ciclos y, en futuras versiones, otras áreas del hogar.

- **Módulo 0 (Autenticación, Usuarios y Roles):** Login con `Código de Hogar + Usuario + Contraseña` (sesión persistente de 30 días), roles por hogar (`Propietario`, `Comprador`, `Solicitante`), gestión de usuarios sin eliminación física y bloqueo por intentos fallidos.
- **Módulo 1 (Gestión de Compras por Ciclos):** Catálogo propio por hogar con carga base peruana, detección de duplicados, pantalla de 1 toque "¿Qué falta?" para la ayudante, recorrido del comprador por lugares (`Macro`, `Mercado`, etc.) con actualización en tiempo real, modo *offline* (cola IndexedDB), notificaciones push PWA, historial y exportación a PDF / WhatsApp.
- **Módulo P (Administración de la Plataforma SaaS):** Panel separado (`#/platform`) para el Super Administrador (con 2FA TOTP obligatorio) y perfil Soporte: alta manual de hogares, planes, excepciones de módulos por hogar, registro de pagos manuales (Yape/Plin/Transferencia), suspensión automática por mora e indicadores globales con auditoría.

### Non-Goals explícitos (fuera de alcance en v1)
1. **Registro autoservicio y pasarela de cobro automática:** En v1 el Super Admin crea hogares y registra pagos manualmente; la tabla `suscripciones` deja listos los campos para conectar cobro automático en v2 sin rediseño.
2. **Comparación automática de precios entre tiendas** ni sugerencias automáticas de reposición.
3. **Integración con tiendas en línea** o pagos dentro de la app.
4. **Módulos futuros del hogar** (finanzas, tareas, menús): solo se habilita la arquitectura modular (`hogar.modulos`, `hogar.plan_modulos`, `hogar.hogar_modulos`).

---

## 2. Tech Stack

| Capa | Elección | Versión verificada | Justificación |
|---|---|---|---|
| **Runtime** | Node.js + npm | `v22.18.0` / `10.9.3` | Instalado en el entorno; `pnpm` no está disponible en PATH. |
| **Bundler / PWA** | Vite + `vite-plugin-pwa` | `8.3.8` / `2.0.0` | Salida 100% estática para **GitHub Pages** (HTTPS) con Service Worker y soporte offline en Android/iOS. |
| **UI Framework** | React + React DOM + TypeScript | `19.3.1` / `7.0.2` | Ecosistema estándar; tipado estricto compartido entre UI, esquemas Zod y Edge Functions. |
| **Routing** | `react-router-dom` (`HashRouter`) | `7.18.7` | Evita errores 404 en GitHub Pages al recargar rutas profundas. |
| **Estilos** | Tailwind CSS + `@tailwindcss/vite` | `4.3.5` | Tokens CSS-first (`@theme`), botones táctiles grandes y cero CSS-in-JS en runtime. |
| **Estado servidor** | `@tanstack/react-query` | `5.108.4` | Caché optimista, invalidación por ciclo/hogar y reintentos ante red móvil débil. |
| **Offline Queue** | `idb` | `8.0.4` | Cola persistente en IndexedDB para mutaciones del Comprador sin señal (RNF-3). |
| **BaaS / DB / Auth** | Supabase (`@supabase/supabase-js`) | `2.119.2` | Postgres en esquema dedicado `hogar` en proyecto `gftvhbhckrzkgpchnfjm`, RLS, Auth + MFA TOTP, Realtime y Edge Functions. |
| **Validación / Iconos / PDF** | `zod` · `lucide-react` · `jspdf` | `4.6.7` · `1.80.0` · `4.2.1` | Validación de formularios/API, iconografía ligera y exportación PDF cliente (RF-1.37). |
| **Lint / Tests** | `@biomejs/biome` · `vitest` · `@playwright/test` | `2.6.9` · `5.1.2` · `1.65.1` | Linter/formatter único (con `tailwindDirectives: true`) + unit tests + E2E 1440px/390px. |

*Compatibilidad:* Verificado contra `knowledge/stack-compatibility.md` — ninguna combinación incompatible aplica.

---

## 3. Directory Structure

```
d:\ProyectosJLPH\Famil-IA\
├── blueprints/hogar/                # Artefacto de arquitectura (excluido de biome.json)
├── public/                          # Iconos PWA (192x192, 512x512, apple-touch-icon.png)
├── src/
│   ├── main.tsx                     # Entrada React + registro SW PWA
│   ├── App.tsx                      # HashRouter + QueryClientProvider + AuthProvider
│   ├── styles/tokens.css            # @theme Tailwind v4 + tokens de diseño y motion
│   ├── lib/
│   │   ├── supabase.ts              # Cliente Supabase configurado con db: { schema: "hogar" }
│   │   ├── offlineQueue.ts          # Cola IndexedDB para mutaciones offline del Comprador
│   │   ├── duplicateCheck.ts        # Detección de productos similares (RF-1.10)
│   │   └── exportCycle.ts           # Exportación PDF (jsPDF) y texto WhatsApp (RF-1.37)
│   ├── hooks/
│   │   ├── useModuleAccess.ts       # Verifica módulos habilitados por plan + excepciones
│   │   ├── useRealtimeCycle.ts      # Suscripción Supabase Realtime a items_ciclo
│   │   └── usePushNotifications.ts  # Suscripción Web Push VAPID + fallback in-app
│   ├── components/
│   │   ├── layout/AppShell.tsx      # Navegación mobile-first inferior + cabecera
│   │   └── SyncStatusBadge.tsx      # Indicador online/offline y pendientes de sincronizar
│   └── features/
│       ├── auth/                    # LoginPage (Hogar+Usuario), PlatformLoginPage (2FA), AuthContext
│       ├── users/                   # Gestión de usuarios del hogar (solo Propietario)
│       ├── catalog/                 # Catálogo, categorías, lugares de compra
│       ├── cycles/                  # Ciclos, recurrencia, traslado e historial
│       ├── solicitante/             # Pantalla "¿Qué falta?" (1 toque)
│       ├── comprador/               # Lista en ruta por lugares + resumen de cierre
│       └── platform/                # Módulo P: Hogares, Planes, Suscripciones, Auditoría
├── supabase/
│   ├── migrations/                  # DDL del esquema `hogar` y políticas RLS
│   ├── seed/catalogo_base_pe.sql    # Catálogo base peruano copiado a cada hogar nuevo
│   └── functions/                   # Edge Functions Deno (privilegios y Web Push)
└── tests/
    ├── unit/                        # Vitest unit tests
    └── e2e/                         # Playwright E2E (desktop 1440px + mobile 390px)
```

---

## 4. Data Model

Todas las tablas viven en el esquema dedicado **`hogar`** dentro de Supabase (`gftvhbhckrzkgpchnfjm`) con `ENABLE ROW LEVEL SECURITY`.

| Tabla | Columnas clave | Propósito |
|---|---|---|
| `hogar.modulos` | `id`, `codigo` (`compras`), `nombre`, `activo` | Catálogo de módulos SaaS (RF-P.7) |
| `hogar.planes` | `id`, `nombre`, `precio_centimos`, `periodicidad` (`mensual`\|`anual`), `max_usuarios`, `max_ciclos_activos` | Planes de suscripción |
| `hogar.plan_modulos` | `plan_id`, `modulo_id` | Módulos incluidos por plan |
| `hogar.hogares` | `id`, `codigo` (único), `nombre`, `moneda` (`PEN`), `estado` (`prueba`\|`activo`\|`suspendido`\|`cancelado`), `logo_url`, `created_at` | Tenant familiar |
| `hogar.hogar_modulos` | `hogar_id`, `modulo_id`, `habilitado` | Excepciones por hogar (RF-P.9) |
| `hogar.suscripciones` | `id`, `hogar_id`, `plan_id`, `inicio`, `vencimiento`, `estado_pago` (`al_dia`\|`vencido`), `dias_gracia` | Suscripción manual v1 |
| `hogar.pagos` | `id`, `suscripcion_id`, `fecha`, `monto_centimos`, `medio`, `nota` | Registro de pagos manuales |
| `hogar.platform_admins` | `id` (`auth.users.id`), `nombre`, `correo`, `perfil` (`super_admin`\|`soporte`), `activo` | Dueños/soporte SaaS (sin `hogar_id`) |
| `hogar.auditoria_plataforma` | `id`, `admin_id`, `accion`, `hogar_id`, `detalle_json`, `created_at` | Auditoría Módulo P (RF-P.20) |
| `hogar.usuarios` | `id` (`auth.users.id`), `hogar_id`, `nombre`, `usuario` (único por hogar), `rol` (`propietario`\|`comprador`\|`solicitante`), `activo`, `foto_url`, `debe_cambiar_clave` | Usuarios por hogar |
| `hogar.categorias` | `id`, `hogar_id`, `nombre`, `orden`, `icono` | Categorías ordenables |
| `hogar.productos` | `id`, `hogar_id`, `categoria_id`, `nombre`, `foto_url`, `icono`, `unidad_defecto`, `uso_count`, `creado_por`, `activo` | Catálogo propio |
| `hogar.lugares_compra` | `id`, `hogar_id`, `nombre`, `orden`, `activo` | Macro, Mercado, Plaza Vea, etc. |
| `hogar.ciclos` | `id`, `hogar_id`, `nombre`, `tipo`, `estado` (`abierto`\|`en_compra`\|`cerrado`), `fecha_estimada`, `notas`, `creado_por`, `fecha_cierre` | Ciclos de compra |
| `hogar.items_ciclo` | `id`, `hogar_id`, `ciclo_id`, `producto_id`, `solicitado_por`, `cantidad_solicitada`, `nota`, `estado` (`pendiente_de_comprar`\|`comprado`\|`no_encontrado`\|`pendiente`), `cantidad_comprada`, `precio_centimos`, `lugar_id`, `comprado_por`, `fecha_estado` | Pedidos por ciclo |
| `hogar.sesiones_compra` | `id`, `hogar_id`, `ciclo_id`, `comprador_id`, `lugar_id`, `inicio`, `fin` | Recorrido por lugares |
| `hogar.push_subscriptions` | `id`, `hogar_id`, `usuario_id`, `endpoint`, `p256dh`, `auth` | Suscripciones Web Push PWA |

---

## 5. API Design

- **Lecturas y escrituras estándar del hogar:** Directo vía `@supabase/supabase-js` (`db: { schema: "hogar" }`) protegidas por RLS (`hogar.current_hogar_id()`, `hogar.current_rol()` y verificación de hogar activo + módulo habilitado).
- **Edge Functions (`supabase/functions/`):**
  1. `manage-household-user`: Crea usuario en `auth.users` con email sintético `<usuario>@<hogar_id>.hogar.internal`, inserta en `hogar.usuarios`, resetea contraseña o activa/desactiva verificando `RF-0.11` (al menos un Propietario activo).
  2. `platform-admin`: Solo `super_admin` con AAL2 (2FA verificado). Crea hogares, asigna planes/excepciones, suspende/reactiva, clona el catálogo base peruano y registra en `auditoria_plataforma`.
  3. `check-overdue-households`: Job programado que detecta suscripciones vencidas > `dias_gracia` y suspende el hogar automáticamente (RF-P.14).
  4. `send-push-notification`: Envía Web Push VAPID a compradores/solicitantes según preferencias del ciclo.

---

## 6. Frontend Architecture

- **Shell Mobile-First (`AppShell`):** Navegación inferior fija de 3–4 accesos grandes en móvil (`¿Qué falta?`, `Comprar`, `Ciclos`, `Ajustes`) y barra lateral limpia en escritorio.
- **Offline-first para Comprador:** Las mutaciones de `items_ciclo` (marcar comprado/no encontrado/pendiente) pasan por `offlineQueue.ts` (IndexedDB); si `navigator.onLine` es falso, actualiza optimistamente la UI y sincroniza al reconectar.
- **Realtime:** `useRealtimeCycle` escucha `postgres_changes` en `hogar.items_ciclo` filtrado por `ciclo_id` y resalta ítems nuevos agregados mientras el ciclo está `en_compra` (RF-1.30).

---

## 7. Design System

Basado en `design-taste-frontend` + `emil-design-eng` para uso con una mano en celular y lectura rápida en el mercado:

- **Paleta ("Mercado & Despensa", alto contraste):**
  - Canvas: `#FAF8F5` · Superficie tarjeta: `#FFFFFF` · Borde sutil: `#E6E1D8`
  - Primario (acción/marca): `#1B5E3F` (verde botánico, contraste > 7:1 con `#FFFFFF`)
  - Acento "Falta" (1 toque): `#D95D24` (terracota cálido, fondo suave `#FFF3ED`)
  - Estados: `comprado` `#15803D` · `no_encontrado` `#B91C1C` · `pendiente` `#B45309`
  - Texto primario: `#1A1917` · Secundario: `#5C5852`
- **Tipografía:** `Plus Jakarta Sans` (títulos y nombres de producto), `Inter` (cuerpo y `tabular-nums` para precios `S/ 12.50`), `JetBrains Mono` (códigos de hogar).
- **Reglas táctiles y de movimiento (`emil-design-eng`):**
  - Mínimo táctil `48px × 48px`; tarjetas de producto ≥ `110px` de alto.
  - Feedback `:active`: `transform: scale(0.97)` en `120ms cubic-bezier(0.22, 1, 0.36, 1)`.
  - **Cero animaciones de entrada/salida** en el toque repetitivo de "¿Qué falta?" o marcado de compras para no frenar el ritmo del usuario.
  - Respeto estricto de `prefers-reduced-motion: reduce`.

---

## 8. Authentication & Authorization

- **Hogar (`#/login`):** El usuario ingresa `Código de Hogar` + `Usuario` + `Contraseña`. El cliente resuelve `<usuario>@<hogar_id>.hogar.internal` vía RPC pública segura `hogar.resolve_login_email(codigo_hogar, usuario)` y llama `supabase.auth.signInWithPassword`. Sesión persistente de 30 días en Supabase Auth.
- **Super Admin / Soporte (`#/platform/login`):** Correo + contraseña + **MFA TOTP obligatorio** (`supabase.auth.mfa.verify` → `aal2`).
- **RLS obligatorio:** Toda política valida `auth.uid()` + `hogar_id = hogar.current_hogar_id()` + `hogares.estado IN ('prueba', 'activo')`. El Super Admin tiene políticas explícitas de **denegación** sobre `ciclos`, `items_ciclo` y `productos`.

---

## 9. BUILD ORDER

1. **Step 1 (`E1-T1` — `step-01-scaffold-pwa`):** Inicializar PWA React, tokens de diseño (`src/styles/tokens.css`), `AppShell.tsx` y prueba smoke E2E.
   - *Acceptance:* WHEN `npm run build` runs THE SYSTEM SHALL emit `dist/index.html` and `dist/sw.js` with zero TS errors; WHEN `npm run lint` runs THE SYSTEM SHALL exit 0.
   - *Verify:* `npm run typecheck && npm run lint && npm run build`
2. **Step 2 (`E1-T2` — `step-02-schema-rls`):** Crear migraciones del esquema `hogar`, políticas RLS, funciones de claims y seed del catálogo base peruano.
   - *Verify:* `npm run test -- tests/unit/schema-sql.test.ts`
3. **Step 3 (`E1-T3` — `step-03-auth-login`):** Implementar Login de Hogar (`Código + Usuario + Contraseña`), Login Super Admin con 2FA TOTP, `AuthContext` y rutas protegidas.
   - *Verify:* `npm run typecheck && npm run test -- tests/unit/auth.test.ts`
4. **Step 4 (`E1-T4` — `step-04-gestion-usuarios`):** Implementar Edge Function `manage-household-user` y UI de gestión de usuarios (solo Propietario, regla RF-0.11).
   - *Verify:* `npm run typecheck && npm run test -- tests/unit/users.test.ts`
5. **Step 5 (`E2-T1` — `step-05-platform-hogares`):** Construir Módulo P Panel Super Admin, alta de hogares con copia automática del catálogo base y suspensión/reactivación.
   - *Verify:* `npm run typecheck && npm run test -- tests/unit/platform-hogares.test.ts`
6. **Step 6 (`E2-T2` — `step-06-planes-modulos`):** Implementar planes, módulos, excepciones por hogar y bloqueo en menú + RLS.
   - *Verify:* `npm run typecheck && npm run test -- tests/unit/entitlements.test.ts`
7. **Step 7 (`E2-T3` — `step-07-pagos-mora`):** Implementar registro de pagos manuales (Yape/Plin/Transferencia) y Edge Function de suspensión por mora tras plazo de gracia.
   - *Verify:* `npm run typecheck && npm run test -- tests/unit/billing-manual.test.ts`
8. **Step 8 (`E2-T4` — `step-08-indicadores-auditoria`):** Construir dashboard de indicadores globales, auditoría y restricciones del perfil Soporte.
   - *Verify:* `npm run typecheck && npm run test -- tests/unit/platform-metrics.test.ts`
9. **Step 9 (`E3-T1` — `step-09-catalogo-lugares`):** Implementar catálogo propio, categorías/lugares ordenables, favoritos frecuentes y detección de duplicados.
   - *Verify:* `npm run typecheck && npm run test -- tests/unit/catalog.test.ts`
10. **Step 10 (`E3-T2` — `step-10-ciclos-historial`):** Implementar ciclos (Abierto/En compra/Cerrado), copia de ciclos recurrentes, traslado de pendientes e historial solo lectura.
    - *Verify:* `npm run typecheck && npm run test -- tests/unit/cycles.test.ts`
11. **Step 11 (`E3-T3` — `step-11-pantalla-solicitante`):** Construir pantalla "¿Qué falta?" de un toque, cantidad/nota opcional y bloqueo sobre ítems comprados.
    - *Verify:* `npm run typecheck && npm run test -- tests/unit/solicitante.test.ts`
12. **Step 12 (`E3-T4` — `step-12-pantalla-comprador`):** Construir pantalla Comprador, selector de lugar ("Estoy en..."), vista "Lo que falta por comprar", precio/cantidad opcional y resumen de cierre.
    - *Verify:* `npm run typecheck && npm run test -- tests/unit/comprador.test.ts`
13. **Step 13 (`E3-T5` — `step-13-realtime-offline`):** Integrar Supabase Realtime en `items_ciclo` y cola offline en IndexedDB (`idb`) con indicador de sincronización.
    - *Verify:* `npm run typecheck && npm run test -- tests/unit/offline-queue.test.ts`
14. **Step 14 (`E3-T6` — `step-14-push-export-e2e`):** Implementar notificaciones Web Push PWA + fallback in-app, exportar PDF / WhatsApp y suite E2E Playwright (1440px y 390px).
    - *Verify:* `npm run lint && npm run typecheck && npm run test && npm run build && npm run test:e2e`

---

## 10. Environment Setup (Bootstrap)

Este bloque es **idempotente** (puede ejecutarse dos veces seguidas sin errores) y no requiere prompts interactivos:

```powershell
# 1. Copiar configuración base desde workspace/ al proyecto raíz (seguro para re-ejecutar)
Copy-Item -Path "blueprints/hogar/workspace/*" -Destination "." -Recurse -Force
New-Item -ItemType Directory -Force -Path ".claude" | Out-Null
Copy-Item -Path "blueprints/hogar/workspace/.claude/*" -Destination ".claude" -Recurse -Force

# 2. Inicializar .env.local si no existe
if (-not (Test-Path ".env.local")) { Copy-Item ".env.example" ".env.local" }

# 3. Instalar dependencias y verificar toolchain
npm install
npm run lint
```

---

## 11. Dependencies (Provenance)

| Paquete | Versión | Registro / Fuente | Verificado |
|---|---|---|---|
| `vite` | `8.3.8` | `https://registry.npmjs.org/vite` | 2026-11-25 |
| `react` / `react-dom` | `19.3.1` | `https://registry.npmjs.org/react` | 2026-11-25 |
| `typescript` | `7.0.2` | `https://registry.npmjs.org/typescript` | 2026-11-25 |
| `vite-plugin-pwa` | `2.0.0` | `https://registry.npmjs.org/vite-plugin-pwa` | 2026-11-25 |
| `@supabase/supabase-js` | `2.119.2` | `https://registry.npmjs.org/@supabase/supabase-js` | 2026-11-25 |
| `tailwindcss` / `@tailwindcss/vite` | `4.3.5` | `https://registry.npmjs.org/tailwindcss` | 2026-11-25 |
| `@tanstack/react-query` | `5.108.4` | `https://registry.npmjs.org/@tanstack/react-query` | 2026-11-25 |
| `react-router-dom` | `7.18.7` | `https://registry.npmjs.org/react-router-dom` | 2026-11-25 |
| `zod` | `4.6.7` | `https://registry.npmjs.org/zod` | 2026-11-25 |
| `lucide-react` | `1.80.0` | `https://registry.npmjs.org/lucide-react` | 2026-11-25 |
| `@biomejs/biome` | `2.6.9` | `https://registry.npmjs.org/@biomejs/biome` | 2026-11-25 |
| `vitest` | `5.1.2` | `https://registry.npmjs.org/vitest` | 2026-11-25 |
| `@playwright/test` | `1.65.1` | `https://registry.npmjs.org/@playwright/test` | 2026-11-25 |
| `idb` | `8.0.4` | `https://registry.npmjs.org/idb` | 2026-11-25 |
| `jspdf` | `4.2.1` | `https://registry.npmjs.org/jspdf` | 2026-11-25 |

---

## 12. Deployment Strategy

- **Frontend PWA:** GitHub Actions compila `npm run build` con `VITE_BASE_PATH=/<repo>/` y publica `dist/` en **GitHub Pages** (HTTPS automático).
- **Base de datos y Edge Functions:** Desplegados en el proyecto Supabase **`gftvhbhckrzkgpchnfjm`**. En Dashboard > Settings > API > Exposed schemas se debe incluir **`hogar`**.

---

## 13. Testing Strategy

- **Unit (`vitest`):** Validación de SQL/RLS estático, detector de duplicados, cola offline IndexedDB, cálculos de suscripción/mora y exportador WhatsApp/PDF.
- **E2E (`playwright`):** Pruebas en `1440x900` (desktop) y `390x844` (mobile) verificando `scrollWidth <= clientWidth`, cero errores de consola y flujos críticos de Solicitante, Comprador y Módulo P.

---

## 14. Security & Secrets

- Aislamiento estricto por `hogar_id` vía RLS en Postgres (no solo en UI).
- Nunca exponer `SUPABASE_SERVICE_ROLE_KEY` ni `VAPID_PRIVATE_KEY` en el bundle estático de GitHub Pages; residen únicamente como secretos de Supabase Edge Functions.
- Bloqueo temporal ante intentos fallidos gestionado por Supabase Auth + rate limits en Edge Functions.

---

## 15. Accessibility

- Contraste mínimo WCAG AA (`4.5:1` texto normal, `3:1` controles grandes).
- Áreas táctiles ≥ `48px × 48px`, `aria-label` descriptivo en tarjetas de producto y soporte de navegación por teclado en escritorio.

---

## 16. Observability & Cost

- Auditoría inmutable en `hogar.auditoria_plataforma` para toda acción de Módulo P.
- Errores de sincronización offline visibles en `SyncStatusBadge` con botón de reintento manual.

---

## 17. Model Routing

- Tareas de UI/componentes y tests unitarios: modelo estándar/rápido.
- Migraciones SQL, RLS multi-tenant y Edge Functions de seguridad/Módulo P: modelo de mayor razonamiento.

---

## 18. Skills to Use During Build

- **`impeccable`** (`/impeccable init` al iniciar el proyecto en el chat y auditoría anti-slop al finalizar UI).
- **`design-taste-frontend`** (validación de dirección de arte antes de codificar pantallas).
- **`emil-design-eng`** (interacciones táctiles, `:active` scale, cero animaciones en toques frecuentes).
- **`cyber-neo`** (auditoría de seguridad previa al despliegue).
- **`all-deploy`** (verificación final y despliegue).

---

## 19. Agent Workspace

Todos los archivos de configuración listos para copiar están emitidos en `blueprints/hogar/workspace/`:
- `CLAUDE.md` y `AGENTS.md`
- `package.json`, `tsconfig.json`, `biome.json`, `vitest.config.ts`, `playwright.config.ts`, `vite.config.ts`, `.env.example`
- `.claude/settings.json`, `.claude/rules/hogar-tenancy.md`, `.claude/skills/supabase-rls/SKILL.md`

---

## 20. Acceptance Gate, Risks & Decision Log

### Risk Register (Gate B)
| Riesgo | Trigger | Mitigación | Paso |
|---|---|---|---|
| **404 en GitHub Pages** | Recarga en ruta profunda sin hash | `HashRouter` en `App.tsx` | Step 1 |
| **Esquema `hogar` no expuesto** | PostgREST rechaza consultas a `hogar.*` | `GRANT USAGE` en migración + exponer `hogar` en API Settings | Step 2 |
| **Conflictos offline** | Comprador marca offline mientras Solicitante edita | Bloqueo de edición cuando `estado = comprado` (RF-1.21) + cola idempotente por `item_id` | Step 13 |
| **Fuga de `service_role`** | Uso accidental en frontend estático | Solo en `supabase/functions/`; `.env.example` sin secretos | Step 4 |

### Decision Log
- **Hosting:** GitHub Pages (estático) → Vite + React SPA + Supabase Edge Functions en lugar de Next.js SSR.
- **Gestor de paquetes:** `npm` (verificado instalado `10.9.3`; `pnpm` ausente en PATH).
- **Esquema DB:** `hogar` separado de `public` en `gftvhbhckrzkgpchnfjm`.
