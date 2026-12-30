# Recibo de vale antes del pago

**Problema.** Desde la v4.17.0 (commit `3f439bf8`, #794) «Imprimir recibo» de RRHH → Vales solo se habilita en
CONFIRMADO o DESCONTADO. RRHH usa ese papel **antes** de pagar: el funcionario lo firma para retirar la plata.

**Decisión de Franco (29/12/2026).** Volver a habilitar el recibo actual en SOLICITADO, con una sola firma. Se descartó un
comprobante aparte («Solicitud de vale») con segunda firma al cobrar.

## Fase única — desktop

- `list-vale.component.html`: el botón se deshabilita solo con el vale ANULADO.
- Manual de RRHH: se imprime antes de pagar, y se reimprime si cambia el monto y se rompe si se rechaza o anula.

Sin migración, GraphQL ni datos nuevos. `N/A para central y filial porque imprimirReciboVale no mira el estado`
[ev: `ReporteRrhhService.reciboValeBase64`]. Vuelta atrás: revertir el commit.

## Riesgo aceptado

Si se baja el monto (`cambiarMontoVale`) después de imprimir, el papel firmado queda con el anterior. Quien paga compara
el papel con la pantalla; el recibo lleva el número del vale.

Lo mismo si el vale se rechaza o se anula después de firmar: el pago lo frena el central (`ValeService.confirmar`,
`ValeTesoreriaService`), pero el papel hay que romperlo. Lo dice el manual.

## Pruebas

- `npm run check` y build de producción.
- Por pantalla: SOLICITADO, CONFIRMADO y DESCONTADO imprimen; ANULADO no.
- Sin test de template: `list-vale.component.spec.ts` prueba los roles con template vacío y la condición es una comparación.

**Resultado (29/12/2026, central alpha):** build de producción sin errores. En pantalla, 13 vales: SOLICITADO, CONFIRMADO y
DESCONTADO habilitados; ANULADO y RECHAZADO bloqueados. Vale SOLICITADO sin motivo ni moneda: PDF A4 visto en el visor.
Tickets de 58 y 80 mm generados (PDF y ESC/POS), sin imprimir en papel.

## Fuera de este cambio

- El recibo de un vale en otra moneda sale en guaraníes (`ReporteRrhhService.reciboValeBase64`, central). Ya pasaba.
- El central no mira el estado: con la lista desactualizada se puede imprimir un vale ya anulado. Ya pasaba.
- Reemplaza lo decidido sobre el recibo en `PLAN-VALES-POR-SOLICITUD-794.md` (central).
