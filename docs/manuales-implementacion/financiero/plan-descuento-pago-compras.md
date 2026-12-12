# Plan — descuento sin tope al pagar compras desde la caja mayor

Rama: `fix/financiero-descuento-pago-compras` (desktop, desde `develop`). Solo desktop, sin migración.

## Problema

En el diálogo de pago (`caja-virtual/pagar-compras-dialog`), paso «Formas de pago», la diferencia entre la
deuda y lo pagado solo se puede registrar como ajuste (descuento/aumento) si es ≤ max(granularidad FX,
0,5 % de la deuda) — `recalcularPago`. Pensado para redondeo de cotización. Un descuento comercial de 30.000
sobre 592.000 (5 %) no se puede cargar: la casilla no aparece y «Continuar» queda deshabilitado.

El atajo que usaron (editar «Monto a pagar» del paso 1) no es un descuento: es un pago **parcial**, la
solicitud queda PARCIAL con el resto pendiente.

El central (`PagoProveedorService.pagarLoteMixto`) ya acepta una línea `AJUSTE` con `descuento=true` de
cualquier monto hasta el saldo de la solicitud: el tope es solo del desktop.

## Decisión (Franco, 2026-12-12)

Descuento sin tope **solo en modo Compras** (`PAGO_CPP`). Gastos, Vales, Liquidación, Finiquito y Aguinaldo
mantienen el tope (en RRHH marcaría PAGADO un documento entregado de menos).

## Fase única — `fix(financiero): permitir descuento sin tope al pagar compras`

`pagar-compras-dialog.component.ts` / `.html`:

1. `recalcularPago`: si el pago queda **por debajo** de la deuda y el modo es Compras
   (`!esGasto && !esVale && !esRrhh`), el ajuste se ofrece sin tope. El aumento (pago por encima) y los
   demás modos conservan el tope actual.
2. El tipo del ajuste sale del signo de la diferencia (falta → descuento, sobra → aumento). Se quitan los
   botones Descuento/Aumento: elegir «Aumento» con faltante generaba una línea que el central rechaza
   («Línea de pago inconsistente») recién al confirmar.
3. Rol acotado (TESORERIA CAJA, `soloCaja`): no se ofrece ajuste. El central rechaza cualquier línea
   `AJUSTE` de ese rol (`exigirPagoPermitidoEnModoAcotado`); hoy lo ve y falla al confirmar.
4. Textos: la casilla dice «Registrar diferencia de X (n % de la deuda) como descuento/aumento»; en
   «Revisar» se quita «(diferencia de cambio)» y se muestra el porcentaje. El «Saldo faltante» del balance
   queda visible también cuando se ofrece el ajuste.
5. `distribuirFifo`: el descuento se reparte **desde la última nota hacia atrás**, cada una hasta su
   `_montoAPagar`, con una línea `AJUSTE` por nota. Hoy va entero a la última: con varias notas y un
   descuento mayor que la última, el central rechaza («Línea de pago inconsistente» / «excede el saldo»).
   El aumento (chico, con tope) sigue yendo a la última.
6. `onSave`: si el descuento supera el tope viejo (max(granularidad FX, 0,5 %)), confirmación aparte
   (`dialogosService.confirm`) con monto y porcentaje antes de enviar. Freno contra el error de carga
   (tipear 56.200 en vez de 562.000 y marcar la casilla cerraría la deuda).

Sin datos nuevos (la línea `AJUSTE` con `descuento` ya existe, escrita por este diálogo y leída por
`PagoProveedorService`). Ninguna bandera de configuración nueva.

## Tests

- N/A batería para desktop (el CI no corre tests; §1 paso 9). Gate: `npm run check`.
- Prueba por pantalla (desktop web contra central local, usuario MR, caja mayor con saldo):
  1. Compras: solicitud SOLICITADA de 592.000, efectivo 562.000 → aparece «descuento de 30.000»; sin marcar
     no deja continuar; marcado → confirmar → solicitud CONCLUIDA, movimiento de caja 562.000, línea AJUSTE
     descuento 30.000 (SQL).
  2. Compras: pago por encima con diferencia > 0,5 % → no se ofrece ajuste, no deja continuar.
  3. Gastos: faltante > 0,5 % → no se ofrece ajuste (sin cambios). Faltante ≤ 0,5 % → sigue ofreciéndolo.
  4. Anular el pago del caso 1 desde la caja → la solicitud vuelve a SOLICITADO con montoPagado 0.
  5. Rol acotado: con un faltante, no aparece el ajuste.
  6. Compras, 3 notas (p. ej. 100k + 100k + 20k), efectivo 170k, descuento 50k → confirmación, pago
     aceptado, las 3 CONCLUIDAS; AJUSTE 20k en la última y 30k en la segunda (SQL). Anular → las 3 vuelven.
  7. Descuento ≤ 0,5 % → sin confirmación extra (comportamiento de hoy).

## Auditoría del plan (paso 5)

Ejes A y B coincidieron en dos mayores, los dos incorporados: reparto entre varias notas (punto 5) y
error de carga convertido en descuento (puntos 4 y 6). Verificados por ellos sin riesgo: contrato GraphQL,
otros clientes (PWA/mobile no arman AJUSTE), desktop viejo, rol acotado, anulación (revierte el AJUSTE con
`aporte`, dentro del límite de antigüedad de anulación), derivar el tipo del signo.

Seguimiento, fuera de esta fase: `detalleDePago` muestra «Imputado» 592.000 sin separar el descuento, y
suma los aumentos en vez de restarlos (anterior). Pago parcial + descuento a la vez (bajar «Monto a pagar»
y marcar descuento) queda permitido: la solicitud termina PARCIAL con el descuento aplicado.

## Resultado de las pruebas (2026-12-12, desktop web + central de develop en 8081, usuario MR, caja 1)

Solicitudes de prueba 193–196 (`ZZPRUEBA-DESC-*`), canceladas al terminar; saldo de la caja igual al inicial.

1. OK — 592.000 con 562.000: casilla «30.000 (5,1 % de la deuda) como descuento», faltante visible, Revisar
   deshabilitado sin marcar; confirmación aparte; solicitud CONCLUIDA, CAJA_MAYOR 562.000 + AJUSTE 30.000 descuento.
2. OK — pago por encima (150.000 de más): sin ajuste, Revisar deshabilitado.
3. OK — Gastos: faltante de 12,5 % sin ajuste; de 0,25 % sigue ofreciéndolo.
4. OK — anular los dos pagos: las 4 vuelven a SOLICITADO con monto_pagado 0, líneas anuladas, caja restaurada.
5. OK — rol acotado (simulado en memoria): sin casilla, faltante visible, Revisar deshabilitado.
6. OK — 3 notas 100k+100k+20k, 170k efectivo: AJUSTE 20k en la DESC-4 y 30k en la DESC-3 (+70k efectivo), las 3 CONCLUIDAS.
7. OK — descuento de 2.000 (0,3 %): se registra sin confirmación extra.

Ajuste durante la prueba: el porcentaje de la confirmación salía con punto («5.1»); se formatea con coma.

## Qué queda sin verificar

- Producción: si la solicitud de 592.000 quedó PARCIAL con 30.000 por el atajo (SQL de solo lectura que
  corre Franco).
- Descuento en otros modos (fuera de alcance por decisión).
