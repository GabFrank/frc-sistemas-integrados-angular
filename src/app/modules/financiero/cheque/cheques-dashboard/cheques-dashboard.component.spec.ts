import { of } from 'rxjs';
import { ChequesDashboardComponent } from './cheques-dashboard.component';

/** El tablero abre sin rango y una punta vacía no limita ese lado (antes, #811, se completaba con la otra o con hoy). */
describe('ChequesDashboardComponent — rango opcional', () => {
  let cheques: any;
  let c: ChequesDashboardComponent;

  const D = new Date(2026, 10, 20);
  const H = new Date(2026, 10, 25);
  const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  beforeEach(() => {
    cheques = {
      onGetChequesDashboardPage: jasmine.createSpy('onGetChequesDashboardPage').and.returnValue(of({ getTotalElements: 0, getContent: [] })),
      onGetResumenPorDia: jasmine.createSpy('onGetResumenPorDia').and.returnValue(of([])),
      onGetSaldosPorChequera: jasmine.createSpy('onGetSaldosPorChequera').and.returnValue(of([])),
    };
    const mainService = { tieneAlgunRol: () => true };
    c = new ChequesDashboardComponent(cheques, null as any, null as any, { notification$: { next: () => {} } } as any,
      null as any, mainService as any, null as any, null as any);
  });

  const consultado = () => ({
    lista: cheques.onGetChequesDashboardPage.calls.mostRecent().args[0],
    resumen: cheques.onGetResumenPorDia.calls.mostRecent().args[0],
    saldosHasta: cheques.onGetSaldosPorChequera.calls.mostRecent().args[0],
  });

  it('abre sin rango: todos los cheques, la página 1, y los saldos hasta hoy', () => {
    c.ngOnInit();
    const q = consultado();
    expect(q.lista.desde).toBeNull();
    expect(q.lista.hasta).toBeNull();
    expect(q.resumen.desde).toBeNull();
    expect(q.saldosHasta).toBe(ymd(new Date()) + ' 23:59');
    expect(cheques.onGetChequesDashboardPage.calls.mostRecent().args.slice(1, 3)).toEqual([0, 25]);
    expect(c.desdeControl.value).toBeNull();
  });

  it('con las dos puntas consulta el rango tal cual', () => {
    c.desdeControl.setValue(D);
    c.hastaControl.setValue(H);
    c.recargar();
    const q = consultado();
    expect(q.lista.desde).toBe(ymd(D) + ' 00:00');
    expect(q.lista.hasta).toBe(ymd(H) + ' 23:59');
    expect(q.saldosHasta).toBe(ymd(H) + ' 23:59');
  });

  it('sin «hasta» no limita por arriba, y no completa el campo', () => {
    c.desdeControl.setValue(D);
    c.hastaControl.setValue(null);
    c.recargar();
    const q = consultado();
    expect(q.lista.desde).toBe(ymd(D) + ' 00:00');
    expect(q.lista.hasta).toBeNull();
    expect(q.resumen.hasta).toBeNull();
    expect(c.hastaControl.value).toBeNull();
  });

  it('«Restablecer» vuelve a sin rango', () => {
    c.desdeControl.setValue(D);
    c.hastaControl.setValue(H);
    c.limpiarFiltros();
    expect(c.desdeControl.value).toBeNull();
    expect(consultado().lista.desde).toBeNull();
    expect(consultado().lista.hasta).toBeNull();
  });

  it('el «hasta» vaciado al empezar un rango nuevo no dispara consultas', () => {
    c.desdeControl.setValue(D);
    c.hastaControl.setValue(null);
    c.onHastaChange();
    expect(cheques.onGetChequesDashboardPage).not.toHaveBeenCalled();
    expect(cheques.onGetSaldosPorChequera).not.toHaveBeenCalled();

    c.hastaControl.setValue(H);
    c.onHastaChange();
    expect(cheques.onGetChequesDashboardPage).toHaveBeenCalledTimes(1);
  });
});
