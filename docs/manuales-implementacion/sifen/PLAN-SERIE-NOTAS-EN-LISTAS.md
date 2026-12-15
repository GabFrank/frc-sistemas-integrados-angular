# Plan — Serie real de las notas en las listas (#875)

Rama: `fix/sifen-lista-notas-serie` (desde `develop`). Solo desktop; el central no cambia.

## Problema

`list-nota-credito` y `list-nota-remision` arman el número como `001-001-<n>`, con establecimiento **y** punto
de expedición fijos, y lo calculan llamando a `numeroFormateado(nota)` desde el template (regla 1 del repo). La
NC n.º 1 de la Sucursal KM2 es `021-001-0000001` (CDC) y la lista muestra `001-001-0000001`; la NR n.º 1 del
depósito 13 es `001-002-0000001` y la lista muestra `001-001-0000001`. Lo mismo en el nombre del PDF que abre
«Imprimir nota de remisión» de la lista de transferencias.

## Cambio

Misma fuente y misma regla que el KuDE del central (#769, PR central #781) y que el `dEst` del XML:

- `commons/core/utils/serieSifenUtils.ts`: `numeroDocumentoSifen(timbradoDetalle, numero)` —
  establecimiento = `timbradoDetalle.sucursal.codigoEstablecimientoFactura` a 3 dígitos, punto =
  `timbradoDetalle.puntoExpedicion` a 3 dígitos; vacío o no numérico → `001` (como
  `SifenTimbradoHelper.codigoEstablecimiento` y `KudeNota*Service.numeroFormateado`).
- Query nueva `timbradoDetalle(id, sucId) { id puntoExpedicion sucursal { id codigoEstablecimientoFactura } }`
  (`TimbradoDetalleSerieGQL`) + `TimbradoService.onGetSerie(id, sucursalId)`, silenciosa (lectura de fondo).
  La query existe en el central desde oct/2025 (`fe96dba87`): está en todos los canales, sin orden de despliegue.
- Las dos listas: `numeroPorNota['<sucursalId>-<id>']` (la PK de la nota es compuesta) se vacía y se llena al
  cargar cada página, con **una consulta por par (timbradoDetalleId, sucursalId de la nota)** distinto. Las
  respuestas de una carga anterior se descartan (contador de carga). El template lee el mapa; `nombreArchivo` y el
  aviso de «Anular» también. Mientras carga la celda queda vacía. Nota sin timbrado o timbrado `null` →
  `001-001-<n>`, lo mismo que imprime el KuDE; si la consulta **falla**, solo el número (`0000001`), sin inventar
  una serie. La consulta va con `silentLoad`, `sinAviso` y `graphError.show:false`: sin «Buscando…» ni un aviso
  por timbrado.
- Lista de transferencias: `notaRemisionPorTransferencia` (la que se consulta al hacer clic) pide
  `timbradoDetalleId`; al imprimir se consulta la
  serie y recién ahí se abre la impresión (sin serie si la consulta falla).

Fuera de alcance: `TimbradoDetalleByIdGQL` (sin uso y sin `sucId`, no valida contra el central).

## Fases

1. **Fase única** — `fix(sifen): mostrar la serie real de las notas en las listas`.
   - Test: `serieSifenUtils.spec.ts` (sucursal 21 → `021-…`, punto `2` → `…-002-…`, sin sucursal/timbrado,
     código vacío o no numérico → `001`, sin número → `''`).

## Persistencia y datos nuevos

N/A: sin migración ni campos nuevos. Se leen `sucursal.codigo_establecimiento_factura` y
`timbrado_detalle.punto_expedicion`, que ya escriben el alta de sucursal y de timbrado y ya lee el central.

## Pruebas de runtime

Desktop web contra el central local: listas de NC (KATUETE 1 → `008-001-0000001`) y NR (NUEVA ESPERANZA SAN
ANTONIO → `009-001-0000001`; DEPOSITO AQUARIO → `001-002-…`), nombre de la pestaña del PDF, texto del diálogo
de «Anular» (cancelar sin confirmar), e «Imprimir nota de remisión» desde transferencias.

## Auditoría del plan (paso 5)

- Eje A: query, campos y `NotaRemision.timbradoDetalleId` existen en develop, release/beta y master; regla igual
  a la del central; no hay otros `001` fijos (la PWA no muestra números de nota). Riesgo: `sucId` debe ser el de
  la nota y agrupar por el par → aplicado.
- Eje B: (1) serie falsa mientras carga o al fallar → aplicado a medias: vacío mientras carga, sin serie si falla;
  `001-001` solo cuando no hay timbrado (igual que el KuDE). (2) respuestas fuera de orden / ids repetidos entre
  sucursales → aplicado (clave compuesta, mapa nuevo por carga, descarte por contador). (3) un snackbar por
  consulta en error GraphQL → aplicado (`graphError.show:false`). (4) doble clic en «Imprimir nota de remisión»
  de transferencias → no aplicado: la falta de guarda es previa y la consulta agregada es una sola y corta.

## Prueba de runtime (hecha)

- La primera versión agregaba el campo a `notasRemisionPorTransferencias`, pero imprimir usa la nota de
  `notaRemisionPorTransferencia`: el PDF salía `KUDE-NR-001-001-…`. Corregido y vuelto a probar.
- «Todas» con sucursales mezcladas: una consulta de serie por timbrado (2 para 3 notas de 2 sucursales).

## Sin verificar

- Electron (las listas no tocan IPC; la prueba fue en el desktop web).
