# Plan — «Saldo por moneda» con una escala por moneda (dashboard Financiero)

Rama: `fix/financiero-dashboard-saldo-por-moneda` (desde `develop`). Solo desktop.

## Problema

El gráfico «Saldo por moneda (efectivo vs banco)» del dashboard Financiero
(`financiero-dashboard.component.ts`, `armarGrafico`) pone todas las monedas en **un solo eje Y
lineal**, cada una en su unidad (`saldoConsolidadoTesoreria` del central no convierte). El
guaraní (cientos de millones) fija la escala y las barras de USD/BRL/ARS (miles) quedan por debajo
de un píxel: en bodega solo se ven las del guaraní. No es a propósito.

## Decisión (Franco, 2026-12-11)

Opción 1: **un panel por moneda**, cada uno con su propio eje Y, dentro de la misma tarjeta.
Descartadas: convertir a guaraníes (2) y barras al 100% (3).

## Fase única

`armarGrafico(saldos)`:

- Monedas con efectivo y banco en 0 no se dibujan (antes ya eran invisibles; un panel vacío solo
  ocupa lugar). Si no queda ninguna, «sin datos» como hoy.
- Un `grid` por moneda, repartidos a lo ancho (`left`/`width` en %), con `containLabel`.
- Por grid: `xAxis` categoría `[moneda]`, `yAxis` valor con `formatoEjeCompacto`, y dos series
  `Efectivo` y `Banco` con su `xAxisIndex`/`yAxisIndex`. Mismos nombres en todos los grids para
  que la leyenda única prenda/apague las de todas las monedas.
- Colores, `barMaxWidth`, tooltip por eje y leyenda: los de hoy.
- Etiquetas del eje Y con `Intl.NumberFormat('es-PY', { notation: 'compact', maximumFractionDigits: 1 })`
  propio de este gráfico, **no** con `formatoEjeCompacto`: esa redondea a entero (1.500 → «2k», dos
  ticks iguales en un eje 0–2.000) y no trata negativos. Hasta hoy no se veía porque las monedas
  chicas no tenían eje propio. No se cambia la compartida: la usan otros 16 gráficos.
- El filtro de monedas en 0 va **antes** de armar los grids y usa el mismo predicado que
  `serieHayDatos`, así el «sin datos» no cambia. Los KPIs siguen recibiendo `res.saldo` sin filtrar.

Nada más cambia: HTML, KPIs, backend y modelo quedan igual.

### Datos nuevos

Ninguno: ni campo, ni columna, ni clave. Se dibuja lo que ya devuelve `saldoConsolidadoTesoreria`.

### Tests

`N/A para desktop porque su CI no corre tests y no hay batería confiable` (ciclo §1 paso 7/9).
Gate: `npm run check`. Prueba por pantalla: dashboard Financiero en `ng serve -c web` contra el
central local, con saldos en dos o más monedas de magnitudes distintas (efectivo solo y efectivo +
banco), comprobando que cada moneda muestra sus barras y que la leyenda apaga en todas.

Casos de la prueba por pantalla (base local: GUARANI 34,4 M efectivo + 3 M banco, REAL 6.790 y
DOLAR 100 solo efectivo): las tres monedas con barras; leyenda «Banco» apagada en todos los
paneles; tooltip de cada panel con su moneda; «Actualizar» sin paneles viejos; un saldo con
decimales en el eje (ticks de 1.500) y uno negativo, simulados en memoria.

## Fase 2 — el dashboard no scrollea (Franco, 2026-12-11)

«Próximos vencimientos» queda cortado abajo y no se llega con la rueda. No es la lista (5 ítems en
268 px, bajo su `maxAlto` de 300 px): es la página. El `:host` mide el alto de la pestaña (794 px)
con contenido de 1.036 px, sin `overflow`, y el contenedor de la pestaña tiene `overflow: hidden`.
Arreglo: `overflow: auto` en el `:host` de `financiero-dashboard.component.scss`, como ya tienen
`dashboard-rrhh`, `cheques-dashboard` y `caja-virtual-dashboard`. Prueba: con la ventana a 920 px de
alto, la rueda baja hasta el final de «Próximos vencimientos».

Otros 11 `*dashboard*.component.scss` no tienen `overflow`; no se tocan acá (algunos pueden
scrollear por un contenedor interno). Queda anotado para revisar aparte.

## Auditoría del plan (paso 5)

- Eje A: sin propagación. `armarGrafico`/`serieOpciones` son privados; tarjeta y shell no cambian;
  ngx-echarts hace `setOption(..., notMerge=true)`, así que «Actualizar» no deja grids viejos.
  A mirar en pantalla: tooltip `axis` con varios grids y ancho útil con `containLabel`.
- Eje B: `formatoEjeCompacto` duplica ticks en ejes chicos y no trata negativos → formateador propio
  (arriba). Filtro con el mismo predicado que `serieHayDatos`. Rollback: solo front, revertir el
  commit.

## Sin verificar

- Datos reales de bodega (el acceso a producción lo rechaza el clasificador): se reproduce en local.
- Con muchas monedas (más de 5) los paneles quedan angostos; hoy hay 4.
