import { of, Subject } from 'rxjs';
import { IngresarRetiroCajaMayorDialogComponent } from './ingresar-retiro-caja-mayor-dialog.component';
import { CajaSinRetiro } from '../../retiro/retiro.model';

/** Bloque de cajas sin retiros del diálogo «Ingresar retiro de PDV». Sin TestBed: dobles de los servicios. */
describe('IngresarRetiroCajaMayorDialogComponent — cajas sin retiro', () => {
  const cerrada = (cajaId: number) => ({ cajaId, sucursalId: 24, sucursalNombre: 'SUC 24', abierta: false }) as CajaSinRetiro;
  const ingresada = (cajaId: number) => ({ ...cerrada(cajaId), cajaVirtualNombre: 'CAJA MAYOR', usuario: 'ANA',
    montoGs: 1000 }) as CajaSinRetiro;

  let retiroService: any;
  let dialog: any;
  let comp: IngresarRetiroCajaMayorDialogComponent;
  const respuestas: Record<number, Subject<CajaSinRetiro[]>> = {};

  beforeEach(() => {
    retiroService = {
      onGetIngresadosDeCaja: () => of([]),
      onGetCajasSinRetiro: jasmine.createSpy('onGetCajasSinRetiro').and.callFake((cajaId: number) =>
        (respuestas[cajaId] = new Subject<CajaSinRetiro[]>())),
    };
    dialog = { open: jasmine.createSpy('open').and.returnValue({ afterClosed: () => of(null) }) };
    comp = new IngresarRetiroCajaMayorDialogComponent({ close: () => {} } as any,
      { cajaVirtual: { id: 20, nombre: 'CAJA MAYOR' } } as any, retiroService, {} as any, {} as any, {} as any,
      dialog, {} as any, {} as any, {} as any);
  });

  const buscar = (cajaId: number) => (comp as any).cargarProcesados(cajaId, null, undefined);

  it('separa las cajas por ingresar de las ya ingresadas', () => {
    buscar(7);
    respuestas[7].next([cerrada(7), ingresada(7)]);
    expect(comp.cajasSinRetiro.length).toBe(1);
    expect(comp.avisosSinRetiro.length).toBe(1);
    expect(comp.avisosSinRetiro[0]).toContain('ingresada sin retiro (1.000 Gs) en CAJA MAYOR por ANA');
  });

  it('la respuesta de la caja anterior no pisa la de la caja nueva', () => {
    buscar(7);
    buscar(8);
    respuestas[8].next([]);
    respuestas[7].next([cerrada(7)]);
    expect(comp.cajasSinRetiro).toEqual([]);
  });

  it('el rol acotado no abre la carga de montos', () => {
    comp.acotado = true;
    comp.onIngresarSinRetiro(cerrada(7));
    expect(dialog.open).not.toHaveBeenCalled();
  });
});
