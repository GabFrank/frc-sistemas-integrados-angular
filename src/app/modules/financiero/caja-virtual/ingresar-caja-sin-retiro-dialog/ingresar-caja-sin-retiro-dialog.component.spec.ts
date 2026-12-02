import { of, Subject, throwError } from 'rxjs';
import { IngresarCajaSinRetiroDialogComponent } from './ingresar-caja-sin-retiro-dialog.component';
import { CajaSinRetiro } from '../../retiro/retiro.model';

/** Carga de montos de una caja del PDV que cerró sin retiros. Sin TestBed: dobles de los servicios. */
describe('IngresarCajaSinRetiroDialogComponent', () => {
  const caja = { cajaId: 7, sucursalId: 24, sucursalNombre: 'SUC 24', fechaCierre: '2026-12-01T20:00:00' } as CajaSinRetiro;
  const monedas = [
    { id: 3, denominacion: 'DOLAR', decimales: 2 },
    { id: 1, denominacion: 'GUARANI', decimales: 0 },
    { id: 2, denominacion: 'REAL', decimales: 2 },
    { id: 9, denominacion: 'PESO', decimales: 2 },
  ];

  let retiroService: any;
  let dialogRef: any;
  let dialogos: any;
  let notificacion: any;
  let comp: IngresarCajaSinRetiroDialogComponent;

  beforeEach(() => {
    retiroService = { onIngresarCajaSinRetiro: jasmine.createSpy('onIngresarCajaSinRetiro').and.returnValue(of(true)) };
    dialogRef = { close: jasmine.createSpy('close') };
    dialogos = { confirm: jasmine.createSpy('confirm').and.returnValue(of(true)) };
    notificacion = { notification$: { next: jasmine.createSpy('next') }, openWarn: jasmine.createSpy('openWarn') };
    const monedaService = {
      onGetAll: () => of(monedas),
      currencyOptionsMontoPositivo: () => ({}),
    };
    comp = new IngresarCajaSinRetiroDialogComponent(dialogRef,
      { cajaVirtual: { id: 20, nombre: 'CAJA MAYOR' } as any, caja }, retiroService, monedaService as any,
      dialogos, notificacion);
    comp.ngOnInit();
  });

  const fila = (id: number) => comp.filas.find(f => f.moneda.id === id);

  it('ofrece solo Gs, R$ y US$, en ese orden', () => {
    expect(comp.filas.map(f => f.moneda.id)).toEqual([1, 2, 3]);
  });

  it('sin montos no pregunta ni envía', () => {
    fila(1).control.setValue(0);
    comp.onIngresar();
    expect(comp.hayMontos).toBeFalse();
    expect(dialogos.confirm).not.toHaveBeenCalled();
    expect(retiroService.onIngresarCajaSinRetiro).not.toHaveBeenCalled();
  });

  it('manda solo las monedas con monto, con la observación recortada, y cierra con true', () => {
    fila(1).control.setValue(500000);
    fila(2).control.setValue(150.5);
    comp.observacionControl.setValue('  sin luz  ');
    expect(comp.hayMontos).toBeTrue();
    comp.onIngresar();
    expect(dialogos.confirm.calls.mostRecent().args[1]).toBe('¿Ingresar 500.000 Gs · 150,5 R$ a CAJA MAYOR?');
    expect(retiroService.onIngresarCajaSinRetiro).toHaveBeenCalledWith(7, 24, 20,
      [{ monedaId: 1, monto: 500000 }, { monedaId: 2, monto: 150.5 }], 'sin luz');
    expect(dialogRef.close).toHaveBeenCalledWith(true);
  });

  it('un doble clic mientras se pregunta no abre otra confirmación', () => {
    const respuesta = new Subject<boolean>();
    dialogos.confirm.and.returnValue(respuesta);
    fila(1).control.setValue(1000);
    comp.onIngresar();
    comp.onIngresar();
    expect(dialogos.confirm).toHaveBeenCalledTimes(1);
    respuesta.next(true);
    expect(retiroService.onIngresarCajaSinRetiro).toHaveBeenCalledTimes(1);
  });

  it('si el usuario dice que no, no envía', () => {
    dialogos.confirm.and.returnValue(of(false));
    fila(1).control.setValue(1000);
    comp.onIngresar();
    expect(retiroService.onIngresarCajaSinRetiro).not.toHaveBeenCalled();
    expect(comp.isSaving).toBeFalse();
  });

  it('un rechazo del central deja el diálogo abierto para corregir', () => {
    retiroService.onIngresarCajaSinRetiro.and.returnValue(throwError(() => new Error('ya se ingresó')));
    fila(1).control.setValue(1000);
    comp.onIngresar();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(comp.isSaving).toBeFalse();
  });
});
