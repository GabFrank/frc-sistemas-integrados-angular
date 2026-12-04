# Plan — #841: línea de cobro en otra moneda queda en NaN (PDV en otra moneda)

Rama: `fix/pdv-cobro-otra-moneda-nan` (desde `origin/develop`). Solo desktop.

## Causa

`pago-touch.component.ts`: al cambiar de moneda, el campo `valor` se carga con `(...).toFixed(2)` (string).
`addCobroDetalle` con `esOtraMoneda` redondea con `redondearEnMoneda` → `redondearMonto` → `aDecimal`, que
devuelve `null` para un no-número: `item.valor = NaN`, y `valorParcialPagado += NaN` corrompe el saldo.
El teclado numérico y cualquier otro `setValue` también pueden dejar texto en el control.

## Fase 1 (único commit de código)

1. `addCobroDetalle`: convertir `valor` a número (`Number`) cuando no es `null` (null sigue frenado por
   `Validators.required`). Arregla todas las entradas en el único punto que las consume.
2. Defensa: si `valor` no es un número finito, no agregar la línea y avisar (`openWarn`), sin `return`
   (el reset del final corre igual, como `sinCotizacion`).
3. Cambio de moneda: `Number((...).toFixed(2))`, para que el control nunca tenga texto. Se conserva el
   `toFixed(2)` (no `redondearEnMoneda`) para no cambiar lo que ve el PDV en guaraníes.

Tests: `pago-touch/valor-texto-otra-moneda.spec.ts` (Karma, patrón `Object.create` de
`cotizacion-delivery.spec.ts`): «462.90» en R$ con PDV en USD queda 462.9 y el saldo es finito; un valor no
numérico no agrega línea. Revertir el fix y ver que falla.

## Datos nuevos

Ninguno (sin GraphQL, sin migración, sin backend).

## Prueba por pantalla

PDV en USD (sucursal local con la moneda del PDV en DÓLAR): cobro con TARJETA en R$ y EFECTIVO en R$ y Gs.;
el cupón muestra el monto, saldo y vuelto correctos. Regresión con PDV en Gs.

## Auditoría del plan (paso 5)

- Eje A: no hay otra fuente de texto en `valor` además del `toFixed`; el replay de delivery (`c.valor` de GraphQL)
  también pasa por `addCobroDetalle` y queda convertido. Riesgo tomado: la defensa no avisa si ya avisó
  «sin cotización» (`valorInvalido` excluye `sinCotizacion`).
- Eje B: la defensa va en la condición, antes de `valorParcialPagado +=` (no se contamina el saldo); al cortar se
  recarga el saldo en el campo. `' '` → 0 descartado: el campo tiene `currencyMask` y una línea de 0 ya pasa hoy.
  Datos ya guardados con NaN (llegan como null): sin verificar en prod, ver abajo.

## Auditoría del diff (paso 8)

N/A para los 3 fijos y los condicionales: el diff es solo `pago-touch.component.ts` (sin resolver, sin migración,
sin GraphQL, sin release ni replicación).

## Pruebas (pasos 9 y 10)

- Karma: `valor-texto-otra-moneda.spec.ts` 2/2 + `cotizacion-delivery.spec.ts`; con el fix revertido fallan los 2.
- `npm run check` verde.
- Pantalla (filial propio de develop en 8092, sucursal 24 con PDV en DOLAR, R$/US$ con 2 decimales, venta con
  tarjeta habilitada; todo restaurado): TARJETA R$ con saldo autocompletado → línea 76,09 y saldo 0 (venta 79380);
  TARJETA R$ 200 + EFECTIVO Gs. 100.000 + TARJETA R$ 93,48 tras cambiar de moneda → cupón «A cobrar 93,48 R$»,
  `venta_tarjeta` con monto 200,00 y 93,48 (venta 79381); EFECTIVO R$ 100 con vuelto −27.500 Gs. (venta 79382);
  texto no numérico → aviso, sin línea, saldo intacto. Regresión con PDV en Gs.: TARJETA R$ 78,26, cupón con monto.

## Sin verificar

- Impresión del ticket (Electron-only).

Verificado el 04/12: 0 líneas de `cobro_detalle` con `valor` null o NaN en el central de farmacia y en la filial 3
(Itaipú). No hay datos que reparar. Aparte: 1 Gs. de saldo al cobrar todo en otra moneda → issue #843.
