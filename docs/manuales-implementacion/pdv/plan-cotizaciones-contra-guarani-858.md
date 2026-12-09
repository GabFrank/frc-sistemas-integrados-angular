# Plan — #858 cotizaciones siempre contra el guaraní en el PDV

Issue: GabFrank/frc-sistemas-integrados-angular#858. Pieza: desktop. Solo presentación.

## Qué cambia

Hoy el recuadro «Cambio del día» (`pdv/layout/totales`) recibe `factorRs` / `factorDs` de `venta-touch`:
con el PDV en otra moneda son unidades de esa moneda por R$ / US$ (`0,173 U$`, `1 U$`).

1. `TotalesComponent`: dos `@Input` nuevos, `cotizacionRs` / `cotizacionDs` = `moneda.cambio` crudo
   (guaraníes por unidad). El bloque «Cambio del día» los muestra como `1 R$ = 1.070,81 Gs`,
   `1 US$ = 6.200 Gs` y el cruce `1 US$ = 5,79 R$` (`cotizacionDs / cotizacionRs`). Sin cotización: «—».
   La fila de equivalentes de arriba (`totalGs / cambioRs`) sigue con los factores: no se toca.
2. `venta-touch.component.html`: pasa `[cotizacionRs]="cambioRs"` y `[cotizacionDs]="cambioDs"`
   (ya son `moneda.cambio`, venta-touch.component.ts:904-909).
3. `pago-touch.component.html`: una línea bajo el Total con las mismas tres cotizaciones, desde
   `cambioRs` / `cambioDs` (también `moneda.cambio`, pago-touch.component.ts:619-624).

Rótulos fijos `US$`, `R$`, `Gs` como pide la issue (las banderas ya están fijas). Supuesto: la moneda de la
empresa es el guaraní en farmacia y bodega, así que `moneda.cambio` está en guaraníes.

## Datos nuevos

| Dato | Escribe | Lee |
|---|---|---|
| `TotalesComponent.cotizacionRs/Ds` | `venta-touch.component.html` (binding de `cambioRs/Ds`) | plantilla de `totales` |

Ningún dato persistido, ninguna query ni mutation nueva.

## Fases

Una sola fase: commit + push de la rama. Sin migraciones, sin backend.

## Tests

- Paso 9: N/A batería para desktop (el CI no corre Karma); gate `npm run check`.
- Prueba por pantalla (`ng serve -c web`, filial local :8082 sucursal 24, PDV 25, MR):
  a) PDV en Gs: el recuadro y el cobro muestran `1 US$ = … Gs`, `1 R$ = … Gs`, cruce; totales iguales.
  b) PDV en US$ (fila `configuracion_moneda_modulo` PDV→DOLAR para la 24, restaurada al final): los mismos
     textos con los mismos valores; total, equivalentes y cobro iguales que antes.

### Resultado (09/12, filial local :8092 sucursal 24, PDV 25, MR; cambio local REAL 1.150 y DOLAR 6.250)

| Caso | Recuadro «Cambio del día» | Cobro (fila del Total) | Totales |
|---|---|---|---|
| PDV Gs, 1 lata (6.000 Gs.) | `1 R$ = 1.150 Gs` · `1 US$ = 6.250 Gs` · `1 US$ = 5,43 R$` | `1 US$ = 6.250 Gs · 1 R$ = 1.150 Gs · 1 US$ = 5,43 R$` | 6.000 / 5,22 / 0,96, igual que antes |
| PDV US$ (antes mostraba `0,184 US$` / `1 US$`) | los mismos textos | los mismos textos | 0,96 US$ ≈ 6.000 Gs., 5,22 / 0,96; cobro 6.000 / 5,22 / 0,96, valor 0.96 US$ |
| Delivery US$ con la cotización de su venta en 6.000 | 6.250 (la del día) | `1 US$ = 6.000 Gs · 1 R$ = 1.150 Gs · 1 US$ = 5,22 R$` | 10.980 / 9,55 / 1,83, que cuadra con 6.000 |

Texto en una sola línea a 1568 px de ancho. Datos de prueba restaurados (fila PDV→DOLAR borrada, decimales
en 0, delivery 8071 cancelado).

## Sin verificar

- Electron (impresión, IPC): no se tocan.
- Que el texto entre en pantallas chicas: se mira en la prueba a la resolución de la PC.

## Auditoría (paso 5)

| Hallazgo | Eje | Qué se hizo |
|---|---|---|
| Con un delivery armado en US$, `pago-touch` reemplaza el cambio de la moneda del PDV por la cotización de su venta (`conCotizacionDelDelivery`, #718): el cobro mostraría otro `1 US$ = … Gs` que el recuadro | A | Verificado. Se acepta: el cobro muestra la cotización con la que **ese cobro** convierte (cuadra con sus importes). Venta normal y PDV Gs: la del día, igual que el recuadro |
| El cruce `cotizacionDs / cotizacionRs` necesita las dos > 0 | A, B | Guard sobre las dos; si falta una, «—» |
| `number` sin formato puede dar 3 decimales | B | Formato explícito `1.0-2` (cotizaciones) y `1.2-2` (cruce) |
| Texto más largo puede partirse y empujar el layout del recuadro (20 % de alto) y del cobro (sin scroll) | B | `white-space: nowrap`; en el cobro las cotizaciones van en la fila del rótulo «Total», sin fila nueva; se mira en pantalla |
| `Gs` fijo vale si la empresa es guaraní | A | Supuesto aceptado por la issue («contra el guaraní»); se confirma en la prueba |
| Revert, backend, persistencia | B | Sin riesgo: solo plantillas e `@Input` |

## Registro

- Paso 6: Franco pidió «arreglá la issue #858» sin pedir ver el plan; se implementa con el plan auditado
  (paso 5) y se le presenta junto con el resultado. El PR espera su prueba y su aprobación.
