# Plan: parámetros de sí/no en Configuración de RRHH

Rama `fix/rrhh-configuracion-selector-si-no`, desde `develop`. Solo desktop.

## Problema

`VALE_EXIGIR_DATOS` (central, `V306.1`, tipo `BOOLEAN`) no está en `configuracion-rrhh-catalogo.ts`. Cae en
«Otros» y `armarCampo` le da el widget `number`: un campo numérico no deja escribir `true`, así que no se puede
encender desde la pantalla. Le pasaría igual a cualquier `BOOLEAN` futuro sin catalogar.

## Cambio (una fase)

1. `panel-configuracion-rrhh.component.ts`, `armarCampo`: una clave sin catálogo de tipo `BOOLEAN` usa el widget
   `toggle`, el selector Sí/No que la pantalla ya tiene. `STRING` sigue en texto y el resto en número.
2. Mismo archivo, `parseValor`: el `toggle` lee el valor como el central (`getBoolean`: sin espacios y sin
   distinguir mayúsculas), para no mostrar «No» un parámetro que el central toma como encendido.
3. `configuracion-rrhh-catalogo.ts`: `VALE_EXIGIR_DATOS` como `toggle`, en la sección «General».
4. `configuracion-rrhh-help.ts`: título y explicación de `VALE_EXIGIR_DATOS`.

## Datos nuevos

Ninguno. `VALE_EXIGIR_DATOS` ya existe: lo escribe esta pantalla (`saveConfiguracionRrhh`) y lo lee
`RrhhMobileService` en el central. Sin migración, sin cambio de GraphQL.

## Pruebas

- `npm run check` (AOT). El desktop no tiene batería de tests en su CI.
- Por pantalla contra el central local: el parámetro se ve como Sí/No; encender guarda `true`; apagar guarda
  `false`; al reabrir muestra lo guardado; con `TRUE` y con vacío en la base muestra Sí y No; una clave `BOOLEAN`
  sin catálogo cae en «Otros» como Sí/No; si el guardado falla, vuelve al valor anterior.

## Vuelta atrás

Volver a la versión anterior del desktop: el valor guardado sigue siendo `true`/`false`. Contra un central sin
`V306.1` el parámetro no aparece (`armarCampo` devuelve null).
Un desktop anterior sigue mostrando el campo numérico: si alguien escribe `1`, el central lo toma como apagado.

## Auditoría del plan (24/12/2026)

- Aplicado: `parseValor` tolera un valor nulo; sin eso la pantalla quedaba cargando.
- Sin cambio: con valor nulo, `PENALIZACION_AUTO_TARDANZA` se ve «No» y el central usa `true`. Solo pasa si se borra el
  valor por SQL.
- Fuera de alcance, previo: si la red tarda más de 10 s y se cierra el aviso de carga, se puede volver a cambiar un
  campo mientras el primer guardado sigue en curso, y el segundo cambio no se envía. Vale para todos los campos.
- Auditoría del diff: N/A en los tres ejes fijos; no toca resolvers, esquema ni operaciones GraphQL.

## Resultado

`npm run check` verde. Por pantalla contra el central local, todos los casos de «Pruebas» dieron lo esperado.
