# POS_CONTEXT — Kiosco Termas

Referencia técnica y funcional verificada contra el código fuente real del repositorio (`React 19 + TypeScript + Vite + Tailwind CSS v4 + Zustand + IndexedDB/Dexie`).

---

## 1. Arquitectura y Capas

| Capa | Archivo(s) clave | Responsabilidad |
| :--- | :--- | :--- |
| **Modelos** | `src/types/pos.ts` | Tipos estrictos de catálogo, carrito, ventas, comprobantes, turnos de caja, QR, llamadores e impresión. |
| **Datos semilla** | `src/data/seedProducts.ts` | 123 productos iniciales (sándwiches, licuados, bebidas, combos, varios) con modificadores. |
| **Persistencia** | `src/db/indexedDb.ts` | Base Dexie `KioscoTermasPOS` en **`version(7)`** (`products`, `sales`, `paymentHistory`, `invoices`, `settings`, `cashShifts`, `cashMovements`, `cashCloseSummaries`, `printJobs`, `activeBuzzers`, `qrAccounts`). |
| **Estado** | `src/store/usePosStore.ts` | Store Zustand (`subscribeWithSelector`): hidratación, carrito `BORRADOR`, cola 0 ms, caja/turnos, comprobantes, operadores, QR, llamadores/impresión y CRUD de catálogo. |
| **Atajos** | `src/hooks/usePosShortcuts.ts` | Atajos globales de mostrador con protección de foco en inputs/modales y preservación de atajos del navegador. |
| **Servicios** | `src/services/printerBridge.ts` | Puente HTTP local opcional (`http://localhost:9100/print`) y fallback `SIMULATOR` sin bloqueo. |
| **Utilidades puras** | `src/utils/` | `cashShiftUtils.ts`, `cashRegister.ts`, `cashPayment.ts`, `cuit.ts`, `dispatchUtils.ts`, `productUtils.ts`, `barcodeLookup.ts`, `format.ts`. |
| **UI** | `src/components/*`, `src/App.tsx`, `src/index.css` | 2 vistas (`Caja Kiosco` y `Facturación B/A + Offline`) + temas `arena` (claro, predeterminado) y `dark` en `localStorage` (`kioscoTermas:theme`). Sin Service Worker. |

---

## 2. Invariantes Obligatorias

1. **Contexto multi-negocio**: Todo registro operativo incluye `businessId` y `branchId` (defaults: `"grupo-termal"` / `"termas-kiosco"`).
2. **Medios de pago activos**: Únicamente `"EFECTIVO" | "QR" | "TARJETA"`. **Sin módulo de pulseras**.
3. **Carrito y Cola (0 ms de bloqueo)**:
   - El carrito `BORRADOR` vive solo en memoria (`draftId`) y agrupa líneas por `lineKey = ${productId}::${sortedModifierIds}`.
   - `QR` y `TARJETA` pasan a `PENDIENTE_PAGO` en la cola lateral y vacían el carrito en 0 ms.
   - `EFECTIVO` se registra como `PAGADA` de inmediato vía `recordCashPayment`, sin pasar por la cola lateral.
   - El catálogo está desacoplado de carritos y ventas enviadas (`items` guarda snapshot).
4. **Cálculo único de `expectedCash`**:
   - `openingCash + cashSalesTotal + cashInTotal - withdrawalsTotal - expensesTotal` calculado en centavos (`calculateExpectedCash` en `src/utils/cashShiftUtils.ts`, replicado en `calculateCashCloseSummary` de `src/utils/cashRegister.ts` y consumido en `Header.tsx`).
5. **Turnos `CLOSED` inmutables y pagos tardíos**:
   - Un turno `CLOSED` no admite nuevos movimientos ni reapertura.
   - Las ventas pendientes cobradas luego conservan su `shiftId` de origen y registran `settledInShiftId` al turno que las liquida (`latePaymentsCount` / `latePaymentsAmount`).
6. **Atajos de teclado (`usePosShortcuts.ts`)**:
   - `F2`: Enfoca/selecciona el buscador (activo salvo modal abierto).
   - `1`–`9`: Selecciona línea visible del carrito (fuera de inputs/modales/panel de extras).
   - `+` / `-`: Ajusta cantidad de la línea seleccionada o la última (fuera de inputs/modales/panel de extras).
   - `F4`: Alterna operador (`Operador 1` / `Operador 2`).
   - `F6` / `F7`: Envío directo a 1.ª / 2.ª cuenta QR habilitada (`FACTURA_B`).
   - `F8`: Abre cobro rápido en efectivo (`QuickCashModal`, `FACTURA_B`).
   - `F9`: Abre checkout general (`PaymentModal`).
   - `F10`: Abre drawer de llamadores e impresión (`BuzzerPrintDrawer`).
   - `Esc`: Cierra modal/drawer/panel activo preservando el carrito borrador.
   - Se respetan todas las combinaciones con `Ctrl`, `Meta` y `Alt`. Con el selector inline de extras abierto (`modifierPanelOpen`), solo permanecen activos `F2`, `F8`, `F9` y `Esc`.
7. **Compatibilidad IndexedDB (`version(7)`)**:
   - Preservar datos locales en recargas (`F5`). No borrar stores ni datos operativos. Cambios de esquema (índices/tablas) requieren incrementar `db.version(n)` con `.upgrade(...)` no destructivo.

---

## 3. Estado Real: Implementado vs Simulado vs Pausado/Descartado

### Implementado y verificado por suite `npm test`
- **Catálogo (`test_etapa_productos.ts`)**: 123 productos semilla, alta/edición/duplicación/eliminación en `ProductDrawer`, validación de código de barras único (`isBarcodeAvailable`), favoritos y modificadores con `priceDelta` y grupos exclusivos (`ModifierBar`).
- **Flujo de caja (`test_etapa2.ts`)**: Carrito `BORRADOR`, cola `PENDIENTE_PAGO` / `PAGO_RECHAZADO`, recuperación de últimos 3 pedidos (`paymentHistory`), cobro rápido en efectivo con vuelto, reserva/liberación opcional de llamadores `1–20`.
- **Facturación B/A + Offline (`test_etapa3.ts`)**: Validación matemática de CUIT (Módulo 11 en `cuit.ts`), contingencia offline (`PENDIENTE_ENVIO_ARCA`), sincronización a `AUTORIZADO`, previsualización/impresión térmica 80mm y A4 (`BillingOfflineView`).
- **Caja y turnos (`CashShiftManager`, `CashCloseTicket`)**: Apertura, ingresos/retiros/gastos, relevo de turno (`relayShift`), cierre con arqueo, conciliación de Posnet y cuentas QR (`QR_1` / `QR_2`), y aprobación por Encargado/Dueño.

### Simulado o local (sin integración externa)
- **ARCA / CAE**: `generateCae()` en `usePosStore.ts` genera un CAE local ficticio (prefijo `"742"` + 11 dígitos) con vencimiento a 10 días; no hay comunicación real con webservices de AFIP/ARCA.
- **Aprobación/Rechazo QR y Tarjeta**: Las acciones en `QueueColumn.tsx` (`Marcar pagado [sim]`, `Simular rechazo [sim]`) son manuales; no hay webhook ni polling real de Mercado Pago / Posnet.
- **Impresora local `:9100`**: `printerBridge.ts` apunta a `http://localhost:9100/print` solo si `kioscoTermas:printerEnabled === "true"` (apagado por defecto). Sin daemon activo, no bloquea el cobro ni dispara alertas falsas (`retryPrintJob` deja el trabajo en `QUEUED`).
- **Llamadores `1–20`**: Opcionales y no bloqueantes; si no hay llamador asignado, la venta y la impresión/cola continúan normalmente.

### Pausado / Descartado en alcance actual
- **Módulo de pulseras**: Descartado del alcance actual.
- **`Celular Dueño` / sincronización remota**: Pausado hasta contar con backend/transporte real; IndexedDB es estrictamente local al origen y navegador.

---

## 4. Inconsistencias y Pendientes Abiertos Detectados

1. **`test_cash_register.ts` alineado (fuera de `npm test` por defecto)**:
   - `package.json` `"test"` ejecuta `tsc --noEmit && tsx test_etapa2.ts && tsx test_etapa3.ts && tsx test_etapa_productos.ts`.
   - `test_cash_register.ts` fue ajustado en `testStoreShiftFlow` al contrato vigente de `markSalePaid` (rechaza confirmar cobro con caja cerrada y atribuye el pago tardío al abrir el siguiente turno) y pasa al ejecutarse con `npx tsx test_cash_register.ts`.
2. **Semilla de cuentas QR en `indexedDb.ts` (`version(7)`)**:
   - El `.upgrade` inicializa `QR_1` y `QR_2` con `businessId: "grupo-termal"` y `branchId: "termas-kiosco"` fijos; otros pares `businessId`/`branchId` inician sin cuentas QR precargadas.
3. **Operadores hardcodeados**:
   - `F4` alterna únicamente entre `"Operador 1"` y `"Operador 2"` en `App.tsx`, sin ABM de operadores persistido.

---

## 5. Comandos de Verificación (Gate)

- `npx tsc --noEmit` (o `npm run typecheck`): verificación estricta de tipos TypeScript.
- `npm test`: ejecuta `tsc --noEmit && tsx test_etapa2.ts && tsx test_etapa3.ts && tsx test_etapa_productos.ts`.
- `npm run build`: ejecuta `tsc --noEmit && vite build`.

---

## 6. Diagnóstico Base vs. Referencia Visual (`Sin título.jpg`)

1. **Intercambio `F8` ↔ `F9` (Etapa 2 completada)**:
   - `F8` dispara `QuickCashModal` (`Efectivo (F8)`) y `F9` dispara `PaymentModal` (`Cobrar (F9)`), con etiquetas alineadas en `CartColumn.tsx`, `Header.tsx`, `QuickCashModal.tsx` y `BillingOfflineView.tsx`, y aislamiento de foco en `<input>`, `<textarea>`, `<select>`, `[contenteditable]` y modales/drawers abiertos.
2. **Tira de categorías en pantalla compacta (Etapa 3 completada)**:
   - `CatalogColumn.tsx` mantiene `+ Nuevo Ítem` fijo a la izquierda y una tira `role="tablist"` con desplazamiento horizontal suave (`scroll-smooth`, rueda vertical convertida a scroll horizontal, botones `<`/`>` ante desborde, auto-scroll a la categoría enfocada) y navegación por flechas (`ArrowLeft`/`ArrowRight`/`Home`/`End` + `Enter` para confirmar) más `ArrowUp`/`ArrowDown` en la lista de productos.
3. **Limpieza visual en vista operativa (Etapa 4 completada)**:
   - Eliminada la duplicación de `Turno activo` / `Teórico` e imports/suscripciones sin uso en `Header.tsx` (`CashShiftManager.tsx` queda como fuente única visible del estado de turno y `Teórico`).
   - Retirados de la barra de turno en `CashShiftManager.tsx` el botón `QR` y el selector `Rol` (círculo azul de la captura de referencia), preservando `Operador (F4)` y todos los stores de IndexedDB `version(7)`.
