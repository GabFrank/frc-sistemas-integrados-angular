import { NEVER, Subject, of, throwError } from 'rxjs';
import { VentaTouchComponent } from './venta-touch.component';

/** «Finalizar con factura» (#301 del filial): la factura guardada sin imprimir sale al cerrar la venta, pase lo que pase. */
describe('VentaTouchComponent: factura ligada se imprime al vincular', () => {
  let impresas: any[];
  let vinculadas: any[];
  let porVenta: any[];

  const componente = (vinculo: any) => {
    const c: any = Object.create(VentaTouchComponent.prototype);
    c.mainService = { sucursalActual: { id: 24 } };
    c.notificacionSnackbar = { notification$: new Subject<any>() };
    c.ventaService = { onReimprimirVenta: (...a: any[]) => { porVenta.push(a); return of(true); } };
    c.facturaLegalService = {
      onVincularFacturaAVenta: (...a: any[]) => { vinculadas.push(a); return vinculo; },
      onImprimirFacturaLigada: (...a: any[]) => impresas.push(a),
    };
    return c;
  };

  beforeEach(() => {
    impresas = [];
    vinculadas = [];
    porVenta = [];
    spyOn(console, 'error');
  });

  it('vincula y después la imprime por la venta (reimprimirVenta existe en todo filial)', () => {
    componente(of(true)).cerrarFacturaLigada(9, 100, true);
    expect(vinculadas.length).toBe(1);
    expect(porVenta).toEqual([[100, false]]);
    expect(impresas).toEqual([]);
  });

  it('si el vínculo falla, la imprime igual una vez, por la factura', () => {
    componente(throwError(() => new Error('Failed to fetch'))).cerrarFacturaLigada(9, 100, true);
    expect(impresas).toEqual([[9, 24]]);
    expect(porVenta).toEqual([]);
  });

  it('no imprime antes de que vuelva el vínculo', () => {
    componente(NEVER).cerrarFacturaLigada(9, 100, true);
    expect(impresas).toEqual([]);
    expect(porVenta).toEqual([]);
  });

  it('sin venta guardada imprime sin vincular', () => {
    componente(of(true)).cerrarFacturaLigada(9, null, true);
    expect(vinculadas).toEqual([]);
    expect(impresas).toEqual([[9, 24]]);
  });

  it('una factura que ya se imprimió al guardarla no vuelve a salir', () => {
    componente(of(true)).cerrarFacturaLigada(9, 100, false);
    componente(of(true)).cerrarFacturaLigada(9, null, false);
    expect(vinculadas.length).toBe(1);
    expect(impresas).toEqual([]);
    expect(porVenta).toEqual([]);
  });
});
