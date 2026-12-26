# Plan: fecha `dd/MM/yy` en los cupones de POS

Issues: desktop #893, central #795, filial #320. Rama `fix/venta-tarjeta-fecha-anio-dos-digitos` en los tres repos.

## Problema

Ideal (Tec Toy A910) y BullPag (Positivo L300) imprimen `17/12/26 12:09:15`. Ni `fecha()` de
`qr-pos-parser.ts` ni `ExtractorCupon.fechaIso()` (central y filial, archivo idéntico) aceptan el año
en dos cifras. El OCR devuelve la fecha cruda y el control de antigüedad no corre; en el desktop, el
lector (formatos `WEB`) rechaza el cupón y el ABM no deja guardar el formato.

## Cambio

Un cuarto formato, `dd/MM/yy`: `\d{1,2}[/-]\d{1,2}[/-]\d{2}`, año = 2000 + yy. Estricto en los dos
sentidos: `dd/MM/yy` no acepta cuatro cifras ni `dd/MM/yyyy` dos. La hora sigue aparte (`deHora`).

| Fase | Repo | Archivos | Tests |
|---|---|---|---|
| 1 | desktop | `qr-pos-parser.ts`, comentario de `formato-qr-pos.model.ts` | `qr-pos-parser.spec.ts`: lee con hora, fecha inexistente, año de 4 cifras rechazado, formato desconocido |
| 2 | central | `ExtractorCupon.java` | `ExtractorCuponTest`: ídem, y extracción de punta a punta |
| 3 | filial | los mismos dos archivos, iguales byte a byte al central | los mismos |

El ABM no tiene selector de formatos: el mapeo se escribe como JSON.

## Datos nuevos, esquema, GraphQL

Ninguno. `dd/MM/yy` es un valor nuevo dentro del JSON `mapeo`: lo escribe el ABM del central y lo leen
los tres parsers. Sin migración, sin cambio de schema ni permisos.

## Despliegue

`formato_terminal_pos` baja del central a las filiales. El código se puede desplegar en cualquier orden;
lo que tiene orden es la configuración: **no escribir `dd/MM/yy` en el mapeo de los formatos 15 y 17
hasta que central, filiales y desktop del canal tengan la versión.**

- «Probar» corre en el central: da bien aunque la filial siga vieja. Verificar la versión de cada filial.
- Una filial vieja no falla: devuelve la fecha cruda y el control de 24 horas queda apagado sin aviso.
- Un desktop viejo rechaza el cupón si el formato es `WEB`; si es `MAQUINA`, solo falla al editarlo.
- Antes de un rollback, quitar la fecha de esos mapeos.

Mapeo: `"fecha":{"de":"fecha","deHora":"hora","formato":"dd/MM/yy"}`. En el patrón, el año con dos cifras
exactas: `(?<fecha>\d{2}/\d{2}/\d{2})(?!\d)`. Sin `deHora` se asume medianoche y avisa de más.

## Auditoría del plan

Dos ejes, sin bloqueos para el código. Se incorporó lo de arriba y que los tests comprueben el mensaje.
Límite conocido, igual que con cuatro cifras: un año mal leído hacia adelante no dispara el control.

## Sin verificar

Un cupón físico de esas dos terminales y el mapeo real de los formatos 15 y 17 en producción.

## Auditoría del diff

Sin bloqueos. Dos límites que ya existían y quedan fuera de este cambio:

- Al completar por foto un cobro pendiente, el desktop no controla la antigüedad: solo lo hace el cobro del PDV.
- Con minutos inválidos (`12:75`) el desktop corre la hora y el backend devuelve `null`.
