import { NotificacionColor } from '../../../notificacion-snackbar.service';
import { avisoResultadoSifen } from './aviso-resultado-sifen';

describe('avisoResultadoSifen', () => {
  it('aprobada avisa éxito', () => {
    const aviso = avisoResultadoSifen({ estado: 'APROBADO' }, 'Nota de crédito');
    expect(aviso.color).toBe(NotificacionColor.success);
    expect(aviso.texto).toBe('Nota de crédito aprobada por SIFEN');
  });

  it('rechazada avisa el motivo legible con su código', () => {
    const aviso = avisoResultadoSifen({
      estado: 'RECHAZADO',
      codigoRespuestaSifen: '2441',
      mensajeRespuestaSifen: 'El CDC asociado no corresponde al receptor del documento electr&#243;nico'
    }, 'Nota de crédito');
    expect(aviso.color).toBe(NotificacionColor.danger);
    expect(aviso.texto).toBe('SIFEN rechazó la nota de crédito (2441): El CDC asociado no corresponde al receptor del documento electrónico');
  });

  it('rechazada sin mensaje no deja dos puntos colgando', () => {
    expect(avisoResultadoSifen({ estado: 'RECHAZADO' }, 'Nota de remisión').texto).toBe('SIFEN rechazó la nota de remisión');
  });

  it('en lote o pendiente avisa que SIFEN no respondió', () => {
    for (const estado of ['EN_LOTE', 'PENDIENTE', undefined]) {
      const aviso = avisoResultadoSifen({ estado }, 'Nota de crédito');
      expect(aviso.color).toBe(NotificacionColor.warn);
      expect(aviso.texto).toContain('todavía no respondió');
    }
  });
});
