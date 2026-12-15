import { of, throwError } from 'rxjs';
import { ChequesDashboardComponent } from './cheques-dashboard.component';
import { EstadoCheque } from '../cheque.model';

/** #767 (Nº en todas las fechas), y la lista paginada y ordenada en el central, con chips de estado. */
describe('ChequesDashboardComponent — búsqueda, página, orden y chips', () => {
  let cheques: any;
  let numeracion: any;
  let c: ChequesDashboardComponent;

  const pagina = (n: number) => of({ getTotalElements: n, getContent: [] });

  beforeEach(() => {
    cheques = {
      onGetChequesDashboardPage: jasmine.createSpy('onGetChequesDashboardPage').and.returnValue(pagina(60)),
      onGetResumenPorDia: jasmine.createSpy('onGetResumenPorDia').and.returnValue(of([])),
      onGetSaldosPorChequera: jasmine.createSpy('onGetSaldosPorChequera').and.returnValue(of([])),
    };
    numeracion = { onGetInutilizados: jasmine.createSpy('onGetInutilizados').and.returnValue(of([])) };
    c = new ChequesDashboardComponent(cheques, null as any, null as any, { notification$: { next: () => {} } } as any,
      null as any, null as any, null as any, numeracion);
    c.desdeControl.setValue(new Date(2026, 10, 27));
    c.hastaControl.setValue(new Date(2026, 10, 27));
    c.estadoSel = 'COBRADOS';
    c.tipoFechaSel = 'PAGO';
  });

  const llamada = () => cheques.onGetChequesDashboardPage.calls.mostRecent().args;
  const lista = () => llamada()[0];
  const resumen = () => cheques.onGetResumenPorDia.calls.mostRecent().args[0];

  it('un Nº consulta sin rango y en todos los estados, por emisión', () => {
    c.textoControl.setValue(' 303644 ');
    c.recargar();
    expect(c.buscandoNumero).toBeTrue();
    expect(lista()).toEqual(jasmine.objectContaining({ desde: null, hasta: null, tipoFecha: 'EMISION', estados: [] }));
    // El KPI suma plata comprometida: sin estado, como «Todos», deja afuera los anulados.
    expect(resumen().estados).toEqual([EstadoCheque.DIFERIDO, EstadoCheque.EMITIDO, EstadoCheque.COBRADO]);
  });

  it('un texto con letras respeta el rango, el estado y el tipo de fecha elegidos', () => {
    c.textoControl.setValue('garcia 12');
    c.recargar();
    expect(c.buscandoNumero).toBeFalse();
    expect(lista()).toEqual(jasmine.objectContaining({
      desde: '2026-11-27 00:00', hasta: '2026-11-27 23:59', tipoFecha: 'PAGO', estados: [EstadoCheque.COBRADO],
    }));
  });

  it('con la vista de inutilizados, un Nº igual busca cheques', () => {
    c.estadoSel = 'INUTILIZADOS';
    c.textoControl.setValue('12');
    c.recargar();
    expect(numeracion.onGetInutilizados).not.toHaveBeenCalled();
    expect(lista().estados).toEqual([]);
  });

  it('un Nº quita el foco de día, que escondería el cheque', () => {
    c.focoDesdeControl.setValue(new Date(2026, 10, 27));
    c.textoControl.setValue('12');
    c.recargar();
    expect(c.focoDesdeControl.value).toBeNull();
  });

  it('el orden lo pide al central y vuelve a la página 1; sin dirección, del más nuevo al más viejo', () => {
    c.recargar();
    c.pag.onPage({ pageIndex: 2, pageSize: 25, length: 60 });
    expect(llamada().slice(1, 3)).toEqual([2, 25]);
    c.onSortChange({ active: 'monto', direction: 'desc' });
    expect(llamada().slice(1)).toEqual([0, 25, 'monto', 'desc']);
    c.onSortChange({ active: 'monto', direction: '' });
    expect(llamada().slice(3)).toEqual([null, null]);
  });

  it('cambiar de página repite el filtro aplicado, no lo que se tipeó después', () => {
    c.recargar();
    c.textoControl.setValue('otro');
    c.pag.onPage({ pageIndex: 1, pageSize: 25, length: 60 });
    expect(lista().texto).toBeNull();
  });

  it('después de cobrar o anular queda la página a la vista', () => {
    c.recargar();
    c.pag.onPage({ pageIndex: 1, pageSize: 25, length: 60 });
    c.recargar(false);
    expect(llamada().slice(1, 3)).toEqual([1, 25]);
  });

  it('cada estado lleva su chip: cobrado en verde', () => {
    cheques.onGetChequesDashboardPage.and.returnValue(of({ getTotalElements: 2, getContent: [
      { id: 1, estado: EstadoCheque.COBRADO }, { id: 2, estado: EstadoCheque.ANULADO }] }));
    c.recargar();
    const filas = c.dataSource.data;
    expect(filas[0]._chipColor).toBe('#81c784');
    expect(filas[1]._chipColor).toBe('#e57373');
  });

  it('los inutilizados se paginan en la pantalla', () => {
    const lista30 = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, numero: i + 1, chequera: { id: 1 } }));
    numeracion.onGetInutilizados.and.returnValue(of(lista30));
    c.estadoSel = 'INUTILIZADOS';
    c.recargar();
    expect(c.pag.total).toBe(30);
    expect(c.dataSource.data.length).toBe(25);
    c.pag.onPage({ pageIndex: 1, pageSize: 25, length: 30 });
    expect(c.dataSource.data.length).toBe(5);
    expect(c.dataSource.data[0]._chipColor).toBe('#9e9e9e');
  });

  it('refrescar relee el filtro aplicado, no lo tipeado sin aplicar', () => {
    c.recargar();
    c.textoControl.setValue('otro');
    c.recargar(false);
    expect(lista().texto).toBeNull();
    expect(resumen().texto).toBeNull();
  });

  it('un filtro nuevo que falla vacía la tabla; una página que falla deja lo que se veía', () => {
    cheques.onGetChequesDashboardPage.and.returnValue(of({ getTotalElements: 30, getContent: [{ id: 1, estado: EstadoCheque.COBRADO }] }));
    c.recargar();
    expect(c.dataSource.data.length).toBe(1);
    cheques.onGetChequesDashboardPage.and.returnValue(throwError(() => new Error('corte')));
    c.pag.onPage({ pageIndex: 1, pageSize: 25, length: 30 });
    expect(c.dataSource.data.length).toBe(1);
    expect(c.lecturaFallo).toBeTrue();
    c.recargar();
    expect(c.dataSource.data.length).toBe(0);
  });

  it('los inutilizados se ordenan en la pantalla', () => {
    numeracion.onGetInutilizados.and.returnValue(of([3, 1, 2].map(n => ({ id: n, numero: n, chequera: { id: 1 } }))));
    c.estadoSel = 'INUTILIZADOS';
    c.recargar();
    c.onSortChange({ active: 'numero', direction: 'desc' });
    expect(c.dataSource.data.map(r => r.numero)).toEqual([3, 2, 1]);
    expect(cheques.onGetChequesDashboardPage).not.toHaveBeenCalled();
  });
});
