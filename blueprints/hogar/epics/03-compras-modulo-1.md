# Epic 03: Módulo 1 — Gestión de Compras por Ciclos (PWA Mobile-First)

## Stack del proyecto (resumen)
- **Frontend:** React 19.3.1 + TanStack Query 5.108.4 + `idb` 8.0.4 (cola offline) + `jspdf` 4.2.1
- **Realtime & Push:** Supabase Realtime (`hogar.items_ciclo`) + Web Push VAPID (`send-push-notification`)
- **UI/Motion:** Diseño táctil 1 mano (`48px+`), feedback `:active` `scale(0.97)` 120ms, cero animaciones en toques frecuentes.

## Subárbol relevante
```
src/
├── lib/
│   ├── duplicateCheck.ts
│   ├── offlineQueue.ts
│   └── exportCycle.ts
├── hooks/
│   ├── useRealtimeCycle.ts
│   └── usePushNotifications.ts
└── features/
    ├── catalog/
    ├── cycles/
    ├── solicitante/
    └── comprador/
```

## Tareas

### E3-T1 — Implementar catálogo, categorías, lugares y detector de duplicados
- **Checkpoint:** `step-09-catalogo-lugares`
- **Dependencias:** `E1-T4`, `E2-T2`
- **Archivos:** `src/features/catalog/CatalogPage.tsx`, `src/features/catalog/AddProductModal.tsx`, `src/features/catalog/CategoriesPlacesPage.tsx`, `src/lib/duplicateCheck.ts`, `tests/unit/catalog.test.ts`
- **Criterios de aceptación:**
  - WHEN el Solicitante escribe un producto similar a uno existente (ej. 'papa amarilla') THE SYSTEM SHALL mostrar alerta de posible duplicado antes de guardar.
  - WHEN el Propietario ordena categorías o lugares de compra THE SYSTEM SHALL persistir `orden` y reflejarlo en las pantallas.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/catalog.test.ts`

### E3-T2 — Implementar ciclos de compra, recurrencia, traslado e historial
- **Checkpoint:** `step-10-ciclos-historial`
- **Dependencias:** `E3-T1`
- **Archivos:** `src/features/cycles/CyclesPage.tsx`, `src/features/cycles/CreateCycleModal.tsx`, `src/features/cycles/CycleHistoryDetailPage.tsx`, `tests/unit/cycles.test.ts`
- **Criterios de aceptación:**
  - WHEN el Comprador cierra un ciclo con ítems pendientes o no encontrados THE SYSTEM SHALL ofrecer trasladarlos a otro ciclo abierto o crear uno nuevo.
  - WHEN se crea un ciclo copiando uno anterior THE SYSTEM SHALL duplicar los productos base del ciclo origen en estado `pendiente_de_comprar`.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/cycles.test.ts`

### E3-T3 — Construir pantalla Solicitante '¿Qué falta?' de un toque
- **Checkpoint:** `step-11-pantalla-solicitante`
- **Dependencias:** `E3-T2`
- **Archivos:** `src/features/solicitante/QueFaltaPage.tsx`, `src/features/solicitante/ProductGridCard.tsx`, `src/features/solicitante/ItemNotePopover.tsx`, `tests/unit/solicitante.test.ts`
- **Criterios de aceptación:**
  - WHEN la ayudante toca una tarjeta de producto THE SYSTEM SHALL alternar su pedido en el ciclo abierto con un solo toque y actualizar 'Has pedido N productos'.
  - WHEN un ítem ya está marcado como `comprado` THE SYSTEM SHALL impedir que el Solicitante lo elimine o modifique (RF-1.21).
- **Verify:** `npm run typecheck && npm run test -- tests/unit/solicitante.test.ts`

### E3-T4 — Construir pantalla Comprador, recorrido por lugares y resumen
- **Checkpoint:** `step-12-pantalla-comprador`
- **Dependencias:** `E3-T2`
- **Archivos:** `src/features/comprador/CompraEnRutaPage.tsx`, `src/features/comprador/PlaceSelectorSheet.tsx`, `src/features/comprador/PriceQuantitySheet.tsx`, `src/features/comprador/CloseRoundSummaryModal.tsx`, `tests/unit/comprador.test.ts`
- **Criterios de aceptación:**
  - WHEN el Comprador pulsa 'Estoy en...' y elige un lugar THE SYSTEM SHALL pasar el ciclo a `en_compra` y registrar `lugar_id` automáticamente al marcar `comprado`.
  - WHEN el Comprador activa la vista 'Lo que falta por comprar' THE SYSTEM SHALL filtrar todos los ítems cuyo estado != `comprado`.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/comprador.test.ts`

### E3-T5 — Agregar Supabase Realtime y cola offline IndexedDB
- **Checkpoint:** `step-13-realtime-offline`
- **Dependencias:** `E3-T3`, `E3-T4`
- **Archivos:** `src/lib/offlineQueue.ts`, `src/hooks/useRealtimeCycle.ts`, `src/components/SyncStatusBadge.tsx`, `tests/unit/offline-queue.test.ts`
- **Criterios de aceptación:**
  - WHEN el Comprador marca estados sin conexión THE SYSTEM SHALL encolar las mutaciones en IndexedDB y sincronizarlas al recuperar señal.
  - WHEN el Solicitante agrega un producto durante `en_compra` THE SYSTEM SHALL reflejarlo y resaltarlo en la lista del Comprador vía Realtime.
- **Verify:** `npm run typecheck && npm run test -- tests/unit/offline-queue.test.ts`

### E3-T6 — Implementar Push PWA, exportar PDF/WhatsApp y E2E Playwright
- **Checkpoint:** `step-14-push-export-e2e`
- **Dependencias:** `E3-T5`
- **Archivos:** `supabase/functions/send-push-notification/index.ts`, `src/lib/exportCycle.ts`, `src/hooks/usePushNotifications.ts`, `tests/e2e/hogar-flows.spec.ts`
- **Criterios de aceptación:**
  - WHEN el usuario pulsa compartir ciclo THE SYSTEM SHALL generar texto formateado para WhatsApp y archivo PDF descargable.
  - WHEN se ejecuta `npm run test:e2e` THE SYSTEM SHALL validar flujos críticos en 1440x900 y 390x844 sin solapamientos ni errores de consola.
- **Verify:** `npm run lint && npm run typecheck && npm run test && npm run build && npm run test:e2e`
