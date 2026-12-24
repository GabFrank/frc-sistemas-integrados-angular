import { of, Subject, throwError } from 'rxjs';
import { ConteoCajaDialogComponent } from './conteo-caja-dialog.component';

/** Conteo de efectivo de una caja mayor (central #815). Sin TestBed: dobles de los servicios y de la grilla. */
describe('ConteoCajaDialogComponent', () => {
  const CLAVE = 'frc.conteo-caja-virtual.7.1';
  const errorDeRed = () => Object.assign(new Error('Failed to fetch'),
    { networkError: new Error('Failed to fetch'), graphQLErrors: [] });
  const rechazo = (message: string) => ({ graphQLErrors: [{ message }], message });

  let servicio: any;
  let dialogRef: any;
  let dialogos: any;
  let notificacion: any;
  let comp: ConteoCajaDialogComponent;

  const crear = (saldoSistema: number | null = 1000, rol = true) => {
    comp = new ConteoCajaDialogComponent(
      { cajaVirtual: { id: 7 } as any, moneda: { id: 1, simbolo: 'Gs', decimales: 0 } as any, saldoSistema },
      dialogRef, null, servicio, dialogos, notificacion, { tieneAlgunRol: () => rol } as any);
    comp.ngOnInit();
  };
  /** Lo que hace la grilla al contar: filas, cantidades y total. */
  const contar = (...filas: [number, number][]) => {
    const total = filas.reduce((a, [v, c]) => a + v * c, 0);
    comp.grilla = { cargando: false, filas: filas.map(([valor, cantidad]) => ({ valor, cantidad, subtotal: valor * cantidad })) } as any;
    const cantidades = {};
    filas.forEach(([v, c]) => { if (c) cantidades[String(v)] = c; });
    comp.onCantidadesChange(cantidades);
    comp.onTotalChange(total);
  };
  const enviado = (n = 0) => servicio.onGuardarConteo.calls.argsFor(n)[0];

  beforeEach(() => {
    localStorage.removeItem(CLAVE);
    servicio = { onGuardarConteo: jasmine.createSpy('onGuardarConteo').and.returnValue(of({ id: 5 })) };
    dialogRef = { close: jasmine.createSpy('close'), disableClose: false };
    dialogos = { confirm: jasmine.createSpy('confirm').and.returnValue(of(true)) };
    notificacion = { notification$: { next: jasmine.createSpy('next') }, openWarn: jasmine.createSpy('openWarn') };
    crear();
  });

  afterEach(() => localStorage.removeItem(CLAVE));

  it('sin diferencia guarda el conteo con sus billetes, sin ajustar, y borra el borrador', () => {
    contar([500, 1], [100, 5], [50, 0]);
    expect(comp.hayDiferencia).toBeFalse();
    expect(localStorage.getItem(CLAVE)).not.toBeNull();
    comp.onGuardarConteo();
    expect(enviado()).toEqual(jasmine.objectContaining({
      cajaVirtualId: 7, monedaId: 1, saldoEsperado: 1000, contado: 1000, ajustar: false,
      billetes: [{ valor: 500, cantidad: 1 }, { valor: 100, cantidad: 5 }],
    }));
    expect(enviado().claveIdempotencia).toBeTruthy();
    expect(localStorage.getItem(CLAVE)).toBeNull();
    expect(dialogRef.close).toHaveBeenCalledWith(true);
  });

  it('con diferencia, «Guardar conteo» no pide ajuste y «Crear ajuste» sí, después de confirmar', () => {
    contar([500, 1]);
    comp.onGuardarConteo();
    expect(enviado().ajustar).toBeFalse();
    expect(dialogos.confirm).not.toHaveBeenCalled();
    crear();
    contar([500, 1]);
    comp.onCrearAjuste();
    expect(dialogos.confirm).toHaveBeenCalledTimes(1);
    expect(enviado(1).ajustar).toBeTrue();
    expect(enviado(1).claveIdempotencia).not.toBe(enviado(0).claveIdempotencia);
  });

  it('sin diferencia no hay ajuste, y si no se confirma tampoco', () => {
    contar([500, 2]);
    comp.onCrearAjuste();
    dialogos.confirm.and.returnValue(of(false));
    contar([500, 1]);
    comp.onCrearAjuste();
    expect(servicio.onGuardarConteo).not.toHaveBeenCalled();
  });

  it('no manda una denominación del borrador que la grilla ya no muestra, y agrupa las repetidas', () => {
    localStorage.setItem(CLAVE, JSON.stringify({ cantidades: { '50': 3, '100': 1 }, actualizadoEn: '2026-12-24T10:00:00Z' }));
    crear();
    comp.grilla = { cargando: false, filas: [{ valor: 100, cantidad: 1 }, { valor: 100, cantidad: 2 }] } as any;
    comp.onTotalChange(300);
    comp.onGuardarConteo();
    expect(enviado().billetes).toEqual([{ valor: 100, cantidad: 3 }]);
    expect(enviado().contado).toBe(300);
  });

  it('sin saldo del sistema, sin denominaciones o sin el rol no guarda', () => {
    crear(null);
    contar([500, 1]);
    comp.onGuardarConteo();
    crear();
    contar([500, 1]);
    comp.grillaNoCargo = true;
    comp.onGuardarConteo();
    crear(1000, false);
    contar([500, 1]);
    comp.onGuardarConteo();
    expect(servicio.onGuardarConteo).not.toHaveBeenCalled();
  });

  it('una moneda sin denominaciones no deja guardar ni ajustar', () => {
    contar();
    expect(comp.hayDenominaciones).toBeFalse();
    comp.onGuardarConteo();
    comp.onCrearAjuste();
    expect(dialogos.confirm).not.toHaveBeenCalled();
    expect(servicio.onGuardarConteo).not.toHaveBeenCalled();
  });

  it('guardar en cero pide confirmación', () => {
    dialogos.confirm.and.returnValue(of(false));
    contar([500, 0]);
    comp.onGuardarConteo();
    expect(servicio.onGuardarConteo).not.toHaveBeenCalled();
    dialogos.confirm.and.returnValue(of(true));
    comp.onGuardarConteo();
    expect(enviado()).toEqual(jasmine.objectContaining({ contado: 0, billetes: [], ajustar: false }));
  });

  it('un rechazo al reenviar cierra para releer: el primer envío pudo haberse aplicado', () => {
    servicio.onGuardarConteo.and.returnValue(throwError(errorDeRed));
    contar([500, 1]);
    comp.onGuardarConteo();
    servicio.onGuardarConteo.and.returnValue(throwError(() => rechazo('No tenés permiso')));
    comp.reenviar();
    expect(dialogRef.close).toHaveBeenCalledWith(true);
  });

  it('un doble clic mientras guarda manda un solo pedido', () => {
    const respuesta = new Subject<any>();
    servicio.onGuardarConteo.and.returnValue(respuesta);
    contar([500, 2]);
    comp.onGuardarConteo();
    comp.onGuardarConteo();
    expect(comp.guardando).toBeTrue();
    expect(dialogRef.disableClose).toBeTrue();
    expect(servicio.onGuardarConteo).toHaveBeenCalledTimes(1);
  });

  it('sin respuesta queda abierto, conserva el borrador y reenvía el pedido idéntico', () => {
    servicio.onGuardarConteo.and.returnValue(throwError(errorDeRed));
    contar([500, 1]);
    comp.onGuardarConteo();
    expect(comp.hayPendiente).toBeTrue();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(dialogRef.disableClose).toBeTrue();
    expect(localStorage.getItem(CLAVE)).not.toBeNull();
    comp.onGuardarConteo();
    expect(servicio.onGuardarConteo).toHaveBeenCalledTimes(1);

    servicio.onGuardarConteo.and.returnValue(of({ id: 5 }));
    comp.reenviar();
    expect(enviado(1)).toEqual(enviado(0));
    expect(localStorage.getItem(CLAVE)).toBeNull();
    expect(dialogRef.close).toHaveBeenCalledWith(true);
  });

  it('una respuesta vacía cuenta como sin confirmar, y cerrar así hace releer la caja sin perder el borrador', () => {
    servicio.onGuardarConteo.and.returnValue(of(null));
    contar([500, 1]);
    comp.onGuardarConteo();
    expect(comp.hayPendiente).toBeTrue();
    comp.cerrarSinConfirmar();
    expect(dialogRef.close).toHaveBeenCalledWith(true);
    expect(localStorage.getItem(CLAVE)).not.toBeNull();
  });

  it('un rechazo por saldo cierra para releer y los demás dejan corregir; ninguno borra el borrador', () => {
    servicio.onGuardarConteo.and.returnValue(throwError(() => rechazo('El billete de 500 no está activo en esa moneda.')));
    contar([500, 1]);
    comp.onGuardarConteo();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(dialogRef.disableClose).toBeFalse();
    servicio.onGuardarConteo.and.returnValue(throwError(() => rechazo('El saldo de la caja cambió desde que abriste el conteo')));
    comp.onGuardarConteo();
    expect(dialogRef.close).toHaveBeenCalledWith(true);
    expect(localStorage.getItem(CLAVE)).not.toBeNull();
  });
});
