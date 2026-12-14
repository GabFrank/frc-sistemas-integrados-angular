# Plan: lista de Lotes DE legible

Rama `fix/lote-de-lista-legible` (desktop, desde `develop` c2041cf0). **Depende del central**
`fix/lote-de-documentos-por-lote` (ver «Orden de despliegue»).

## Problema

La pestaña **Lotes DE** (`list-lote-de.component`, menú ADMIN) muestra en la columna «Respuesta sifen» el
XML bruto que devolvió SIFEN al lote (`lote_de.respuesta_sifen`, hasta ~6 KB). Ocupa casi toda la tabla y no
dice nada de un vistazo. No se ven los documentos del lote ni su CDC: el CDC es de cada documento, y un lote
tiene varios. El menú «⋮» tiene «Editar» y «Ver documentos», pero los dos botones no tienen `(click)`.

Formas reales de `respuesta_sifen` (base local, 12/12):

- al enviar: `rResEnviLoteDe` con `dCodRes` 0300 y `dMsgRes` «Lote recibido con éxito»;
- al consultar: `rResEnviConsLoteDe` con `dCodResLot` 0362 «Procesamiento de lote {…} concluido» y un
  `gResProcLote` por documento (`id` = CDC, `dEstRes` Aprobado/Rechazado, `gResProc/dCodRes` + `dMsgRes`).

## Cambios

1. **Columna «Resultado» en lugar de «Respuesta sifen».** Una función pura `resumirRespuestaSifen(xml)`
   (`lote-de/resumen-respuesta-sifen.ts`) lee con `DOMParser` y busca por nombre local, sin depender del
   prefijo (`getElementsByTagNameNS('*', …)`):
   - consulta (`rResEnviConsLoteDe`): `dCodResLot` · y, si hay `gResProcLote`, el conteo «N aprobados, M
     rechazados» en lugar del mensaje («Procesamiento de lote {…} concluido» no dice nada). Aprobado cuenta
     todo `dEstRes` que empieza con «Aprobado» (incluye «Aprobado con observación»). Sin `gResProcLote`
     (0360/0361), el `dMsgResLot`.
   - envío (`rResEnviLoteDe`): `dCodRes` · `dMsgRes`, **hijos directos** de ese elemento (nunca el `dCodRes`
     de un documento, que vive dentro de `gResProc`).
   - `parsererror`, XML sin ninguno de esos dos elementos (SOAP `env:Fault`, HTML del F5) o texto plano:
     los primeros 80 caracteres sin etiquetas.

   La celda muestra, por ejemplo, `0362 · 3 aprobados, 1 rechazado` o `0300 · Lote recibido con éxito`.
   Se calcula una vez por página (en `alCargar`) y se guarda en un mapa por clave `${id}-${sucursalId}`
   (la PK de `lote_de` es compuesta); el template lee el mapa, no llama funciones.
   `respuesta_sifen` es la **última** respuesta guardada: un lote en ERROR_RED puede mostrar «0300 · Lote
   recibido con éxito» de un envío anterior. El chip de estado sigue al lado y es el que manda.
2. **Fila desplegable con los documentos del lote.** Al hacer clic en la fila (o en el ícono de la última
   columna) se despliega el detalle, con la animación `detailExpand` que el componente ya declara y el
   patrón `multiTemplateDataRows` de `analisis-diferencia`. Los documentos se piden una sola vez por lote con
   `documentoElectronicosPorLote(loteId, sucursalId)` (`requireVerSifen`, #716; la pantalla ya exige ADMIN).
   La firma es igual en los tres canales, pero la query **falla siempre** en todos (JPQL con un nulo sin
   tipo; visto en la prueba por pantalla del 13/12): la arregla el PR del central. La query pide solo `id`,
   `sucursalId`, `cdc`, `tipoDocumento`, `numeroDocumento`, `estado`, `codigoRespuestaSifen`,
   `mensajeRespuestaSifen` y `fechaEmision` (nunca `xmlFirmado`/`xmlOriginal`), con `silentLoad` y un
   spinner dentro de la fila, sin el diálogo «Buscando...».
   Estado por clave `${id}-${sucursalId}`: fila desplegada, caché de documentos y «cargando» (un doble clic
   no dispara dos queries; una respuesta tardía de un lote ya plegado se guarda en su clave y no pisa a
   otro). Si la query falla: no se guarda nada en la caché, la fila dice «No se pudieron cargar los
   documentos» y al volver a desplegar se reintenta. Al paginar o filtrar llegan objetos nuevos y el
   despliegue se pliega (esperado). Columnas: CDC (con botón copiar, `cdkCopyToClipboard`), tipo, número, estado, respuesta (código ·
   mensaje), fecha de emisión. Debajo, el XML completo en un `<details>` cerrado, con salto de línea entre
   etiquetas y botón copiar.
3. **Quitar los botones muertos**: el menú «⋮» con «Editar» (sin acción y sin uso: un lote no se edita a
   mano) y «Ver documentos», y el botón «Ver documentos» del encabezado (`[isCustom]` + `customName` de
   `app-generic-list`, sin `(customFunction)`). Los reemplaza el despliegue; en lugar de la columna «⋮» va
   un ícono expandir/plegar.

La columna Sucursal y el filtro por sucursal ya están en `develop` (#772).

## Datos nuevos

Ninguno. La query nueva solo lee campos que el central ya expone. Lectura del CDC: `DocumentoElectronico.cdc`.

## Fases

- **Fase 1** (un commit): los tres cambios + `resumen-respuesta-sifen.spec.ts` con: envío 0300 (con
  `&#233;`), consulta con aprobados y rechazados (cada documento trae su `dCodRes`: no tiene que ganar al
  del lote), «Aprobado con observación», consulta 0361 sin `gResProcLote`, sin prefijo / con otro prefijo,
  `env:Fault`, HTML bien formado, texto plano, `null`.

## Tests y verificación

- Spec del resumen, corrida sola con Karma (`ng test --include`). El CI del desktop no corre Karma.
- `npm run check` (gate obligatorio del desktop) leído del log.
- Por pantalla, contra el central local con la base `bodega` local (283 mil lotes): un lote PROCESADO, uno
  PROCESADO_CON_ERRORES (ver que el documento rechazado muestra 1002), uno RECHAZADO y uno EN_PROCESO
  (respuesta de envío); desplegar y plegar; copiar el CDC; abrir el XML; paginar con un lote desplegado;
  buscar por id + sucursal; dos lotes con el mismo id en sucursales distintas en la misma página; y el
  error de la query de documentos (central apagado al desplegar: aviso, y reintento al volver a desplegar).
  `documentoElectronicosPorLote` nunca la llamó ningún cliente: la prueba por pantalla es su primera
  ejecución real (el código del resolver y del repositorio es idéntico en develop y master).

## Orden de despliegue

En cada canal, el central con `fix/lote-de-documentos-por-lote` antes que este desktop (develop → alpha,
release/beta, master). Un desktop con este cambio contra un central sin el fix muestra «No se pudieron
cargar los documentos» en todos los lotes (no rompe nada más: el resumen y el XML sí se ven).

## Sin verificar

- Lotes en ERROR_ENVIO, ERROR_RED o ERROR_PERMANENTE: la base local no tiene ninguno. El central solo
  escribe `respuesta_sifen` con la respuesta bruta de SIFEN (`SifenService.java:445`, `:497`), así que
  guardan la última respuesta recibida, o nada; los casos `env:Fault` y HTML del spec cubren lo raro.

## Auditoría del plan (paso 5)

- **Eje A (contrato):** query y campos iguales en los tres canales del central; el filial no la expone y
  la pantalla pide con `servidor=true` (central), igual que hoy; nadie más usa lo que se quita (desktop y
  PWA). Hallazgos: botón «Ver documentos» del encabezado también muerto → incorporado al punto 3; la query
  nunca se ejecutó desde un cliente → anotado en la prueba.
- **Eje B (estado):** prefijo `ns2:` y `dCodRes` de un documento confundido con el del lote → punto 1;
  «Aprobado con observación» → punto 1 y spec; clave compuesta `(id, sucursal_id)` para resumen, caché y
  fila desplegada → puntos 1 y 2; fallo que quedaba como «sin documentos» → punto 2; diálogo modal en cada
  despliegue, doble clic, campos pesados → punto 2; supuesto falso sobre ERROR_* → «Sin verificar».
