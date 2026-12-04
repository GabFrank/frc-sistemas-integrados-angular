# Plan — #843: cobrar todo el saldo en otra moneda deja un residuo y no deja finalizar

Rama: `fix/pdv-saldo-residual-otra-moneda` (desde `origin/develop`, con #844). Solo desktop.

## Causa

`pago-touch.component.ts`: la línea en otra moneda se cobra redondeada a lo que esa moneda permite (`toFixed(2)` al
proponer el saldo; `redondearEnMoneda` con el PDV en otra moneda). Al volver a la base,
`valorParcialPagado += valor × factor` deja un residuo (90.000 Gs. / 1.150 = 78,2608… → R$ 78,26 → 89.999 Gs.).
`saldoCerrado` en una base sin decimales solo acepta 0 exacto (decisión explícita de su comentario), así que el
cobro queda abierto por 1 Gs. Existe desde antes del PDV en otra moneda (`master` tiene el mismo `toFixed(2)` y
`saldo == 0`).

El filial no valida que la suma de las líneas iguale el total (`PdvCajaService` solo suma por moneda): cerrar con
un residuo menor que la unidad cobrable ya pasa hoy con el PDV en USD (tolerancia 0,005 US$).

## Fase 1 (único commit de código)

1. `moneda-pdv.util.ts`: función pura `saldoTrasLinea(saldoBase, monedaLinea, factor)`. Si `|saldoBase|` es menor
   que `0,5 × 10^-max(decimales, 2) × factor` (media unidad de la moneda de la línea, con tope en 0,005 de esa
   moneda: el redondeo del monto propuesto con `toFixed(2)`), devuelve 0. Si no, el saldo tal cual. El tope evita
   que una moneda con decimales mal cargados en 0 cierre pagos parciales (eje B).
2. `pago-touch`: método `saldoBase(linea?)`: el saldo es 0 si `saldoTrasLinea` lo cierra con alguna línea del cobro
   (más la que se está agregando); si no, `data.valor - valorParcialPagado`. Reemplaza los 12 cálculos crudos `data.valor -
   valorParcialPagado` (cambio de moneda, descuento precargado, billetes, aviso de monto inválido, agregar línea,
   borrar línea guardada y no guardada, reversión de un delivery). Como sale del estado actual, borrar o revertir
   una línea recalcula con las que quedan (eje A, riesgos 1–4). Al borrar, la línea sale de la lista antes de recalcular.
3. `valorParcialPagado` no se toca: sigue siendo la suma real de las líneas.
4. `saldoCerrado` no cambia.

Tests: `moneda-pdv.util.spec.ts` (`saldoTrasLinea`: R$ 2 decimales en Gs., US$ en Gs., Gs. en Gs., negativo, sin
factor, decimales 0 con tope) y un spec de `pago-touch` con el ejemplo de la issue (cerrar, y reabrir al borrar).
Revertir y ver que fallan.

5. `edit-delivery-dialog.component.ts` (cobro desde la lista de deliverys): la misma regla dentro de `saldoActual(linea?)`
   (decidido por Franco: entra en este PR).

## Datos nuevos

Ninguno.

## Efecto en caja

La venta cierra con las líneas como se cobraron. El arqueo del filial (`PdvCajaService`) suma por moneda lo que el
cajero recibió y nunca contra el total de la venta: no aparece faltante. Queda una diferencia de redondeo entre el
total de la venta y la suma de las líneas en la base (1 Gs. en el ejemplo; como máximo 0,005 de la moneda de la
línea: ~6 Gs. en R$, ~31 Gs. en US$). Un sobrepago de ese tamaño tampoco pide vuelto. Es lo que ya pasa con el PDV
en USD.

## Auditoría del plan (paso 5)

- Eje A: el saldo crudo se recalcula en 12 lugares (borrar línea, reversión de delivery, billetes, cambio de
  moneda, descuento precargado): corregir solo el control `saldo` dejaba volver el residuo → `saldoBase()` único.
  Convenio/firma y `cerrarConRespuesta` leen el control o solo las líneas: sin contradicción. Copia en
  `edit-delivery-dialog` → pendiente de decisión.
- Eje B: sin tope, decimales mal cargados agrandan la tolerancia (R$ con 0 → ~575 Gs.) → tope 0,005 de la moneda.
  Sobrepago chico sin vuelto: documentado. Arqueo por moneda: sin faltante. Rollback trivial.

## Auditoría del diff (paso 8)

- MEDIO, corregido: tomar solo la tolerancia de la última línea dejaba abierto R$ 39,13 + 45.000 Gs. (resto 0,5 Gs.)
  → alguna línea del cobro. Test «el resto de la línea en R$ cierra aunque después se cobre en guaraníes» (falla con
  solo la última). Efecto: una diferencia menor que medio centavo de cualquier moneda cobrada se da por cobrada.
- BAJO, sin cambio: «vuelto para» del delivery sigue sobre el saldo crudo (pasos de 100.000/100: cosmético).
- BAJO, corregido: el comentario del test de decimales en 0 (5,75 Gs., no 575).

## Prueba por pantalla

Filial propio de develop (sucursal 24). PDV en Gs.: TARJETA y EFECTIVO por todo el saldo en R$ y en US$ con el monto
propuesto → saldo 0, finaliza. Borrar esa línea → el saldo vuelve al total. Pago parcial en R$ → sigue pidiendo el
resto. Vuelto en R$. PDV en USD: Gs. y R$.

## Sin verificar

- Impresión del ticket (Electron-only).

## Resultado (04/12, filial de develop en la 24, R$ 1.150 / US$ 6.250, R$ y US$ con 2 decimales como en farmacia)

- PDV en Gs.: R$ 78,26 por 90.000 → saldo 0 (pagado 89.999), Finalizar habilitado; borrar la línea → 90.000.
- R$ 50 efectivo → saldo 32.500 (sigue abierto); tarjeta R$ 28,26 → 0; venta 79383 CONCLUIDA, cobro 90.000, líneas 50 y 28,26.
- Delivery nuevo 95.000 (con envío): R$ 82,61 (sobrepago 1,5) → saldo y vuelto 0; borrar → 95.000. Alta cancelada.
- PDV en USD: tarjeta R$ 78,26 por 14,40 US$ → 0; venta 79384.
- Vuelto: R$ 100 por 90.000 → −25.000 Gs., vuelto en Gs. → 0; venta 79385.
- Karma: 24/24 (3 specs); con el fix anulado fallan los tests del cierre.
- Entorno restaurado (decimales en 0, sin fila PDV, localStorage, servidores apagados).
- Sin probar por pantalla tras la auditoría: el orden R$ → Gs. (cubierto por Karma).
