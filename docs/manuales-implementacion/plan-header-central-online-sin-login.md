# Plan — el dot CENTRAL del header en verde aunque nadie haya entrado

Rama: `fix/header-central-online-sin-login` (desde `develop`). Una sola pieza: desktop.

## Problema

Con `SEGURIDAD_WEBSOCKET_MODO=EXIGIR` (central #736: alpha y farmacia ya, bodega con la stable
siguiente) el central contesta `connection_error` al `connection_init` sin token de `/subscriptions`
y **deja el socket abierto sin ack** (medido: sigue abierto a los 20 s). El desktop abre ese
websocket al arrancar, antes del login, así que el dot CENTRAL queda en «Conectando…» y, cuando ese
socket se corta, en rojo («Central offline») hasta que alguien entra. Medido con `develop` contra un
central local en EXIGIR: spinner permanente sin sesión. Los usuarios lo leen como «no hay conexión».

## Por qué un rechazo prueba que hay señal

`subscriptions-transport-ws` 0.11 llama a `connectionCallback(error)` **solo** al recibir un
`connection_error` del servidor (`client.js:508-511`). Una falla de red nunca llega ahí: el socket
no abre, `onclose` emite `disconnected` y reintenta. Si `connectionParams()` falla del lado del
cliente, la librería manda el error al servidor y no llama al callback (`client.js:466-470`).

## Cambio (fase única, `graphql-connection.service.ts`, solo el cliente del central)

1. `connectionCallback(error)` **sin token** (`tokenDeSesion(true)` vacío): marca
   `rechazadoSinSesion`, emite `cloudConnectionStatusSub.next(true)` y no cuenta para el aviso de
   los 5 intentos. **Con token** (sesión vencida o token inválido) no cambia nada: sigue rojo y avisa.
2. **Sonda:** sin ack no hay keepalive, y un corte sin FIN dejaría el verde para siempre. A los 30 s
   (`sondaSinSesionMs`) se cierra ese socket ocioso. La librería reconecta con su backoff: si el
   central contesta, otro rechazo lo deja en verde; si no, `disconnected` lo pone en rojo.
3. `onDisconnected`: el cierre que sigue a un rechazo consume la bandera y no pone rojo. La bandera
   se consume **antes** del chequeo de `renovandoToken`, para que el cierre de
   `renovarTokenWebSockets` en el login no la deje en `true`.
4. La bandera vive en el closure de cada cliente, y el callback ignora a un cliente que ya no es
   `this.wsClient2`. Así un cliente viejo de `reconnectWebSockets` no la toca.
5. `onReconnected`: el toast «¡Conexión central restablecida!» solo sale si el estado no estaba ya
   en `true`. Si no, saldría en cada login, porque el rechazo ya dejó el verde.

## A quién le llega `cloudConnectionStatusSub`

| Lector | Efecto |
|---|---|
| header (dot CENTRAL, `[disabled]` de botones) | verde antes del login: es lo pedido. Los botones quedan detrás del diálogo de login |
| `createCentralTimeoutLink` | antes del login ya no corta las operaciones al central a los N s: el central responde, así que es correcto |
| `caja-virtual.service.ts:108-114` (refresca en `false→true`) | sin sesión no hay lector abierto. Con sesión, el rechazo sigue sin poner verde: sin cambio |
| `marcar-horario` | solo se abre con sesión: sin cambio |
| filial / dot LOCAL | el filial no tiene el listener de #736: sin cambio |

Sin datos nuevos, sin migración, sin backend. Un central en modo LOG, o anterior al #713, nunca
manda `connection_error`: con él la rama nueva no se ejecuta.

## Auditoría del plan (paso 5)

- **Eje A (contrato):** confirmó el supuesto del callback en la v0.11. Riesgo mayor: un rechazo
  **con** token pintaría verde con las subscriptions muertas (`caja-virtual` haría un refresh falso,
  el timeout del central dejaría de cortar). **Aplicado:** el verde por rechazo es solo sin token.
- **Eje B (estado):** el central no cierra el socket tras el rechazo, y entonces un corte silencioso
  dejaba el verde para siempre. **Aplicado:** la sonda de 30 s. También marcó que la bandera quedaba
  en `true` tras `renovarTokenWebSockets` (**aplicado**, punto 3) y lo del cliente viejo de
  `reconnectWebSockets` (**aplicado**, punto 4). Queda fuera de esta rama, porque es anterior: ese
  cliente viejo se cierra con `close(false)` y sigue reintentando contra la config vieja.

## Auditoría del diff (paso 8)

- Fijo 1 (autorización): N/A para desktop porque no hay resolver ni rol nuevo. El websocket sigue
  sin recibir datos sin token: el verde es solo el indicador.
- Fijo 2 (esquema): N/A porque no hay `.graphqls` ni migración.
- Fijo 3 (contrato con versiones): probado contra un central en EXIGIR y otro en LOG (abajo).
  Contra un central anterior al #713, el comportamiento es el mismo que en LOG.

## Pruebas (paso 9) — `ng serve -c web` (127.0.0.1:4201) contra un central de `develop` local

| Caso | Resultado |
|---|---|
| `develop` sin el fix, EXIGIR, sin sesión | spinner «Conectando…» permanente, 1 rechazo y socket abierto |
| fix, EXIGIR, sin sesión | **verde** desde que carga; un rechazo cada ~30 s en el log (sonda) |
| fix, sin sesión, central congelado (`SIGSTOP`, sin FIN) | rojo a los ~90 s; al descongelar, verde a los 10 s, sin avisos |
| fix, sin sesión, central sin escuchar (8099) | rojo |
| fix, login con MR | sigue verde, sin toast, sin más rechazos (websocket con token) |
| fix, con sesión, central congelado | rojo a los 25 s (keepalive); al volver, verde y toast «restablecida», igual que antes |
| fix, central en LOG, sin sesión | verde por ack, una sola conexión, sin sondas: igual que antes |

`npm run check` (AOT) y `npm run verificar:imports`: OK.
Tests unitarios: N/A para desktop porque su CI no los corre (ciclo §1 paso 7).

## Sin verificar

- Electron empaquetado: es el mismo código de renderer y no cambia nada del main.
- Ruido en el log del central: cada sonda deja un WARN más un ERROR con stack trace del #736, unas
  60 por hora por cada desktop parado en el login. Si molesta, subir `sondaSinSesionMs` (detecta el
  corte más tarde) o bajar ese log en el central.
