# Hogar — Sistema Familiar SaaS

PWA mobile-first multi-hogar (Módulo 0: Auth/Roles, Módulo 1: Compras por Ciclos, Módulo P: Administración SaaS) desplegada en GitHub Pages sobre Supabase (esquema dedicado `hogar`).

## Comandos principales

```bash
npm run dev          # Servidor local Vite
npm run typecheck    # Verificación TypeScript
npm run lint         # Biome check (excluye blueprints/ y dist/)
npm run lint:fix     # Biome format + lint fix
npm run test         # Vitest unit tests
npm run test:e2e     # Playwright (1440x900 desktop y 390x844 mobile)
npm run build        # tsc -b && vite build (salida estática en dist/)
```

## Límites de arquitectura (no negociables)

1. **Esquema `hogar` aislado:** Toda tabla vive en el esquema Postgres `hogar` dentro de `gftvhbhckrzkgpchnfjm`, nunca en `public`.
2. **Aislamiento multi-tenant:** Toda tabla operativa lleva `hogar_id` y RLS obligatorio usando `hogar.current_hogar_id()` + `hogar.current_rol()`. El Super Administrador (`Módulo P`) no puede leer `ciclos`, `items_ciclo` ni `productos` salvo modo soporte auditado.
3. **GitHub Pages estático:** Cero código de servidor Node/SSR en `src/`. Toda mutación privilegiada (crear usuarios sin cerrar sesión, alta de hogares, Web Push VAPID) va en `supabase/functions/`.
4. **Rutas SPA:** Usar `HashRouter` en `react-router-dom` para evitar 404 en recargas profundas en GitHub Pages.
5. **UI / Diseño:** Antes de crear pantallas, ejecutar `/impeccable init` y validar dirección de arte con `design-taste-frontend`; aplicar `emil-design-eng` (sin animaciones en toques repetitivos de "¿Qué falta?", `:active` scale 0.97); verificar con Playwright en `1440px` y `390px`.
6. **Idioma y moneda:** UI en español (Perú), moneda por defecto `PEN` (`S/`), formato numérico tabular.

## Flujo de construcción

- El plan completo vive en `blueprints/hogar/blueprint.md` y el DAG en `blueprints/hogar/tasks.json`.
- Ejecuta los pasos en orden respetando `dependencies` y etiqueta cada commit con el `checkpoint` correspondiente.
