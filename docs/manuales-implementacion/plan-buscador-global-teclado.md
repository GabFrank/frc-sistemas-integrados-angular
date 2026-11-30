# Plan — buscador global (Ctrl+Espacio) navegable con teclado

## Qué

El buscador global (`SearchBarDialogComponent`, abierto con Ctrl+Espacio desde `app.component.ts`
o con la lupa del header) solo se usa con el mouse. Hay que poder moverse por los resultados con
↑/↓ y abrir el resaltado con Enter.

## Fase 1 (única) — `shared/widgets/search-bar-dialog/`

- `activo = -1`: índice sobre la lista que se ve en pantalla, `[...componentes, ...productos]`
  (Menú primero, después Productos).
- `(keydown)` en el input:
  - ↓: `activo + 1`, tope en el último; ↑: `activo - 1`, tope en 0. Se llama a `preventDefault()`
    para que el cursor del input no salte al principio ni al final.
  - Enter con `activo >= 0`: `onClick(item)`, que es el mismo camino del clic (valida el permiso,
    abre la pestaña y cierra el diálogo). Con `activo = -1`, Enter no hace nada, como hoy.
  - Después de mover, `scrollIntoView({ block: 'nearest' })` sobre la fila activa, buscada en el
    host del componente, para que no quede fuera de la vista con muchos productos.
- `activo = -1` cada vez que cambia el texto (el `valueChanges` que ya existe) **y cuando llega la
  respuesta de productos**: durante el debounce de 400 ms se siguen viendo los productos de la
  búsqueda anterior, y un índice elegido sobre ellos apuntaría a otro producto, o a ninguno, al
  llegar los nuevos (auditoría, ejes A y B).
- Enter con `lista[activo]` inexistente no hace nada. Se ignoran `event.repeat`, para que un Enter
  sostenido no abra dos pestañas, y `event.isComposing` (IME). En Enter se llama a
  `preventDefault()`.
- `scrollIntoView` va en un `setTimeout`, para que el `[class.activo]` ya esté aplicado, y solo si
  la fila existe.
- Template: `[class.activo]="i === activo"` en Menú y `[class.activo]="cantidadMenu + i === activo"`
  en Productos. `cantidadMenu` es un campo que se actualiza junto con `searchDataList`, porque la
  regla del repo no permite funciones ni getters en el HTML.
- SCSS: `.activo` con el mismo verde que `.hover:hover` (`#43a047`).

Sin cambios en el backend, en modelos ni en el `app.component`.

## Datos nuevos

| Dato | Escribe | Lee |
|---|---|---|
| `activo` | `onKeydown`, el `valueChanges` del input | template (`.activo`), `onKeydown` (Enter) |
| `cantidadMenu` | los lugares que asignan `searchDataList` | template (índice de Productos) |

## Tests

- El repo ya tiene `search-bar-dialog.component.spec.ts`, pero está roto desde antes: no tiene
  providers. Se rearma con dobles de `SearchBarService`, `MatDialogRef`, `MainService` y del
  servicio de notificaciones, y se le agregan casos de ↓/↑ con topes,
  Enter que llama a `onClick` con el ítem resaltado (de Menú y de Productos) y reset al tipear.
  Karma no está en el CI: se corre local con un tsconfig acotado al spec (memoria
  `desktop-verificar-arranque-sin-xvfb`).
- Gate: `npm run check`.
- Prueba por pantalla (desktop web contra central/filial local): Ctrl+Espacio, tipear, ↓/↑,
  Enter sobre una pantalla del menú y sobre un producto, Enter sin resaltado, mouse sigue andando,
  y Escape sigue cerrando.

## Hallazgos de la auditoría (paso 5)

| Eje | Hallazgo | Qué se hizo |
|---|---|---|
| A y B | El índice queda desfasado cuando los productos llegan después del ↓ | Reset al llegar la respuesta, y guard `!item` |
| A y B | El autorepeat de Enter abre dos pestañas o llega a `gestion-compras` | Se ignora `event.repeat` |
| B | IME | Se ignora `isComposing` |
| A | Un producto da «Ups! No tienes el permiso» a quien no es ADMIN, ya hoy con el clic (`hasPermissionToAccess` deniega por defecto, y los productos llegan sin roles) | Fuera de alcance: Franco decidió dejarlo así (30/11) |
| A | El spec estaba roto | Se rearma |

## Sin verificar

- Electron (atajo con el foco en otra ventana): el atajo no cambia, solo el diálogo.
