# Plan: beneficiario del cheque con sugerencias al tipear

Rama `feature/financiero-cheque-beneficiario-autocompletar` (desktop). Pedido de Franco, 2026-12-12:
«Input beneficiario que tenga una predicción por tipeo, similar al de gasto/retiro, que no abra el
diálogo de búsqueda sino que muestre similitudes al tipear». El input es el de **Emitir cheque**
(confirmado por Franco).

## Hoy

`emitir-cheque-dialog`: «Beneficiario» es texto libre (`beneficiarioControl`). El botón «Proveedor» abre el
diálogo de búsqueda (`ProveedorService.onSearchProveedorPorTexto`) y lo elegido deja `proveedor` (va como
`proveedorId`) y su nombre como beneficiario, editable.

El modelo de «gasto/retiro» es el modo `rapido` de `app-buscador-field` («Entregado a»): al pausar el tipeo
consulta y despliega las coincidencias debajo del campo. No se puede reusar el componente tal cual: su valor es
el objeto elegido y el texto sin elegir se descarta; acá el texto libre **es** el dato.

## Diseño

- `mat-autocomplete` sobre el mismo input de Beneficiario (sin componente nuevo, sin cambiar el texto libre).
- Al tipear (≥ 2 letras, pausa de 400 ms) se consulta `BuscadorService.buscarRapido('proveedor', texto)`: la
  misma query del diálogo (`proveedorSearchByPersonaPage`, 15 filas, lectura estricta). Se muestran hasta 8 con
  la etiqueta del preset (nombre y documento), ya armada en un campo `sugerencias` (nada calculado en el HTML).
- **La búsqueda sale del evento `(input)`, no de `valueChanges`** (como `buscador-field`): elegir una opción o el
  diálogo hacen `setValue` y no deben disparar otra consulta. `switchMap`: solo vale la última respuesta.
- **El valor de cada opción es el nombre (`persona.nombre`), un string**: el control sigue siendo texto y el
  RUC de la etiqueta no entra al beneficiario. El proveedor se toma en `(onSelectionChange)` de la opción, solo
  con `isUserInput`.
- Elegir una sugerencia = lo mismo que elegir en el diálogo: `proveedor` queda vinculado y su nombre pasa a
  beneficiario.
- **Cambio de comportamiento (aprobado por Franco, 2026-12-12):** si después de elegir se escribe un nombre distinto al del
  proveedor (comparado sin mayúsculas ni espacios extra), el proveedor **se suelta** y el cheque sale con
  beneficiario libre. Hoy el proveedor queda pegado aunque se cambie el nombre; con sugerencias al tipear eso
  vuelve fácil emitir «JUAN PEREZ» imputado a otro proveedor.
- No elegir nada: el texto queda como beneficiario libre, igual que hoy.
- Sin `autoActiveFirstOption`: Enter sin una opción marcada deja el texto. El diálogo no tiene `form` ni Enter
  que emita (`onSave` cuelga solo del botón).
- Error de la consulta: sin lista y un aviso a la derecha del campo (`mat-hint align="end"`, para no pisar el
  «Proveedor: …» de la izquierda); se limpia al siguiente tipeo. Nunca bloquea la emisión.
- Al emitir se cierra el panel y se descarta la búsqueda en vuelo; la suscripción muere con el diálogo
  (`untilDestroyed`). No toca `pedidoPendiente` ni el reenvío (sus variables quedan fijas al enviarse).
- El botón «Proveedor» (diálogo) **queda** como segunda opción, igual que «Buscar más…» del buscador rápido.

## Datos nuevos

Ninguno. Sin cambios en el central (la query existe), sin campos ni columnas nuevas. El dato que se escribe es
el de hoy: `beneficiario` y `proveedorId` de `emitirCheques`.

## Fases

1. **Desktop** — `emitir-cheque-dialog.component.{ts,html,scss}` + spec nuevo
   `emitir-cheque-dialog.component.spec.ts`:
   - menos de 2 letras no consulta; la pausa agrupa el tipeo en una consulta;
   - elegir una sugerencia vincula el proveedor y pone su nombre;
   - una respuesta vieja no pisa la de la última búsqueda;
   - un error deja el aviso y no rompe el texto libre;
   - el texto libre sin elegir se emite como beneficiario sin `proveedorId`;
   - elegir no dispara otra consulta; el beneficiario emitido es el nombre (string), no el objeto ni el RUC;
   - elegir, reescribir otro nombre y emitir sale sin `proveedorId`; reescribir el mismo nombre lo conserva.

## Pruebas de runtime (paso 9)

Cheques → Emitir cheque, contra el central local:
- tipear parte de un proveedor real de `bodega` → aparecen coincidencias; elegir con flechas+Enter y con click;
- emitir con proveedor elegido → el cheque queda con ese proveedor y el nombre sin RUC (lista y base);
- elegir un proveedor, reescribir otro nombre, emitir → sin proveedor en la base;
- emitir mientras hay una búsqueda en vuelo → el panel se cierra, emite una sola vez;
- los cheques de prueba se borran por SQL al terminar (cheque, movimiento bancario, clave de idempotencia, saldo y
  siguiente número de la chequera). *Cambio respecto del plan: se restauró en vez de anular, para dejar la base igual.*
- tipear un nombre que no es proveedor → sin lista; emitir → beneficiario libre, sin proveedor;
- tipeo rápido seguido → una sola consulta (red), lista de la última;
- central caído (respuesta forzada a error) → aviso, se puede seguir escribiendo;
- el botón «Proveedor» sigue abriendo el diálogo.

## Riesgos y qué queda sin verificar

- `buscarRapido` con texto solo numérico no tiene `porId` para proveedor: busca por texto (documento incluido).
- El panel del autocomplete dentro del diálogo de 640 px: verificar que no tape los botones.
- *Encontrado en la prueba:* el hint «Proveedor: …» pisaba la etiqueta del campo de abajo (ya pasaba con el
  diálogo). El subscript mide 0 en toda la app (`styles.scss`) y el `fxLayoutGap` escribe el margin en línea: la
  fila toma `padding-bottom` solo mientras muestra el hint o el aviso.
- Sin cambio de contrato: un desktop nuevo funciona con cualquier central que tenga `proveedorSearchByPersonaPage`
  (existe hace tiempo).

## Auditoría del plan (paso 5)

| Hallazgo | Eje | Qué se hizo |
|---|---|---|
| El proveedor elegido queda pegado si se reescribe el nombre: cheque imputado a otro proveedor (MAJOR) | A y B | Se suelta al no coincidir el nombre (Franco: «Soltarlo») |
| `valueChanges` dispararía otra consulta al elegir o al volver del diálogo (MAJOR) | A y B | La búsqueda sale de `(input)` |
| Opción con el objeto proveedor como valor: beneficiario «[OBJECT OBJECT]» o con el RUC (MAJOR) | A | Valor = nombre; el proveedor se toma en `onSelectionChange` |
| `autoActiveFirstOption` elegiría sin querer con Enter | B | No se usa |
| El aviso de error pisaría el hint del proveedor | B | Aviso a la derecha (`align="end"`), se limpia al tipear |
| Panel abierto / búsqueda en vuelo al emitir | B | Se cierra y se descarta en `onSave` |
| Nada calculado en el HTML; panel con el tema de Material | A | Campo `sugerencias` armado en el `subscribe` |
| Rollback | B | Nada irreversible: sin migración ni contrato nuevo |
