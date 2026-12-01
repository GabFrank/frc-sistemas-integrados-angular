# Plan — foco en «N° de venta» al abrir Ventas

## Qué
Al abrir la solapa genérica de ventas (`GenericListVentaComponent`, menú «Ventas» e historial de
lote), el cursor queda en el input «N° de venta». La solapa de ventas de una caja
(`ListVentaComponent`) **no** se toca.

## Fase 1 (única)
- `generic-list-venta.component.html`: referencia `#idVentaInput` en el input.
- `generic-list-venta.component.ts`: `@ViewChild('idVentaInput')` + `ngAfterViewInit` que llama
  `focus()` dentro de un `setTimeout` (el input vive en contenido proyectado de `app-generic-list`
  dentro de una solapa recién creada).

Sin backend, sin migración, sin datos nuevos (tabla de datos nuevos: vacía).

## Tests
- Desktop sin batería en gate (§1 paso 9): `npm run check` + prueba por pantalla con `ng serve -c web`:
  1. Menú → Ventas: el cursor está en «N° de venta», tipear un número + Enter filtra.
  2. Historial de lote → abrir una venta: abre filtrada y con foco en el número.
  3. Ventas de una caja (lista de cajas → ventas): sin cambio de foco.

## Auditoría (paso 5)
- Eje B: retardo de 500 ms como `list-producto.component.ts:233-236` y `?.` por si la solapa se
  cierra antes del timeout → aplicados.
- Eje A: sin conflicto con `app-generic-list`, atajos globales ni otros llamadores. Riesgo: si
  `mat-tab` re-crea el contenido al volver, el foco se repite → se verifica por pantalla (prueba 4:
  cambiar de solapa y volver).

## Sin verificar
- Electron empaquetado (el foco es DOM puro; igual que en web).
