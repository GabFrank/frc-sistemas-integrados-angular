# Plan — «Finalizar con Factura» imprime al vincular la venta (filial #301)

Rama `fix/pdv-factura-ligada-imprimir-al-vincular` (desde `develop`). Pieza: desktop. Va con el PR del filial
`fix/impresion-ticket-factura-moneda-extranjera` (#301), que agrega Totales en Gs./R$/US$ y el bloque Detalles
(pagos y vuelto) al ticket de factura.

## Causa

En «Finalizar con Factura» (`pago-touch` → `AddFacturaLegalDialog` con `ligarAVenta`), la factura se guarda **e
imprime** antes de que exista la venta (`onSaveFactura` manda `printerName`, o en «Imprimir desde esta PC»
pide el ticket enseguida). La venta se guarda después y `venta-touch.vincularFacturaManual` la vincula. Al
imprimir, la factura no tiene venta ni cobro: el ticket del filial no puede mostrar cómo se pagó (pasa igual
en Gs. y en moneda extranjera). Verificado por pantalla el 09/12 con el filial de la rama: F11 imprime
Detalles, F12 no.

## Fase 1 (única) — `fix(pdv): ...`

1. `FacturaLegalService.onSaveFactura(input, items, servidor, imprimir = true)`: con `imprimir = false` no
   manda `printerName` ni pide el ticket por cliente. Los demás llamadores no cambian.
2. `AddFacturaLegalDialog`: dato nuevo `imprimirAlVincular`. Con `ligarAVenta` y ese dato guarda con
   `imprimir = false` y devuelve `impresionPendiente: true`. Las otras ramas quedan igual.
3. `FacturaLegalService.onImprimirFacturaLigada(id, sucId)`: imprime en el filial (`servidor = false`) —
   «Imprimir desde esta PC» con `impresionPos.imprimirTicket("FACTURA", …)`, si no
   `onReimprimirFactura(id, sucId, false)`, que ya avisa si la impresora falla.
4. `pago-touch`: pasa `imprimirAlVincular = finalizarConFacturaHabilitado && !isCredito` (el cobro de créditos
   de `list-venta-credito` no vincula la factura: ahí se sigue imprimiendo al guardar) y devuelve
   `facturaImpresionPendiente`. Si el cobro se cierra sin finalizar (Esc, un bloqueo de `onFinalizar`), la
   imprime él en `beforeClosed`.
5. `venta-touch.cerrarFacturaLigada(id, ventaId | null, imprimir)`: con venta guardada vincula y, al terminar el
   vínculo (éxito o error, en `finalize`, **sin `untilDestroyed`**), imprime. Vinculada, por
   `ventaService.onReimprimirVenta(ventaId)` (`reimprimirVenta`, que ya existe en producción e imprime la
   factura de la venta); con el vínculo fallido, por la factura (paso 3). En **toda** salida sin venta
   (rechazo, sin respuesta, error síncrono, moneda del PDV, precio reservado, delivery) imprime sin vincular.

El cobro de créditos (`list-venta-credito.onCobrar`) no tiene llamadores hoy: solo `venta-touch` abre
`PagoTouch` en uso real. Igual queda cubierto por `!isCredito`.

### Comportamiento

Sale **un** papel siempre, como antes; solo cambia el momento: después de guardar la venta, con los pagos. Sin
respuesta de la venta, la factura sale igual (la venta pudo haberse guardado). Auditoría del plan: eje A
(crédito sin papel, resuelto con `!isCredito`) y eje B (sin respuesta, resuelto en 5; pestaña cerrada durante el
vínculo, resuelto sin `untilDestroyed`).

### Compatibilidad

- Desktop nuevo + filial viejo: el filial reimprime el ticket de siempre (sin Detalles). Igual que hoy.
- Desktop viejo + filial nuevo: imprime antes de la venta, con Totales nuevos y sin Detalles. Igual que hoy.
- `reimprimirFacturaLegal` existía en Java pero **no** en el schema del filial (`FieldUndefined`): el PR #301
  lo agrega a `factura-legal.graphqls`. La venta vinculada se imprime por `reimprimirVenta`, que sí está en
  producción. Con un filial viejo quedan sin papel los casos sin venta: cobro cerrado con Esc después de emitir,
  venta rechazada o sin respuesta, precio reservado, moneda del PDV, delivery fallido y vínculo fallido. La
  factura se reimprime desde la lista. «Imprimir desde esta PC» no cambia: usa `ticketEscpos`, que ya existe.
- **Orden de despliegue: el filial #301 llega a cada canal antes que este desktop.**
- `reimprimirFacturaLegal` exige en el filial el acceso a la caja de la factura (como `ticketEscpos` y
  `reimprimirVenta`): al cajero dueño de la caja no lo frena.

## Tests

- `factura-legal.service.spec`: guardar sin imprimir no manda `printerName` ni pide el ticket; imprimir al
  vincular va al filial (`servidor=false`) o por cliente.
- `factura-ligada-imprime-al-vincular.spec`: vínculo ok / con error → una impresión; vínculo pendiente → ninguna
  todavía; sin venta → imprime sin vincular; factura ya impresa → no repite.
  (El CI del desktop no corre Karma; se corren a mano con un tsconfig acotado: `develop` tiene 6 specs ajenos
  que no compilan.)
- `npm run check` (gate).

## Pruebas por pantalla (hechas el 09/12)

Filial de la rama en el 8082, desktop en 127.0.0.1:4200, impresora de captura. Un solo papel por venta, con
Detalles:

| Caso | Factura | Resultado |
|---|---|---|
| F12, PDV en US$, efectivo | 0037426 (venta 79399) | imprime después de la venta, por `reimprimirVenta` |
| Venta sin respuesta (XHR cortado) | 0037427 | imprime por la factura, sin venta |
| Cobro cancelado con la factura emitida | 0037428 | imprime en `beforeClosed` |
| «Imprimir desde esta PC» (parche web) | 0037429 | ticket por cliente con Detalles |
| Mixto US$ 2,00 E + R$ 6,52 TJ | 0037430 (venta 79401) | dos líneas en Detalles |
| Delivery finalizado con F12 | 0037432 (venta 79404) | US$ 4,00 E |
| PDV en Gs. | 0037433 (venta 79405) | Gs. 20.000 E |

Los de delivery y mixto se imprimieron además en la térmica real `frc-ticket`.

## Datos nuevos

Ninguno.

## Qué queda sin verificar

- Electron real (la impresión por cliente se simula en web).
- Si se cierra la pestaña del PDV **mientras guarda la venta** (o con el diálogo de sorteo abierto), el
  `untilDestroyed` del guardado corta la respuesta y la factura queda sin papel: se reimprime desde la lista.
  Antes salía al guardarla. Es el mismo caso en que la venta tampoco muestra su resultado.
- `reimprimirFacturaLegalQuery` declara `$sucId: ID!` porque el central lo pide así; en el PDV siempre hay
  sucursal actual.
