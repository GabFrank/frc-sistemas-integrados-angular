# Plan — costo en la moneda de Costos en Productos (#836)

Issue: desktop #836. Ramas: `feature/productos-costo-moneda-costos` en central y desktop, desde `develop`.

## Qué pasa hoy

- `costo_por_producto.costo_medio` / `ultimo_precio_compra` están en Gs (moneda de la empresa). Desde
  V259.5 cada fila tiene además `moneda_costeo`, `costo_medio_costeo`, `ultimo_precio_compra_costeo`,
  `cotizacion_costeo`, que llena `CosteoMoneda.completar` **solo en la vía de compras**.
- `saveCostoPorProducto` (central) mapea el input con ModelMapper y guarda: no llama a `completar`.
  Un ajuste manual queda con el costeo en NULL, y `CostoPorProductoResolver` lo reconstruye como
  `costoMedio / cotizacion_partida` (la de cuando se configuró COSTOS). Respuesta a la pregunta de la
  issue: el backend guarda `monedaId`/`cotizacion` tal cual llegan, pero no sabe que el valor está en
  otra moneda; hoy el desktop manda siempre la de la empresa y 1.
- Lista de productos: «Costo medio» y «Últ. costo» pintan Gs. Diálogo «Ajustar costo»: carga en Gs; el
  costo en US$ solo como referencia («Costo actual en Dólar», query sondeo `costoCosteoDeProducto`).

## Decisiones

1. **El central convierte, el desktop no.** El ajuste en US$ viaja como `costoMedioCosteo` +
   `monedaCosteoId`; el central guarda ese valor exacto en las columnas de costeo (redondeo
   `decimalesCosto`, ≥4) y deriva los Gs con la **cotización de compras de ahora**
   (`CotizacionService.paraCompra(costeo, null)`, la misma que usa `completar` cuando la nota no está
   en la moneda de costeo). `moneda`/`cotizacion` de la fila = moneda de costeo / esa cotización, como
   en una compra en esa moneda. `costoMedioCosteo = ultimoPrecioCompraCosteo` = el valor cargado;
   `costoMedio = ultimoPrecioCompra` = valor × cotización **sin redondear** (como `aGuaranies` en
   compras: redondear a 0 decimales mete 1 % de error en productos de centavos). Que `upc == medio`
   lo fija el central, no el desktop: de eso depende la heurística `upc*cotiz > medio*30`
   (`SQL_ULTIMO_PRECIO_COMPRA_GS`, `enMonedaDeLaNota`) para no leer la fila como «en la moneda de la nota».
2. **Rechazo explícito** (sin guardar) si `monedaCosteoId` no es la moneda de COSTOS vigente, si esa
   moneda es la de la empresa, o si no hay cotización de compras. Mensaje para el usuario.
3. **El modo US$ del diálogo se prende solo si el central lo soporta**: una query sondeo **aparte**
   pide el campo nuevo `cotizacionCompraCosteo`. Un central viejo la hace fallar → `null` → diálogo en
   Gs como hoy y sin mandar los campos nuevos; la referencia «Costo actual en Dólar» sigue saliendo de
   la query de siempre (auditoría A-2: en la misma query se perdía). El resolver devuelve null si la
   moneda de la fila no es la de COSTOS vigente, si es la de la empresa o si no hay cotización: el
   central decide si hay modo costeo.
4. **Bodega (COSTOS en Gs) sin cambios visibles**: la lista cae al valor de siempre porque
   `CostoDisplay` ignora el costeo cuando la moneda es la de la empresa; el diálogo no entra al modo
   costeo.
5. La lista muestra el costeo solo si la `monedaCosteo` de la fila es la de COSTOS vigente (misma regla
   que el diálogo, #712).

## Fases

### Fase 1 — central (`franco-system-backend-servidor`)

- `costo-por-producto.graphqls`: input `costoMedioCosteo: Float`, `monedaCosteoId: Int`; type
  `cotizacionCompraCosteo: Float` (doc: cotización de compras de ahora de `monedaCosteo`, con la que se
  convierte un ajuste manual).
- `CostoPorProductoInput`: los dos campos.
- `CosteoMoneda.ajusteManual(CostoPorProducto e, BigDecimal valor, Long monedaId)`: valida, fija
  columnas de costeo, Gs (redondeo a los decimales de la empresa, HALF_UP), `moneda`, `cotizacion`.
  Lanza `GraphQLException` con mensaje en los rechazos de la decisión 2 (este método sí lanza: es una
  entrada del usuario, no la vía de compras).
- `CostoPorProductoGraphQL.saveCostoPorProducto`: si `costoMedioCosteo != null` → `ajusteManual` antes
  de `service.save`. Sin el campo, igual que hoy.
- `CostoPorProductoResolver.cotizacionCompraCosteo`.
- ModelMapper (2.3.0, probado por el auditor A): `costoMedioCosteo` mapea solo al campo homónimo y
  `monedaCosteoId` crea un stub `monedaCosteo{id}`; no pisan `costoMedio` ni `moneda`. En
  `saveCostoPorProducto`: con `costoMedioCosteo` → `ajusteManual` pisa los cuatro de costeo; sin él →
  los cuatro a null (lo de hoy). `costoMedioCosteo` sin `monedaCosteoId` → rechazo.
- Mensaje de rechazo: «La moneda de Costos cambió: cerrá y volvé a abrir Ajustar costo» / «No hay
  cotización de compras para <moneda>: cargala antes de ajustar el costo».
- Tests (`CosteoMonedaTest` y uno de `saveCostoPorProducto` que pase por ModelMapper): en USD guarda el
  valor exacto en los dos de costeo, `cotizacionCosteo` y Gs = valor × cotización sin redondear,
  `upc == medio`, `moneda` = costeo; rechazos (moneda no vigente, de la empresa, sin cotización, sin
  `monedaCosteoId`); sin `costoMedioCosteo` y con `monedaCosteoId` suelto → costeo en null y
  `costoMedio`/`moneda` como llegaron. Revertir y ver fallar.

### Fase 2 — desktop: lista

- **No** tocar `searchProductoWithFilters`: lo comparten la lista, el buscador de compras (consulta
  mientras se escribe) y el diálogo de productos del proveedor (auditoría A-1). Documento propio
  `searchProductoWithFiltersCosteo` = el mismo + `monedaCosteo {id denominacion simbolo decimales}`,
  `costoMedioCosteo`, `ultimoPrecioCompraCosteo`, por `onCustomQueryConRespaldo` con el de siempre como
  respaldo (un central sin V259.5 lista igual, en Gs).
- `list-producto`: `monedaCostosId` de `MonedaModuloService.monedaDe(COSTOS)`; columnas con
  `[valorCosteo]`/`[monedaCosteo]` (solo si `puedeVerCostos` y la moneda es la vigente).
- Modelo `CostoPorProducto` del desktop: los campos nuevos si faltan.

### Fase 3 — desktop: «Ajustar costo»

- Sondeo `costoCosteoDeProducto` + `cotizacionCompraCosteo`; `CostoEnCosteo.cotizacionCompra`.
- `modoCosteo` es un **flag que se decide una vez** (auditoría B-M1): se prende solo cuando llega la
  cotización (> 0) con el input `pristine`, y no vuelve a Gs aunque el sondeo re-emita. Si el usuario ya
  escribió en Gs, queda en Gs todo el diálogo. Se guarda en el modo con que se armó el valor; si COSTOS
  cambió entretanto, rechaza el central.
- Al prenderse: valor inicial = `costoCosteo.costoMedio`, label «Nuevo Costo (US$)», step y redondeo
  por los decimales de costeo (`max(decimales, 4)`). La suscripción a `empresa$` (BehaviorSubject que
  re-emite en `refrescar()`) **no toca** `costoActual`, el valor ni `stepCosto` en modo costeo
  (auditoría B-M2: hoy los dejaría en 82 y step 1).
- Diferencia / variación / nuevo costo y el confirm de >75 % en la moneda de costeo, contra el costo
  medio y la última compra en costeo; equivalente en Gs (× `cotizacionCompra`) como dato secundario,
  rotulado «≈ … Gs. (cotiz. N)»: el central recalcula con la cotización del momento de guardar.
- `onGuardar`: «no hay diferencia» compara contra el costo de costeo en modo costeo.
- Guardar en modo costeo: `costoMedioCosteo`, `monedaCosteoId`, y `costoMedio`/`ultimoPrecioCompra`
  con el equivalente en Gs (el central los recalcula).
- Spec del componente (`ajustar-costo-dialog.component.spec.ts`, nuevo): modo costeo arma el input con
  los campos nuevos; sin costeo, el de siempre; costeo que llega después de escribir → queda en Gs;
  re-emisión del sondeo con null en modo US$ → sigue en US$; re-emisión de `empresa$` en modo US$ → no
  cambia valor ni step. (Karma no es gate del CI; se corre local con tsconfig acotado.)

## Datos nuevos

| Dato | Escribe | Lee |
|---|---|---|
| input `costoMedioCosteo`, `monedaCosteoId` | `AjustarCostoDialogComponent.ejecutarGuardado` | `CostoPorProductoGraphQL.saveCostoPorProducto` → `CosteoMoneda.ajusteManual` |
| `cotizacionCompraCosteo` (calculado, sin columna) | `CostoPorProductoResolver` | `CostoPorProductoService.getCostoEnCosteo` → diálogo |
| columnas `*_costeo` de la fila manual (ya existen) | `CosteoMoneda.ajusteManual` | resolver de costeo → lista y diálogo |

Sin migración. Sin tablas ni enums nuevos.

## Orden y despliegue

Central primero (deploy manual: `gh workflow run Deploy`), desktop después. Por la decisión 3 el desktop
nuevo contra central viejo queda en Gs, y el desktop viejo contra central nuevo hace lo de hoy.

## Pruebas por pantalla

Central propio en 8081 con perfil dev y desktop `ng serve -c web`:
- COSTOS en US$ (configurar en la base local y restaurar): lista en US$; ajustar a 81,54 US$ → la fila
  nueva tiene costeo 81.5400 y Gs = 81,54 × cotización; la lista muestra 81,54 US$; confirm >75 %.
- Rechazo: cambiar COSTOS con el diálogo abierto y guardar → mensaje, sin fila.
- COSTOS en Gs: lista y diálogo como hoy, guardado igual que hoy.
- Central sin la fase 1 → diálogo en Gs, con la referencia en US$.
- Lista contra un central que no conoce los campos de costeo → respaldo, lista en Gs.
- Buscador de compras y productos del proveedor: sin cambios (no se tocó su query).

## Auditoría del plan (paso 5)

| Hallazgo | Qué se hizo |
|---|---|
| A-1 query compartida sin respaldo, y su costo por fila en el buscador de compras | documento propio de la lista con respaldo |
| A-2 la referencia en US$ se pierde con un central intermedio | `cotizacionCompraCosteo` en query aparte |
| A-3 / B ModelMapper: stub de `monedaCosteo` sin valor | anular los cuatro sin `costoMedioCosteo`; test por la mutation |
| A-4 null del resolver nuevo sin definir | definido en la decisión 3 |
| A-5 / B heurística ×30 | `upc == medio` lo fija el central; test |
| A-6 el push de ajuste sale en Gs | se acepta: fuera de alcance, anotado abajo |
| B-M1 modo que se reinterpreta | flag que se decide una vez |
| B-M2 `empresa$` pisa el valor | en modo costeo no toca valor ni step |
| B `ultimoPrecioCompraCosteo` sin definir | = el valor cargado |
| B redondeo de Gs | sin redondear, como compras |
| B cotización sondeo ≠ guardado | rotulado «≈» |
| B rechazo sin texto | mensajes definidos |

## Sin verificar / fuera de alcance

- El push de «ajuste de costo» sigue mostrando Gs.
- Fila de ajuste manual en US$: se reconoce por `movimiento_stock_id` NULL, `usuario_id` y
  `moneda_costeo_id` = `moneda_id` ≠ Gs.

- `edit-producto` (ficha) sigue mostrando el costo en Gs: la issue no lo pide.
- El ajuste en Gs (bodega, o desktop viejo) sigue sin llenar el costeo (comportamiento actual).
- Costo por fila del resolver de costeo en la lista (≈3–5 consultas chicas por fila, 15 filas): el
  diálogo ya lo paga por producto; sin medición en prod.
