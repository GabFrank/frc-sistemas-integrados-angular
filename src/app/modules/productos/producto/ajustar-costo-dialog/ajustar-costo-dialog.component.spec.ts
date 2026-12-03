import { BehaviorSubject, of, Subject } from 'rxjs';
import { AjustarCostoDialogComponent } from './ajustar-costo-dialog.component';
import { CostoEnCosteo } from '../../../operaciones/costo-por-producto/costo-por-producto.service';

// #836: el costo se carga en la moneda de Costos cuando el central lo soporta, sin reinterpretar lo cargado.
describe('AjustarCostoDialogComponent — moneda de costeo', () => {
  const gs = { id: '1', denominacion: 'GUARANI', simbolo: 'Gs.', decimales: 0 } as any;
  const usd = { id: '2', denominacion: 'DOLAR', simbolo: 'US$', decimales: 2 } as any;
  const costoUsd: CostoEnCosteo = { moneda: usd, costoMedio: 80.1234, ultimoPrecioCompra: 79.5 };

  let empresa$: BehaviorSubject<any>;
  let costeo$: Subject<CostoEnCosteo | null>;
  let cotizacion$: Subject<number | null>;
  let guardado: any;
  let component: AjustarCostoDialogComponent;

  function crear(): AjustarCostoDialogComponent {
    empresa$ = new BehaviorSubject<any>(gs);
    costeo$ = new Subject();
    cotizacion$ = new Subject();
    guardado = null;
    const costoService = {
      getCostoEnCosteo: () => costeo$,
      getCotizacionAjusteCosto: () => cotizacion$,
      onSaveCostoPorProducto: (input: any) => { guardado = input; return of({}); },
    };
    const monedaModuloService = {
      empresa$,
      monedaDe: () => of(usd),
      esMonedaEmpresa: (m: any) => !m || String(m.id) === '1',
    };
    const c = new AjustarCostoDialogComponent(
      { producto: { id: 10, descripcion: 'TG 15 MG', costo: { costoMedio: 501471, ultimoPrecioCompra: 501471 } } as any },
      { close: () => {} } as any,
      costoService as any,
      { openWarn: () => {}, openGuardadoConExito: () => {} } as any,
      { openDialog: () => ({ requestId: 1 }), closeDialog: () => {} } as any,
      { confirm: () => of(true) } as any,
      { usuarioActual: { id: 5 } } as any,
      monedaModuloService as any,
    );
    c.ngOnInit();
    return c;
  }

  beforeEach(() => (component = crear()));

  it('sin cotización del central queda en Gs y guarda como siempre', () => {
    costeo$.next(costoUsd);
    cotizacion$.next(null);
    expect(component.modoCosteo).toBeFalse();
    expect(component.simboloCosto).toBe('Gs.');
    component.costoControl.setValue(510000);
    component.ejecutarGuardado(510000);
    expect(guardado.costoMedio).toBe(510000);
    expect(guardado.costoMedioCosteo).toBeUndefined();
    expect(guardado.monedaCosteoId).toBeUndefined();
  });

  it('con cotización pasa a US$ y guarda el valor en la moneda de costeo', () => {
    costeo$.next(costoUsd);
    cotizacion$.next(7350);
    expect(component.modoCosteo).toBeTrue();
    expect(component.simboloCosto).toBe('US$');
    expect(component.stepCosto).toBe('0.0001');
    expect(component.costoControl.value).toBe(80.1234);
    component.costoControl.setValue(81.54);
    expect(component.diferenciaCosto).toBeCloseTo(1.4166, 4);
    expect(component.nuevoCostoEmpresa).toBeCloseTo(599319, 0);
    component.ejecutarGuardado(81.54);
    expect(guardado.costoMedioCosteo).toBe(81.54);
    expect(guardado.monedaCosteoId).toBe(2);
  });

  it('si el usuario ya escribió en Gs, el costeo que llega tarde no lo reinterpreta', () => {
    component.costoControl.setValue(5000);
    component.costoControl.markAsDirty();
    costeo$.next(costoUsd);
    cotizacion$.next(7350);
    expect(component.modoCosteo).toBeFalse();
    component.ejecutarGuardado(5000);
    expect(guardado.costoMedioCosteo).toBeUndefined();
  });

  it('en US$ no vuelve a Gs aunque el sondeo re-emita sin costeo', () => {
    costeo$.next(costoUsd);
    cotizacion$.next(7350);
    costeo$.next(null);
    expect(component.modoCosteo).toBeTrue();
    expect(component.simboloCosto).toBe('US$');
  });

  it('en US$ una re-emisión de la moneda de la empresa no pisa el valor ni el step', () => {
    costeo$.next(costoUsd);
    cotizacion$.next(7350);
    empresa$.next(gs);
    expect(component.costoControl.value).toBe(80.1234);
    expect(component.stepCosto).toBe('0.0001');
  });
});
