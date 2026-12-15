import { of, throwError } from 'rxjs';
import { numeroDocumentoSifen, numerosConSerie } from './serieSifenUtils';

describe('serieSifenUtils', () => {

  it('arma la serie con el establecimiento de la sucursal y el punto del timbrado (#875)', () => {
    // NC n.º 1 de la Sucursal KM2: CDC …021001…
    expect(numeroDocumentoSifen({ puntoExpedicion: '1', sucursal: { codigoEstablecimientoFactura: '21' } }, 1))
      .toBe('021-001-0000001');
    // NR n.º 1 del depósito 13: punto 002, sucursal sin código.
    expect(numeroDocumentoSifen({ puntoExpedicion: '002', sucursal: {} }, 1)).toBe('001-002-0000001');
  });

  it('cae a 001 como el central: sin timbrado, código vacío o no numérico', () => {
    expect(numeroDocumentoSifen(null, 42)).toBe('001-001-0000042');
    expect(numeroDocumentoSifen({ puntoExpedicion: ' ', sucursal: { codigoEstablecimientoFactura: 'A1' } }, 42))
      .toBe('001-001-0000042');
    expect(numeroDocumentoSifen({ puntoExpedicion: '1' }, null)).toBe('');
  });

  it('consulta una vez por timbrado y sucursal, y deja sin serie solo lo que falló', (done) => {
    const consultas: string[] = [];
    const serie = (id: number, sucursalId: number) => {
      consultas.push(`${sucursalId}-${id}`);
      if (sucursalId === 9) return throwError(() => new Error('red'));
      return of(sucursalId === 24 ? { puntoExpedicion: '1', sucursal: { codigoEstablecimientoFactura: '021' } } : null);
    };
    const notas = [
      { id: 1, sucursalId: 24, timbradoDetalleId: 108, numero: 1 },
      { id: 2, sucursalId: 24, timbradoDetalleId: 108, numero: 2 },
      { id: 1, sucursalId: 9, timbradoDetalleId: 108, numero: 5 },
      { id: 3, sucursalId: 7, timbradoDetalleId: 50, numero: 3 },
      { id: 4, sucursalId: 7, timbradoDetalleId: null, numero: 4 },
    ];

    numerosConSerie(notas, n => n.numero, serie).subscribe(numeros => {
      expect(consultas).toEqual(['24-108', '9-108', '7-50']);
      expect(numeros['24-1']).toBe('021-001-0000001');
      expect(numeros['24-2']).toBe('021-001-0000002');
      expect(numeros['9-1']).toBe('0000005');
      expect(numeros['7-3']).toBe('001-001-0000003');
      expect(numeros['7-4']).toBe('001-001-0000004');
      done();
    });
  });

  it('sin notas emite un mapa vacío sin consultar', (done) => {
    numerosConSerie([], () => 1, () => { throw new Error('no debería consultar'); })
      .subscribe(numeros => {
        expect(numeros).toEqual({});
        done();
      });
  });
});
