import { fakeAsync, tick } from '@angular/core/testing';
import { MatOptionSelectionChange } from '@angular/material/core';
import { of, Subject, throwError } from 'rxjs';
import { EmitirChequeDialogComponent } from './emitir-cheque-dialog.component';

/** Beneficiario con sugerencias de proveedor al tipear (sin abrir el buscador). */
describe('EmitirChequeDialogComponent — sugerencias de beneficiario', () => {
  const AGRO = { id: 7, persona: { nombre: 'AGROFERT SA', documento: '800-1' } };
  const AGRO2 = { id: 8, persona: { nombre: 'AGRO SUR', documento: '800-2' } };
  let c: EmitirChequeDialogComponent;
  let buscador: jasmine.SpyObj<any>;
  let cheques: jasmine.SpyObj<any>;

  const tipear = (texto: string) => {
    c.beneficiarioControl.setValue(texto);
    c.onBeneficiarioInput();
  };
  const elegir = (i: number) => {
    const s = c.sugerencias[i];
    c.beneficiarioControl.setValue(s.nombre); // lo que hace el autocomplete con el [value] de la opción
    c.elegirSugerencia(s, { isUserInput: true } as MatOptionSelectionChange);
  };
  const emitir = () => {
    const ch = { id: 3, hojasDisponibles: 10, siguienteNumero: 100, cuentaBancaria: { moneda: null } } as any;
    c.chequeraControl.setValue(ch);
    c.onChequeraChange(ch);
    (c.totalControl as any).setValue(1000);
    c.onSave();
    const v = cheques.onEmitirCheques.calls.mostRecent()?.args[0];
    tick(400); // la pausa del next('') de onSave (RxJS la programa con setInterval)
    return v;
  };

  beforeEach(() => {
    buscador = jasmine.createSpyObj('BuscadorService', ['buscarRapido', 'etiqueta']);
    buscador.buscarRapido.and.returnValue(of([AGRO, AGRO2]));
    buscador.etiqueta.and.callFake((_t: string, p: any) => p.persona.nombre + ' (' + p.persona.documento + ')');
    cheques = jasmine.createSpyObj('ChequeService', ['onEmitirCheques']);
    cheques.onEmitirCheques.and.returnValue(new Subject());
    const chequeras = jasmine.createSpyObj('ChequeraService', ['onLeerChequeras']);
    chequeras.onLeerChequeras.and.returnValue(of([]));
    const numeracion = jasmine.createSpyObj('NumeracionChequeraService', ['onGetProximos']);
    numeracion.onGetProximos.and.callFake((_id: number, n: number) => of(Array.from({ length: n }, (_, i) => 100 + i)));
    const moneda = jasmine.createSpyObj('MonedaService', ['currencyOptionsMontoPositivo']);
    moneda.currencyOptionsMontoPositivo.and.returnValue({ precision: 0 });
    const notificacion = jasmine.createSpyObj('NotificacionSnackbarService', ['openAlgoSalioMal', 'openWarn', 'openSucess']);
    c = new EmitirChequeDialogComponent({ disableClose: false } as any, chequeras, cheques, notificacion,
      {} as any, numeracion, moneda, buscador);
    c.ngOnInit();
  });

  it('con menos de 2 letras no consulta; la pausa agrupa el tipeo en una consulta', fakeAsync(() => {
    tipear('A');
    tick(500);
    expect(buscador.buscarRapido).not.toHaveBeenCalled();
    tipear('AG');
    tick(200);
    tipear('AGR');
    tick(400);
    expect(buscador.buscarRapido).toHaveBeenCalledTimes(1);
    expect(buscador.buscarRapido).toHaveBeenCalledWith('proveedor', 'AGR');
    expect(c.sugerencias.map(s => s.texto)).toEqual(['AGROFERT SA (800-1)', 'AGRO SUR (800-2)']);
  }));

  it('elegir vincula el proveedor, deja solo el nombre y no vuelve a consultar', fakeAsync(() => {
    tipear('AGR');
    tick(400);
    elegir(0);
    tick(1000);
    expect(c.proveedor).toBe(AGRO as any);
    expect(c.beneficiarioControl.value).toBe('AGROFERT SA');
    expect(buscador.buscarRapido).toHaveBeenCalledTimes(1);
    const v = emitir();
    expect(v.beneficiario).toBe('AGROFERT SA');
    expect(v.proveedorId).toBe(7);
  }));

  it('una respuesta de un texto viejo no pisa la lista', fakeAsync(() => {
    const lenta = new Subject<any[]>();
    buscador.buscarRapido.and.returnValues(lenta, of([AGRO2]));
    tipear('AGR');
    tick(400);
    tipear('AGRO S');
    lenta.next([AGRO]);
    expect(c.sugerencias).toEqual([]);
    tick(400);
    expect(c.sugerencias.map(s => s.item.id)).toEqual([8]);
  }));

  it('un error avisa y el texto libre sigue valiendo', fakeAsync(() => {
    buscador.buscarRapido.and.returnValue(throwError(() => new Error('corte')));
    tipear('JUAN');
    tick(400);
    expect(c.avisoSugerencias).toBe('No se pudieron buscar proveedores');
    tipear('JUAN P');
    expect(c.avisoSugerencias).toBeNull();
    const v = emitir();
    expect(v.beneficiario).toBe('JUAN P');
    expect(v.proveedorId).toBeNull();
  }));

  it('reescribir otro nombre suelta el proveedor; el mismo nombre lo conserva', fakeAsync(() => {
    tipear('AGR');
    tick(400);
    elegir(0);
    tipear('agrofert  sa ');
    expect(c.proveedor).toBe(AGRO as any);
    tipear('JUAN PEREZ');
    tick(400);
    expect(c.proveedor).toBeNull();
    const v = emitir();
    expect(v.beneficiario).toBe('JUAN PEREZ');
    expect(v.proveedorId).toBeNull();
  }));

  it('emitir descarta la búsqueda en vuelo', fakeAsync(() => {
    tipear('AGR');
    emitir();
    tick(1000);
    expect(buscador.buscarRapido).not.toHaveBeenCalled();
    expect(c.sugerencias).toEqual([]);
  }));

  it('volver del buscador limpia las sugerencias viejas; una validación fallida no las borra', fakeAsync(() => {
    tipear('AGR');
    tick(400);
    expect(c.sugerencias.length).toBe(2);
    c.onSave(); // sin chequera ni monto: no emite
    expect(cheques.onEmitirCheques).not.toHaveBeenCalled();
    expect(c.sugerencias.length).toBe(2);
    (c as any).proveedorService = { onSearchProveedorPorTexto: () => of(AGRO2) };
    c.buscarProveedor();
    expect(c.proveedor).toBe(AGRO2 as any);
    expect(c.sugerencias).toEqual([]);
    tick(1000);
    expect(buscador.buscarRapido).toHaveBeenCalledTimes(1);
  }));

  it('una opción que se deselecciona sola no cambia el proveedor; los acentos no lo sueltan', fakeAsync(() => {
    tipear('AGR');
    tick(400);
    c.elegirSugerencia(c.sugerencias[1], { isUserInput: false } as MatOptionSelectionChange);
    expect(c.proveedor).toBeNull();
    elegir(0);
    tipear('Agrofért SA');
    expect(c.proveedor).toBe(AGRO as any);
    tick(400);
  }));

  it('la × suelta el proveedor y vacía el campo', fakeAsync(() => {
    tipear('AGR');
    tick(400);
    elegir(0);
    c.quitarProveedor();
    expect(c.proveedor).toBeNull();
    expect(c.beneficiarioControl.value).toBe('');
    expect(c.sugerencias).toEqual([]);
    tick(400);
    const v = emitir();
    expect(v.beneficiario).toBeNull();
    expect(v.proveedorId).toBeNull();
  }));
});
