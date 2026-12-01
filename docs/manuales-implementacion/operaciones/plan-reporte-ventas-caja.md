# Plan — Reporte PDF de las ventas de una caja

Ramas: `feature/caja-reporte-ventas` en desktop (desde `develop` 9fb6e33d) y en central.

## Pedido

En la pantalla administrativa de una caja (diálogo de caja → **Ver Ventas** → pestaña
«Ventas de la caja N», `ListVentaComponent`) poder generar un reporte **PDF** de las ventas de esa
caja, parecido al `Reporte de ventas - Ruta 7.xlsx` que Franco armó a mano: datos de la caja
arriba (sucursal, cajero, apertura y cierre con fecha y monto, ID de caja, cantidad y total) y la
lista de ventas abajo. Excel descartado por Franco (2026-12-01): solo PDF.

## Lo que ya existe (no se reescribe)

- Central: query `reporteGenericVentas` (`VentaGraphQL.java`) → `reporte-ventas.jrxml`
  (apaisado), **ya acepta `idCaja`** y trae todas las ventas sin paginar, con forma de pago,
  moneda, estado, total Gs, resumen por forma de pago, descuentos y canceladas (no suman).
- Desktop: `VentaService.onReporteGenericVentas(...)` la llama y abre el PDF en la pestaña
  «Reportes». Hoy la usa solo la lista general de ventas (`generic-list-venta`, con `idCaja` null).

El Excel de referencia es un subconjunto de esto. Lo que le falta al PDF es el bloque de la caja.

## Fases

**Fase 1 — central** — `feat(caja): datos de la caja en el reporte de ventas`

1. `VentaGraphQL.reporteGenericVentas`: si viene `idCaja` (con `sucId`), leer la caja
   (`pdvCajaService.findById(idCaja, sucId)`) y pasar al reporte: ID de caja, cajero
   (`usuario.persona.nombre`), fecha y monto Gs de apertura, fecha y monto Gs de cierre (montos
   con `ConteoResolver.totalGs`, lo mismo que muestra la pestaña; «Abierta» si no tiene cierre).
   Sin `idCaja`, todo igual que hoy.
2. `ImpresionService.imprimirReporteGenericVentas`: parámetros nuevos opcionales para la caja.
3. `reporte-ventas.jrxml`: bloque «Caja» en el título, solo cuando hay caja
   (`printWhenExpression`). **Alto de la banda calculado con el bloque**: Jasper recorta sin error
   y deja el texto vacío (memoria jrxml-alto-insuficiente). Montos con el formato que ya usa el
   reporte.
4. Test: el resolver con `idCaja` pasa los datos de la caja; sin `idCaja` no los pasa ni lee caja.
   Un test que llene el `.jrxml` (fill real) y verifique que el texto del bloque aparece en el PDF.

Sin migración ni cambio de schema: `idCaja` ya está en el `.graphqls`.

**Fase 2 — desktop** — `feat(caja): reporte pdf de las ventas de la caja`

1. `list-venta.component.html`: segundo botón de `app-generic-list` (`isCustom2`,
   `customName2="Reporte"`, `[disableCustom2]="sinAccesoCaja"`).
2. `list-venta.component.ts`: `onGenerarReporte()` →
   `ventaService.onReporteGenericVentas(null, selectedCaja.id, selectedCaja.sucursalId)`.
   **Toda la caja, sin los filtros de la lista** (el pedido es «las ventas de esa caja»).

## Orden de despliegue

Indiferente: con un central sin la fase 1, el botón del desktop igual genera el PDF de la caja
(sin el bloque de datos de la caja). Lo natural es central primero.

## Datos nuevos

Ninguno persistido. Parámetros nuevos del `.jrxml`: los escribe `VentaGraphQL.reporteGenericVentas`
(fase 1) y los lee el bloque «Caja» del `.jrxml` (fase 1); los dispara el botón de la fase 2.

## Roles

El botón queda donde ya está la lista de ventas de la caja y se deshabilita si la pestaña no
tiene acceso a la caja (`sinAccesoCaja`).

## Tests y verificación

- Central: `./mvnw clean verify -B -DskipFlyway=true`; CI del PR.
- Desktop: `npm run check`.
- Runtime: central local 8081 (perfil dev) + desktop web: caja cerrada de la base local → PDF con
  el bloque de la caja, comparar números con la pestaña (apertura, cierre, total general) y con
  la lista; caja abierta → «Abierta»; lista general de ventas sigue generando su reporte sin el
  bloque; desktop contra central sin la fase 1 → PDF sin bloque, sin error.

## Auditoría del plan (paso 5, versión PDF)

Dos auditores (eje A contrato, eje B estado), sin verse. Hallazgos y qué se hizo:

| # | Hallazgo | Eje | Qué se hizo |
|---|---|---|---|
| 1 | El «TOTAL» del PDF y el «Total General» de la pestaña son fórmulas distintas: la pestaña suma `total_gs` + delivery de CONCLUIDA y EN_VERIFICACION (`VentaRepository.sumarioVentasPorCajaAndSurusal`); el PDF suma todo lo no cancelado (incluye ABIERTA), con descuento/aumento y sin delivery | B | Verificado. **Decide Franco** (abajo) |
| 2 | Con `idCaja` y sin `sucId` el filtro mezcla la caja N de todas las sucursales (`VentaService.findWithGenericFiltersCriteria`: caja y sucursal son predicados separados) | A y B | Verificado. Central: `idCaja` sin `sucId` se rechaza con mensaje. Desktop: `sucursalId ?? sucursal?.id`; si no hay, botón deshabilitado |
| 3 | `ConteoResolver.totalGs` es solo la moneda 1; la pestaña muestra Gs, Rs y Ds por separado; la query devuelve null sin filas | B | El bloque muestra apertura y cierre en Gs, Rs y Ds como la pestaña (`getTotalPorMoneda` por moneda), null = 0 |
| 4 | «Abierta» por `fechaCierre == null`, no por `conteoCierre` (una caja reabierta guarda el conteo viejo) | B | Así se decide; sin `fechaCierre` no se muestra monto de cierre |
| 5 | Caja que no replicó, `usuario`/`persona`/conteos null → NPE rompe el reporte entero | B | Datos de la caja armados con guardas, nunca lanzan; sin caja no hay bloque |
| 6 | 22 parámetros posicionales en `imprimirReporteGenericVentas`: agregar más invita a cruzarlos | A y B | Un solo DTO `DatosCajaReporte` (null sin caja) |
| 7 | La banda `<title>` no tiene lugar libre (filtros y resumen en y=32..146) y el `columnHeader` pisa 8 px de arriba | B | Banda más alta solo lo necesario, campos con `isBlankWhenNull` y alto ≥13; la lista general también gana ese alto (se acepta) |
| 8 | `JRException` → el central devuelve null y el desktop no avisa nada | A y B | Desktop: `res == null` → «No se pudo generar el reporte» en `onReporteGenericVentas` (vale también para la lista general) |
| 9 | La plantilla es compartida con la lista general: un error del bloque rompe el reporte que hoy anda | A y B | Fill-test con y sin caja (patrón `ProductosFaltantesTransferenciaJrxmlTest`), caja abierta, nulos y cajero largo; runtime de la lista general también |
| 10 | Locale de la JVM en montos («42,000» en alpha) | A y B | Preexistente en todo el reporte; no se cambia acá. Se anota |
| — | Sin otros consumidores (PWA, mobile, filial, tests); desktop antes que central funciona; rollback sin estado | A y B | Sin cambios |

### Decidido (plan aprobado por Franco, 2026-12-01)

- **Total del bloque de la caja:** el mismo «Total General» de la pestaña
  (`VentaRepository.sumarioVentasPorCajaAndSurusal`, columna `totalGeneral`), rotulado «Total
  ventas de la caja (Gs.)». El resumen actual del PDF queda como está.

## Sin verificar / riesgos

- Caja con miles de ventas: la query trae todo sin paginar (como ya hace la lista general).
- El PDF se ve en la pestaña Reportes; en Electron se descarga desde ahí como los demás reportes.
