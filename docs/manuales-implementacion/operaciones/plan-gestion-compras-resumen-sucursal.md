# Plan — sucursal en el resumen de Gestión de Compras

Rama: `feat/compras-resumen-sucursal` (desde `develop`, 311e0647). Pieza: **desktop**.
Hermano de #863 (columna Sucursal en la lista); independiente, no apilado.

## Qué

En la tarjeta de resumen de `gestion-compras` (Proveedor · Fecha creación · Moneda · Plazo
crédito · Monto total), un ítem **Sucursal** después de Proveedor con las **sucursales de
entrega** (decisión de Franco el 09/12, mismo criterio que la columna de la lista, #863).

**De dónde sale**, igual que el resto del resumen (Proveedor, Moneda y Plazo ya toman
`currentPedido` en modo edición):

| Modo | Fuente | Muestra |
|---|---|---|
| pedido existente | `currentPedido.sucursalEntregaList` (lo guardado) | 1 a 3: nombres; más de 3: `N SUCURSALES` + tooltip; ninguna: `-` |
| pedido nuevo | control `sucursalesEntrega` del formulario | «Todos» (id `-1`): `TODAS`; 1 a 3: nombres; más de 3: `N SUCURSALES` + tooltip; ninguna: `No seleccionada` |

En un pedido existente **no** se muestra `TODAS`: «todas» no queda guardado como tal (el central
expande `-1` a la lista de depósitos del momento), igual que en la lista.

## Análisis

- `pedidoQuery` ya trae `sucursalEntregaList { sucursal { id nombre } }` → **N/A para central,
  filial, mobile y PWA**: sin cambio de contrato.
- Por qué no el formulario en modo edición (auditoría): `loadPedidoIntoForm`
  (`gestion-compras.component.ts:1175-1186`) descarta las sucursales que hoy no son depósito
  activo, y si la carga de sucursales falló compara dos listas vacías y pone «Todos». El resumen
  mostraría `No seleccionada` o `TODAS` falsos.
- `currentPedido` se vuelve a leer tras guardar, así que el resumen queda con lo guardado; mientras
  se edita la selección sin guardar, el resumen sigue mostrando lo guardado (como Proveedor).
- En modo nuevo, cambiar la selección **no** llama hoy a `updateComputedProperties()`
  (`onSucursalEntregaSelectionChange` corrige «Todos» con `emitEvent:false`): se llama al final
  de ese método.
- `.status-info` es flex con `flex:1` por ítem y sin `min-width:0`: un sexto ítem con tres nombres
  largos desborda. Se agrega `min-width: 0` al `.info-item` y `overflow-wrap: anywhere` al
  `.info-value` (también ayuda a proveedores de nombre largo).

## Fase 1 (única)

- `gestion-compras.component.ts`: `PedidoHeader` suma `sucursal` y `sucursalTooltip`
  (inicializador, y las dos ramas de `updateComputedProperties()`); dos métodos privados chicos
  resumen desde el pedido o desde el formulario; `onSucursalEntregaSelectionChange` llama a
  `updateComputedProperties()` al final.
- `gestion-compras.component.html`: `info-item` Sucursal después de Proveedor, con
  `matTooltip` / `matTooltipDisabled` (sin funciones en el HTML).
- `gestion-compras.component.scss`: `min-width: 0` y `overflow-wrap: anywhere`.

## Datos nuevos

| Dato | Escribe | Lee |
|---|---|---|
| `headerDataComputed.sucursal` / `.sucursalTooltip` (en memoria) | `GestionComprasComponent.updateComputedProperties` | `info-item` Sucursal del HTML |

Sin migraciones ni roles (solo lectura).

## Tests

- Gate: `npm run check`.
- Por pantalla (central local 8081 + `ng serve -c web`):
  - pedido nuevo: sin selección → `No seleccionada`; elegir 1, 2, 4 → cambia en vivo; elegir «Todos» → `TODAS`; quitar → vuelve;
  - abrir pedido existente con 1, con 2-3 y con 21 → nombres / `21 SUCURSALES` + tooltip;
  - pedido existente con una sucursal que ya no es depósito activo → igual la muestra;
  - editar las sucursales de un pedido existente y guardar → el resumen queda con lo guardado;
  - ventana angosta con 3 nombres largos → no desborda.

## Auditoría del plan (paso 5)

| Hallazgo | Eje | Qué se hizo |
|---|---|---|
| El formulario filtra sucursales no activas y con la lista caída marca «Todos»: `TODAS` / `No seleccionada` falsos | A, B | modo edición lee `currentPedido` |
| Faltaba el recálculo al cambiar la selección | A | se llama al final de `onSucursalEntregaSelectionChange` |
| Sexto ítem flex sin `min-width:0` desborda con nombres largos | B | `min-width:0` + `overflow-wrap:anywhere` |
| `PedidoHeader` se reasigna entero en dos ramas: los campos van en las dos | A | contemplado |
| `updateHeaderData` solo muta estado y monto: no pisa | A | sin acción |
| Carrera pedido/lista de sucursales | B | no existe: el pedido carga después de la lista |

## Sin verificar

- Nada fuera de lo de arriba.
