# Plan — Diálogo de novedades tras actualizar (beta y stable, solo ADMIN)

Rama: `feature/desktop-dialogo-novedades` (desde `develop`). Pieza única: **desktop**.
`N/A para central / filial / mobile / mobile-pwa porque` el dato nace en el workflow de release del
desktop y se consume en el propio bundle: no hay query, tabla ni replicación.

## Qué se pide

Cuando el desktop se actualiza a una versión **beta** (`X.Y.Z-beta.N`) o **stable** (`X.Y.Z`), al
iniciar sesión un **administrador** ve un diálogo con las novedades de esa versión. Nunca en alpha
ni en dev. Nunca para usuarios sin ADMIN.

Decisiones de Franco (07/12):
- Contenido **automático** desde las notas que semantic-release ya publica en la release de GitHub
  (secciones `Features` → NUEVO y `Bug Fixes` → CORREGIDO), sin hashes ni links.
- Si la PC saltó versiones, se muestran **solo las notas de la versión instalada**.

## Diseño

1. **Build (release.yml, job `build`)**: después de «Update package.json versions» y antes de
   «Build Angular», si la versión no es alpha: `gh release view v$VERSION --json body` →
   `node scripts/novedades-desde-notas.js` reescribe `src/app/shared/novedades/novedades.data.ts`
   con `{ version, nuevo[], corregido[] }`. En alpha el paso no corre y el archivo queda en `null`.
   Va en un `.ts` y no en `assets/*.json` para no depender de `HttpClient` sobre `file://` en Electron.
2. **Archivo versionado** `novedades.data.ts` exporta `NOVEDADES = null` (dev, alpha, web).
3. **Layout (`DefaultComponent.ngOnInit`)**: en la misma suscripción a `authenticationSub` que ya
   calcula `esAdmin`, si `esAdmin && NOVEDADES && vista !== NOVEDADES.version` abre
   `NovedadesDialogComponent` y guarda la versión vista **al abrir** (ver auditoría #2).
4. **Clave de «vista»**: `localStorage['novedades-vista-' + usuarioActual.id]` = versión. Por
   usuario y por PC: dos admins en la misma PC lo ven cada uno una vez.
5. **Diálogo**: Material, dark, título «Novedades — vX», listas NUEVO / CORREGIDO, botón ENTENDIDO.
   Solo lectura, no modifica datos (no requiere gate de rol propio más allá de esAdmin).

## Tabla de datos nuevos

| Dato | Escribe | Lee |
|---|---|---|
| `NOVEDADES` (constante del bundle) | `scripts/novedades-desde-notas.js` desde `release.yml` (build) | `DefaultComponent` → `NovedadesDialogComponent` |
| `localStorage novedades-vista-<usuarioId>` | `DefaultComponent` al cerrar el diálogo | `DefaultComponent` al login |

## Fases

**Fase 1 — parser + verificación en CI**
- `scripts/novedades-desde-notas.js`: lee el body (stdin o archivo) y la versión; escribe el `.ts`.
  Limpia `**scope:**` → `scope:`, quita `([hash](url))`, `([#n](url))`, `, closes …`.
- `scripts/verificar-novedades.js` (node:assert) con un body real de la v4.12.0 recortado: secciones,
  limpieza, versión, body sin secciones → listas vacías → no se escribe (queda `null`).
- `package.json`: `verificar:novedades`; `ci.yml`: paso «Notas de novedades» junto a `verificar:imports`.

**Fase 2 — release.yml**
- Paso «Novedades de la versión» (bash, `GH_TOKEN: ${{ github.token }}`), con `if` no-alpha.
  Si `gh` falla, el paso **no rompe la release** (`|| true` con aviso `::warning::`): sin novedades es
  preferible a sin instalador.

**Fase 3 — diálogo + layout**
- `src/app/shared/novedades/novedades.data.ts`, `novedades-dialog.component.{ts,html,scss}` declarado
  en el módulo compartido que ya importa el layout.
- `DefaultComponent`: abrir al login de admin; guardar vista al cerrar.
- Spec en `default.component.solo-admin.spec.ts`: admin con novedades → abre; no admin → no; ya vista → no.

## Tests / pruebas

- Fase 1: `npm run verificar:novedades` (corre en CI).
- Fase 3: Karma acotado al spec (ver memoria «Desktop: arranque sin xvfb»); `npm run check`.
- Pantalla: `ng serve -c web`, sembrar `NOVEDADES` con el body real de 4.12.0 localmente (sin
  commitear), login con MR (ADMIN) → aparece una vez; recargar → no aparece; usuario sin ADMIN →
  no aparece; borrar la clave → reaparece.
- Release: no se puede probar el workflow sin publicar; se verifica en la primera beta tras el merge
  (diálogo visible en una PC beta con admin). **Queda sin verificar hasta entonces.**

## Auditoría del plan (paso 5) y qué se hizo

| # | Eje | Sev. | Hallazgo | Decisión |
|---|---|---|---|---|
| 1 | B | alta | El body crudo en un `.ts` (backticks, `${}`, comillas) rompe `build:prod` → release publicada **sin instaladores** y canal sin manifiesto | El script emite `export const NOVEDADES: Novedades | null = <JSON.stringify>;`, escribe a temporal + `renameSync`, try/catch que deja `null`, **sale siempre con 0**. Verificador con backticks, `${x}`, comillas, ` `, emojis, y que el `.ts` resultante evalúe |
| 2 | A+B | media | `authenticationSub` emite varias veces por sesión (`main.service.ts:113,126`, `login.component.ts:193`): diálogos apilados | Clave «vista» se escribe **al abrir**, más bandera `novedadesAbierto`. Spec: dos emisiones seguidas → un solo `open` |
| 3 | A+B | media | `usuarioActual` null en alguna emisión → TypeError o clave `novedades-vista-undefined` | `const id = usuarioActual?.id; if (id == null) return;` Spec del caso |
| 4 | B | media | Diálogo sobre una venta en PDV | No bloqueante: cierra con Esc / clic afuera (sin `disableClose`), se abre una vez por versión |
| 5 | A | media | `|| true` silencioso esconde un instalador sin novedades | El paso emite `::warning::` visible en el run si `gh` falla o no hay secciones |
| 6 | A | media | Detección de canal duplicada | `if: ${{ !contains(needs.release.outputs.version, '-alpha') }}`, mismo criterio que el resto del workflow; `GH_TOKEN` y `shell: bash` como el paso de upload |
| 7 | A | baja | El `.ts` reescrito en el runner no se commitea | Correcto por diseño (el job no hace push) |
| 8 | B | baja | localStorage no se limpia en logout | Verificado (`main.service.ts:248-251` borra solo token/usuario): no reaparece por login |
| 9 | B | baja | Rollback | Revertir el PR deja `null` y claves huérfanas inofensivas; el diálogo de `update-downloaded` no se toca |
| 10 | A | — | Body sin `Features`/`Bug Fixes` (solo chore) | Listas vacías → no escribe → `null` → sin diálogo. Caso en el verificador |
| 11 | A | baja | Con `skip_build=true` no corre el job build | Sin instalador nuevo no hay versión nueva: sin diálogo, correcto |

Verificación del workflow: la hace Franco en la primera beta después del merge (log del paso + diálogo en
una PC beta con admin).

## Registro de la implementación (07/12)

- Fase 1: `verificar:novedades` OK. El caso hostil encontró dos bugs reales antes del commit: el `.` de las
  regex no matchea U+2028 (se perdía el ítem) y `JSON.stringify` deja U+2028 crudo (el `.ts` no compilaba
  → release sin instaladores). Mutante sin el escape: el verificador falla. CLI con el body real de v4.12.0:
  37 nuevas / 62 corregidas; con archivo inexistente: `null`, warning y exit 0.
- Fase 2: el bloque `run` del paso, extraído del YAML, corrido con `v4.2.0-beta.16` (6 corregidas) y con una
  versión inexistente (warnings, `null`, exit 0).
- Fase 3: Karma 5/5. Mutante sin marcar «vista» al abrir: «una sola vez» falla (2 aperturas).
- Pantalla (`ng serve -c web` en 127.0.0.1:4201 contra el alpha, notas de 4.12.0 sembradas sin commitear):
  MR (ADMIN) al restaurar sesión → 1 diálogo, NUEVO 37 / CORREGIDO 62 con scroll; ENTENDIDO cierra; recarga
  → no reaparece (esAdmin true, ya vista); usuario sin roles → nada y sin clave; mismo usuario con ADMIN y dos
  emisiones → 1 diálogo; Esc cierra. Claves de prueba borradas.
- `npm run check` exit 0; `verificar:arranque` OK; `verificar:imports` OK.
- Auditoría del diff (paso 8): Condicional A y Fijo 1 sin hallazgos altos ni medios. Fijo 2 y Fijo 3 N/A
  (sin migraciones ni operaciones GraphQL). Aplicado: limpiar localStorage también en `afterEach` del spec.
  No aplicado: título en MAYÚSCULAS (la regla es para datos guardados, no títulos).
- Diseño (pedido de Franco): filas estilo Zen, «Nuevo» ámbar / «Corregido» salmón con el módulo como chip.
  Se probó un estilo «liquid glass» con halo y Franco lo descartó.
- Menú nativo «Actualizacion → Version: X» (antes deshabilitado) abre las novedades: canal IPC
  `open-novedades` (main.ts/js + lista blanca de preload.ts/js). El menú no conoce la sesión: decide el
  layout (`verNovedades`): ADMIN → diálogo aunque ya lo haya visto; sin ADMIN, sin sesión o sin notas
  (alpha/dev) → no hace nada, sin aviso (Franco pidió quitar los avisos). Karma 8/8.
  Probado en Electron con el bundle de producción (Playwright, clic real del ítem desde el main): con la
  versión que avisaba, el aviso llegó (cadena main → preload → renderer → NgZone OK); con la final, sin
  sesión no aparece ni aviso ni diálogo. Los .js editados a mano coinciden con `tsc`.
- **Sin verificar**: el paso en un run real de release (primera beta tras el merge).

## Riesgos conocidos

- El texto es el título del commit: a veces técnico («ajustes de la auditoría del diff»).
- El web (`deploy-web.yml`) no llena `NOVEDADES`: en web no hay diálogo (fuera de alcance).
- La beta usa una línea de versiones distinta de stable (4.2.0-beta.N vs 4.12.0): no afecta, la clave
  guarda la versión literal.
