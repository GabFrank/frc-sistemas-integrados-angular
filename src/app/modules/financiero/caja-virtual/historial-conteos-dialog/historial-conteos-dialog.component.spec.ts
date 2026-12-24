import { of } from 'rxjs';
import { HistorialConteosDialogComponent } from './historial-conteos-dialog.component';

/** Historial de conteos de una moneda de la caja (central #815). Sin TestBed: doble del servicio. */
describe('HistorialConteosDialogComponent', () => {
  let servicio: any;
  let comp: HistorialConteosDialogComponent;

  beforeEach(() => {
    servicio = { onGetConteos: jasmine.createSpy('onGetConteos').and.returnValue(of({
      getTotalElements: 12,
      getContent: [
        { id: 4, diferencia: -0.4, movimientoId: null, usuario: { nickname: 'MR' } },
        { id: 3, diferencia: -400, movimientoId: 900, ajusteAnulado: false, usuario: { persona: { nombre: 'ANA' } } },
        { id: 2, diferencia: 50, movimientoId: 899, ajusteAnulado: true, usuario: null },
      ],
    })) };
    comp = new HistorialConteosDialogComponent(
      { cajaVirtual: { id: 7 } as any, moneda: { id: 1, decimales: 0 } as any }, servicio);
    comp.ngOnInit();
  });

  it('pide la primera página de esa caja y moneda, y la siguiente desde el paginador', () => {
    expect(servicio.onGetConteos).toHaveBeenCalledWith(7, 1, 0, 10);
    comp.pag.onPage({ pageIndex: 1, pageSize: 10, length: 12 });
    expect(servicio.onGetConteos.calls.mostRecent().args).toEqual([7, 1, 1, 10]);
  });

  it('distingue sin diferencia, faltante y sobrante, y el estado del ajuste', () => {
    const filas = comp.dataSource.data;
    expect(filas.map(f => f._resultado)).toEqual(['Sin diferencia', 'Faltante', 'Sobrante']);
    expect(filas[0].diferencia).toBe(0);
    expect(filas.map(f => f._ajuste)).toEqual(['Sin ajuste', 'Ajustado', 'Ajuste anulado']);
    expect(filas.map(f => f._usuario)).toEqual(['MR', 'ANA', '-']);
  });

  it('el detalle de billetes se abre, se cierra y no queda abierto al cambiar de página', () => {
    const [fila] = comp.dataSource.data;
    comp.onVerBilletes(fila);
    expect(comp.abierto).toBe(fila);
    comp.onVerBilletes(fila);
    expect(comp.abierto).toBeNull();
    comp.onVerBilletes(fila);
    comp.pag.onPage({ pageIndex: 1, pageSize: 10, length: 12 });
    expect(comp.abierto).toBeNull();
  });
});
