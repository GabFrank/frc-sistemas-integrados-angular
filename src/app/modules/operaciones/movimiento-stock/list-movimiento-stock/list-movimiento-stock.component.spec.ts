import { EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { MainService } from '../../../../main.service';
import { UsuariosResumenGQL } from '../../../personas/usuarios/graphql/consultasResumen';

import { ListMovimientoStockComponent } from './list-movimiento-stock.component';

// Instancia directa: el constructor pide 14 servicios y la pantalla no se renderiza en estos casos (#581).
describe('ListMovimientoStockComponent', () => {
  let component: ListMovimientoStockComponent;
  let service: jasmine.SpyObj<any>;
  let notificacion: jasmine.SpyObj<any>;
  let respuestaLista: Subject<any>;
  let impresion: jasmine.SpyObj<any>;

  const fechaSola = (d: Date) => d.toDateString();

  beforeEach(() => {
    respuestaLista = new Subject<any>();
    service = jasmine.createSpyObj('MovimientoStockService', [
      'onGetMovimientoStockPorFiltros', 'onGetStockPorProducto', 'onGetStockPorTipoMovimiento', 'onImprimirReporte',
    ]);
    service.onGetMovimientoStockPorFiltros.and.returnValue(respuestaLista);
    notificacion = jasmine.createSpyObj('NotificacionSnackbarService', ['openWarn']);
    impresion = jasmine.createSpyObj('ImpresionService', ['imprimir']);
    TestBed.configureTestingModule({
      providers: [{ provide: MainService, useValue: {} }, { provide: UsuariosResumenGQL, useValue: {} }],
    });
    // El componente también usa inject(): necesita un contexto de inyección.
    component = TestBed.inject(EnvironmentInjector).runInContext(() => new ListMovimientoStockComponent(
      service, null, { innerHeight: 800 } as any, null, null, null, null, null, notificacion,
      null, null, null, null, impresion,
    ));
    component.fechaInicioControl.setValue(new Date(2026, 0, 1));
    component.fechaFinalControl.setValue(new Date(2026, 0, 31));
    component.sucursalList = [];
  });

  it('pide la primera página con el tamaño que muestra el paginador (15)', () => {
    expect(component.pag.pageSize).toBe(15);
  });

  it('sin producto no consulta la lista y avisa', () => {
    component.onFiltrar();

    expect(service.onGetMovimientoStockPorFiltros).not.toHaveBeenCalled();
    expect(notificacion.openWarn).toHaveBeenCalled();
    expect(component.stockActualEstado).toBe('sin-producto');
    expect(component.dataSource.data).toEqual([]);
  });

  it('Limpiar vuelve los filtros y el resumen al inicio sin consultar', () => {
    component.selectedProducto = { id: 7 } as any;
    component.buscarProductoControl.setValue('7 - COCA');
    component.productoList = [{ id: 7 } as any];
    component.isPesable = true;
    component.selectedUsuario = { id: 3 } as any;
    component.buscarUsuarioControl.setValue('PEPE');
    component.sucursalControl.setValue([{ id: 1 }]);
    component.tipoMovimientoControl.setValue(['VENTA']);
    component.referenciaControl.setValue('X');
    component.horaInicioControl.setValue('08:00');
    component.horaFinalControl.setValue('10:00');
    component.dataSource.data = [{ id: 1 } as any];
    component.stockActualEstado = 'ok';
    component.stockPeriodoEstado = 'no-disponible';
    component.stockTotal = 10;
    component.stockPorRangoFecha = 5;
    component.stockPorTipoMovimiento = [{ tipoMovimiento: 'VENTA', stock: 5 }];
    component.stockActualDesglose = [{ sucursal: 'A', stock: 1 }];
    component.stockPeriodoSinRespuesta = 'A';
    component.desgloseHabilitado = true;

    component.resetFiltro();

    const haceUnaSemana = new Date();
    haceUnaSemana.setDate(haceUnaSemana.getDate() - 7);
    expect(fechaSola(component.fechaInicioControl.value)).toBe(fechaSola(haceUnaSemana));
    expect(fechaSola(component.fechaFinalControl.value)).toBe(fechaSola(new Date()));
    expect(component.fechaInicioControl.value).not.toBe(component.fechaFinalControl.value);
    expect(component.horaInicioControl.value).toBe('00:00');
    expect(component.horaFinalControl.value).toBe('23:59');
    expect(component.selectedProducto).toBeNull();
    expect(component.buscarProductoControl.value).toBeNull();
    expect(component.productoList).toEqual([]);
    expect(component.isPesable).toBeFalse();
    expect(component.selectedUsuario).toBeNull();
    expect(component.buscarUsuarioControl.value).toBeNull();
    expect(component.sucursalControl.value).toBeNull();
    expect(component.tipoMovimientoControl.value).toBeNull();
    expect(component.referenciaControl.value).toBeNull();
    expect(component.pag.pageIndex).toBe(0);
    expect(component.dataSource.data).toEqual([]);
    expect(component.pag.total).toBe(0);
    expect(component.stockActualEstado).toBe('inicial');
    expect(component.stockPeriodoEstado).toBe('inicial');
    expect(component.stockTotal).toBeNull();
    expect(component.stockPorRangoFecha).toBeNull();
    expect(component.stockPorTipoMovimiento).toEqual([]);
    expect(component.stockActualDesglose).toEqual([]);
    expect(component.stockPeriodoSinRespuesta).toBe('');
    expect(component.desgloseHabilitado).toBeFalse();
    expect(service.onGetMovimientoStockPorFiltros).not.toHaveBeenCalled();
    expect(notificacion.openWarn).not.toHaveBeenCalled();
  });

  it('una respuesta que llega después de Limpiar no repinta la tabla', () => {
    component.selectedProducto = { id: 7 } as any;
    component.onFiltrar();
    expect(service.onGetMovimientoStockPorFiltros).toHaveBeenCalled();

    component.resetFiltro();
    respuestaLista.next({ getContent: [{ id: 1 }], getTotalElements: 1 });

    expect(component.dataSource.data).toEqual([]);
    expect(component.pag.items).toEqual([]);
  });

  it('una respuesta que llega después de buscar sin producto no repinta la tabla', () => {
    component.selectedProducto = { id: 7 } as any;
    component.onFiltrar();

    component.selectedProducto = null;
    component.onFiltrar();
    respuestaLista.next({ getContent: [{ id: 1 }], getTotalElements: 1 });

    expect(component.dataSource.data).toEqual([]);
  });

  describe('Generar Pdf', () => {
    const filtrar = () => {
      component.selectedProducto = { id: 7, descripcion: 'COCA' } as any;
      component.onGetMovimientos();
    };
    const generar = () => impresion.imprimir.calls.mostRecent().args[1]();

    it('sin haber filtrado avisa y no genera', () => {
      component.onGenerarPdf();
      expect(impresion.imprimir).not.toHaveBeenCalled();
      expect(notificacion.openWarn).toHaveBeenCalledTimes(1);
    });

    it('usa los filtros de la última búsqueda y no los que se tocaron después', () => {
      filtrar();
      component.selectedProducto = { id: 8, descripcion: 'OTRO' } as any;
      component.fechaFinalControl.setValue(new Date(2026, 5, 1));
      service.onImprimirReporte.and.returnValue(of('pdf'));
      component.onGenerarPdf();
      generar();
      const [, fin, , productoId] = service.onImprimirReporte.calls.mostRecent().args;
      expect(productoId).toBe(7);
      expect(fin).toContain('2026-01-31');
      expect(impresion.imprimir.calls.mostRecent().args[0]).toContain('COCA');
      expect(impresion.imprimir.calls.mostRecent().args[2]).toBeTrue();
    });

    it('después de Limpiar no imprime el producto anterior', () => {
      filtrar();
      component.resetFiltro();
      component.onGenerarPdf();
      expect(impresion.imprimir).not.toHaveBeenCalled();
    });

    it('avisa una sola vez con el motivo del central, y sin motivo si fue la red', () => {
      filtrar();
      component.onGenerarPdf();
      const emitido = jasmine.createSpy('next');
      const fallo = jasmine.createSpy('error');

      service.onImprimirReporte.and.returnValue(throwError(() => ({ message: 'Son más de 10.000 movimientos', errors: [{}] })));
      generar().subscribe({ next: emitido, error: fallo });
      expect(notificacion.openWarn.calls.allArgs().map(a => a[0])).toEqual(['Son más de 10.000 movimientos']);

      service.onImprimirReporte.and.returnValue(throwError(() => new Error('Http failure response')));
      generar().subscribe({ next: emitido, error: fallo });
      expect(notificacion.openWarn.calls.mostRecent().args[0]).toContain('el servidor no respondió');
      expect(emitido).not.toHaveBeenCalled();
      expect(fallo).not.toHaveBeenCalled();
    });
  });
});
