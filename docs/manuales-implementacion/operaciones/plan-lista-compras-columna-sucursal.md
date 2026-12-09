# Plan — columna Sucursal en Lista de Compras

Rama: `feat/compras-lista-columna-sucursal` (desde `develop`, 311e0647). Pieza: **desktop**.

## Qué

Columna **Sucursal** en `list-compra` con las **sucursales de entrega** del pedido (decisión de
Franco, 09/12: entrega, no influencia). Hasta 3: nombres separados por coma; más de 3: «N SUCURSALES»
con la lista completa en el tooltip (con «todas» son 21 depósitos en la base local). Sin sucursales: `-`.

## Análisis

- `Pedido.sucursalEntregaList` ya existe en el esquema del central (`pedido.graphqls:13`) y lo
  resuelve `PedidoResolver.getSucursalEntregaList` → **N/A para central, filial, mobile y PWA**:
  no hay cambio de contrato ni de backend.
- `pedidosWithFiltersQuery` (la de la lista) no pide el campo; `pedidoQuery` (búsqueda por id,
  `consultar()` con `idControl`) **ya lo pide** con `sucursal { id nombre }`.
- Costo: N+1 — un SELECT por pedido de la página (25) más uno por sucursal (`sucursal` es LAZY),
  igual que `montoTotal` y `procesoEtapas`. Se mide en local con un pedido de «todas».
- «Todas» (`-1`) se expande en el central a la lista real al guardar: la lista nunca trae `-1`.
- Anchos de la tabla suman 100 %: se achican proveedor 15→13, vendedor 14→11, responsable 15→12
  y forma de pago 12→10 para darle 10 a sucursal.

## Fase 1 (única)

- `graphql-query.ts`: agregar `sucursalEntregaList { sucursal { id nombre } }` a
  `pedidosWithFiltersQuery`.
- `list-compra.component.ts`: `displayedColumns` con `"sucursal"` después de `"proveedor"`;
  `enriquecerPedido` calcula `sucursalEntregaComputed` (sin función en el HTML).
- `list-compra.component.html`: `matColumnDef="sucursal"` y anchos nuevos.

## Datos nuevos

| Dato | Escribe | Lee |
|---|---|---|
| `sucursalEntregaComputed` (solo en memoria) | `ListCompraComponent.enriquecerPedido` | celda `sucursal` de `list-compra.component.html` |

Sin migraciones, sin roles (columna de solo lectura).

## Auditoría del plan (paso 5)

| Hallazgo | Eje | Qué se hizo |
|---|---|---|
| Con «todas» la celda lista ~21 nombres y la fila crece mucho | B | más de 3 → «N SUCURSALES» + tooltip |
| N+1 subestimado (más un SELECT por sucursal, LAZY) | A, B | corregido arriba; se mide en local |
| Una falla del resolver deja `sucursalEntregaList` en null (errorPolicy all) | B | cubierto por `-` y `?.` |
| `pedidoQuery` no pide `id` de la entrega | A | se pide solo `sucursal { id nombre }`, igual que `pedidoQuery` |
| Los anchos quedan en 98 % | B | falso: 4+13+11+12+11+10+10+13+6 = 90, más sucursal 10 = 100 |
| Ningún otro consumidor de `pedidosWithFiltersQuery` (ni PWA ni mobile) | A | sin acción |

## Tests

- Desktop sin batería en el CI: gate `npm run check`.
- Runtime por pantalla (central local 8081 + `ng serve -c web`): lista con filtro de fechas,
  búsqueda por id, pedido sin sucursales de entrega (etapa CREACION), con 1, con 2-3 y con «todas» (tooltip); filtro por
  sucursal; paginación; refresco.

## Sin verificar

- Rendimiento con 25 pedidos en el central de producción (se mide en local; el patrón ya existe
  con `montoTotal`).
