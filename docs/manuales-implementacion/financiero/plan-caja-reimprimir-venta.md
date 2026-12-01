# Plan: reimprimir una venta desde la caja (administrativo)

Rama `feature/caja-reimprimir-venta` en **central** y **desktop**, salidas de `origin/develop` (01/12/2026).

## Qué se pide

Poder imprimir una venta de una caja **desde la administración** (Cajas → resumen de la caja → lista de
ventas), sin pasar por el PDV. Hoy la única reimpresión de venta es la del PDV (`UltimasVentasDialog`,
contra el filial).

**Supuesto:** «imprimir ventas» = reimprimir el comprobante de **una** venta (ticket, o su factura si
la tiene), elegida en la fila. No es un listado/reporte de todas las ventas de la caja.

## Cómo es hoy

| Pieza | Qué hay |
|---|---|
| desktop `ListVentaComponent` | lista de ventas de la caja; menú ⋮ por fila con «Cancelar» y «Adicionar observación» |
| desktop `VentaService.onReimprimirVenta(id, servidor)` | solo la usa el PDV con `servidor=false`; contra el central no manda `sucId` |
| central `reimprimirVenta(id, printerName, local, sucId)` | existe; solo superusuario; imprime en la cola del host del central (factura si la venta tiene, si no ticket) |
| central `ticketEscpos(tipo, id, sucId, local)` | «Imprimir desde esta PC»: `FACTURA` y `BALANCE`; no `VENTA` |
| central `VentaGraphQL.printTicket58mm` | solo escribe a una impresora; no tiene salida a memoria |

## Diseño

Igual que «Reimprimir» de facturas e «Imprimir Cierre», que ya conviven con los dos modos de impresión:

- PC en **«Imprimir desde esta PC»** (Electron): `ticketEscpos(VENTA, id, sucId)` del central devuelve el
  ESC/POS y el desktop lo imprime en la impresora local.
- PC en **«Imprimir por servidor»**: `reimprimirVenta(id, printerName, local, sucId)` del central.

Acceso (las dos rutas, el mismo, en **un** método del central compartido por `reimprimirVenta` y
`case VENTA`): el **dueño de la caja de la venta** o `ANALISIS DE CAJA`, igual que «Imprimir Cierre»
(`PdvCajaGraphQL.duenio`). El desktop calcula `puedeReimprimir` con la misma regla en `ngOnInit`
(`tieneAlgunRol([ANALISIS_DE_CAJA])` o `selectedCaja.usuario.id == usuarioActual.id`). Quien abre la
lista solo con VER / GESTIONAR / CPC / CPP no ve el ítem: es a propósito, no un bug.

## Fases

### Fase 1 — central

1. `VentaGraphQL.printTicket58mm(..., OutputStream destino)`: el cuerpo pasa a escribir en un
   `OutputStream`. Con `destino == null` (firma vieja, la usan `saveVenta` y `reimprimirVenta`) busca la
   impresora como hoy; con destino **no** toca `PrintingService` (no cachea colas) ni cierra nada ajeno.
   Contenido del ticket sin cambios (el campo `sucursal` del bean sigue sin asignarse: hoy el ticket no
   lleva «Suc:», fuera de alcance).
2. `TicketEscposTipo.VENTA` en el enum Java **y** en `ticket-escpos.graphqls`, mismo commit (el central
   no arranca si no coinciden) + `case VENTA` en `TicketEscposGraphQL`: si la venta tiene factura, el
   ticket de la factura (`printTicket58mmFactura(..., out)`); si no, el de la venta con «REIMPRESION» y
   `cobroDetalleList` vacía, como `reimprimirVenta`.
3. `reimprimirVenta`: superusuario → el acceso de arriba. Además deja de responder `true`/`false` mudo:
   lanza `GraphQLException` con texto propio si la venta no existe, no tiene cobro, o **no hay impresora
   con ese nombre en el servidor** (hoy devuelve `true` sin papel). `saveVenta` no cambia (sigue
   atrapando y logueando).
4. `OperacionControlRolMatrizTest`: la fila `reimprimirVenta` (hoy «solo ADMIN») pasa a `ANALISIS DE
   CAJA`; si no, el CI sale rojo.
5. Doc: fila nueva en `docs/impresion-desde-cliente.md`.

Tests (`./mvnw test` + los nuevos; los dos primeros fallan con el código viejo):
- `TicketEscposGraphQLTest`: `VENTA` sin factura = **mismos bytes** que `printTicket58mm` a una
  impresora falsa (`reimpresion` true y false, `local` null y no null: congela el ticket del alta);
  `VENTA` con factura usa el renderer de factura; venta inexistente / sin cobro lanza; ajeno sin rol
  lanza.
- `reimprimirVenta`: dueño y `ANALISIS DE CAJA` pasan, otro usuario rechazado; sin impresora lanza.

### Fase 2 — desktop

1. `TicketEscposCentralTipo` (el del **central**; `TicketEscposTipo` es el del filial y no se toca) suma
   `"VENTA"`.
2. `VentaService.onReimprimirVenta(id, servidor = true, sucId?)`, en este orden:
   - `porCliente(servidor)` → PDV, igual que hoy;
   - `servidor !== false && sucId != null && imprimeEstaPc()` → `imprimirTicketCentral("VENTA", …)`
     (no sirve `porCliente`: contra el central siempre da false);
   - si no, la mutation con `sucId`, `PROPAGAR_ERROR_DE_RED`, `contextoImpresionServidor` y
     `avisarSinRespuesta`, como `CajaService.onImprimirBalance`.
3. `ListVentaComponent`: ítem «Reimprimir» en el menú ⋮ con `*ngIf="puedeReimprimir"`; deshabilitado
   mientras esa venta se está reimprimiendo (`finalize`), para que un doble clic no saque dos papeles;
   «Reimpreso con éxito» solo con `true`.

Tests: `npm run check` (gate); spec de `onReimprimirVenta` por ramas (PDV, central por cliente, central
por servidor).

## Datos nuevos

| Dato | Escribe | Lee |
|---|---|---|
| `TicketEscposTipo.VENTA` | desktop `VentaService.onReimprimirVenta` (vía `imprimirTicketCentral`) | central `TicketEscposGraphQL` |
| `sucId` en `reimprimirVenta` desde el desktop | desktop `VentaService.onReimprimirVenta` | central `VentaGraphQL.reimprimirVenta` (ya lo recibía) |

Sin migraciones, sin tablas nuevas, sin replicación.

## Orden y compatibilidad

Central primero. Un desktop nuevo contra un central viejo: «Reimprimir» avisa «No autorizado» (servidor)
o «no se pudo imprimir en esta PC» (cliente); no rompe nada más. El filial no cambia.

## Pruebas por pantalla

- Central 8081 + desktop web: Cajas → abrir caja → ⋮ de una venta sin factura → Reimprimir (por
  servidor: el central arma el ticket; cola de captura `zz_` y avisar).
- Venta con factura → imprime la factura.
- «Imprimir desde esta PC» forzado en memoria (`imprimeEstaPc`) → bytes recibidos.
- Usuario sin rol y no dueño → no ve el ítem; por API → rechazo.
- PDV: reimpresión de `UltimasVentasDialog` sigue igual.

## Sin verificar

- La salida física por la térmica real con «Imprimir desde esta PC» (necesita Electron).
- Que `logo.png` exista en la carpeta de imágenes de bodega, farmacia y alpha (ya lo exigen la
  reimpresión de factura y el cierre; sin él la reimpresión lanza y se avisa).

## Auditoría del plan (paso 5)

| Hallazgo | Qué se hizo |
|---|---|
| A: regla de «dueño» sin precisar; desktop y central podían diferir | fijada arriba, un solo método en el central y la misma regla en el flag |
| A: `printerName` libre al abrir `reimprimirVenta` | `setPrintService` solo busca colas existentes (no crea); mismo riesgo ya aceptado en la reimpresión de factura. Sin cambio |
| A: `printTicket58mm` con destino no debe pasar por `PrintingService` | incorporado (fase 1.1) |
| A/B: `porCliente` nunca da true contra el central | condición exacta en fase 2.2 |
| A/B: `sucursal` del bean nunca asignado | anotado como fuera de alcance |
| B (alta): `OperacionControlRolMatrizTest` exige solo ADMIN en `reimprimirVenta` | fase 1.4 |
| B: «Reimpreso con éxito» falso sin impresora en el servidor / con `false` | `reimprimirVenta` lanza con motivo; el desktop solo festeja `true` |
| B: venta sin cobro → NPE | lanza con motivo; test |
| B: bytes del ticket del alta sensibles al refactor | test de mismos bytes con `reimpresion` y `local` en las dos variantes |
| B: doble clic | ítem deshabilitado mientras imprime |

## Auditoría del diff (paso 8)

| Eje | Hallazgo | Qué se hizo |
|---|---|---|
| Fijo 1 | sin ruta para reimprimir una venta ajena; `printerName` libre llega ahora al dueño de la caja | mismo nivel que la reimpresión de factura; anotado fuera del repo |
| Fijo 1 | faltaba test de caja nula (exige el rol) | agregado |
| Fijo 2 | N/A: sin migraciones ni tablas; enum Java + `.graphqls` en el mismo commit, `SchemaEnumsSincronizadosTest` verde | — |
| Fijo 3 | **`TicketEscposGraphQL` leía `ventaGraphQL.ventaItemGraphQL`: `VentaGraphQL` llega como proxy y el campo es null → NPE en VENTA sin factura** (el mock del test lo tapaba) | inyecta `VentaItemGraphQL`; probado contra el central real |
| Fijo 3 | el PDV pasaba por el aviso nuevo (cambio de comportamiento no pedido) | el PDV vuelve a la llamada de siempre; spec |

## Prueba por pantalla (paso 9, 01/12)

Central de la rama en 8081 (perfil dev, sin migraciones) + desktop `ng serve` en 127.0.0.1:4200, usuario MR,
caja 1185 de la sucursal 24.

| Caso | Resultado |
|---|---|
| Por servidor, venta sin factura (79285) | «Reimpreso con éxito»; cola de captura: ticket con REIMPRESION, ítem y totales (4702 bytes) |
| Por servidor, venta con factura (79280) | la factura (timbrado, nro 021-001-0000003, IVA), 9754 bytes |
| Desde esta PC (forzado en memoria), con y sin factura | una consulta al central; mismos 9754 / 4702 bytes al cliente; nada a la cola del servidor |
| Doble llamada seguida | una sola impresión; el flag se libera |
| Impresora inexistente en el servidor | un aviso: «No se encontró la impresora … en el servidor»; sin éxito falso |
| Sin respuesta (petición cortada) | un aviso: «… el servidor no responde»; el flag se libera |
| PRUEBANR ajeno, por API | `reimprimirVenta` y `ticketEscpos` rechazan «No autorizado» |
| PRUEBANR dueño de la caja (temporal), por API | las dos pasan; caja restaurada a 410 |
| UI: ajeno sin rol / dueño sin rol | sin «Reimprimir» / con «Reimprimir» |
| PDV (`servidor=false`) | misma petición que develop (`{id, local, printerName}`) |
| Papel real en `frc-ticket` | trabajo 2050 completado |

Queda sin probar: la salida por la térmica en Electron con «Imprimir desde esta PC» real (se forzó en el
navegador) y el PDV contra un filial real (la petición es idéntica a develop).
