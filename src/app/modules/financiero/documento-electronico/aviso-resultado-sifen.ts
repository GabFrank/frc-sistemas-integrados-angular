import { NotificacionColor, NotificacionSnackbarData } from '../../../notificacion-snackbar.service';

/** Lo que devuelven las mutations de envío y reenvío de una nota. */
export interface ResultadoSifen {
  estado?: string;
  codigoRespuestaSifen?: string;
  mensajeRespuestaSifen?: string;
}

/**
 * El aviso al enviar o reenviar una nota a SIFEN, según cómo quedó su documento. Antes se avisaba
 * «Enviada» aunque SIFEN la rechazara, y el reenvío no avisaba nada: el rechazo no se veía.
 */
export function avisoResultadoSifen(de: ResultadoSifen, documento: string): NotificacionSnackbarData {
  switch (de?.estado) {
    case 'APROBADO':
      return { texto: `${documento} aprobada por SIFEN`, color: NotificacionColor.success, duracion: 5 };
    case 'RECHAZADO': {
      const motivo = textoPlano(de.mensajeRespuestaSifen);
      const codigo = de.codigoRespuestaSifen ? ` (${de.codigoRespuestaSifen})` : '';
      return {
        texto: `SIFEN rechazó la ${documento.toLowerCase()}${codigo}${motivo ? ': ' + motivo : ''}`,
        color: NotificacionColor.danger,
        duracion: 12
      };
    }
    default:
      return {
        texto: `${documento} enviada: SIFEN todavía no respondió. Revisá su estado en unos minutos`,
        color: NotificacionColor.warn,
        duracion: 6
      };
  }
}

/** SIFEN manda el mensaje con entidades («&#237;»). */
function textoPlano(texto: string): string {
  if (!texto) return '';
  return new DOMParser().parseFromString(texto, 'text/html').documentElement.textContent?.trim() ?? '';
}
