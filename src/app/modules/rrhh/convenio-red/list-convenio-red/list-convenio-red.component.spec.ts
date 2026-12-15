import { of, Subject, throwError } from 'rxjs';
import { ListConvenioRedComponent } from './list-convenio-red.component';

function crear(roles: string[], service: any = {}) {
  const svc = {
    onGetVentas: jasmine.createSpy('onGetVentas').and.returnValue(of([])),
    onDescuentoManual: jasmine.createSpy('onDescuentoManual').and.returnValue(of(3)),
    onGetReportePeriodo: jasmine.createSpy('onGetReportePeriodo').and.returnValue(of([])),
    ...service,
  };
  const dialogos = { confirm: jasmine.createSpy('confirm').and.returnValue(of(true)) };
  const notif = { openWarn: jasmine.createSpy('openWarn'), openSucess: jasmine.createSpy('openSucess') };
  const reportes = { onAdd: jasmine.createSpy('onAdd') };
  const tabs = { addTab: jasmine.createSpy('addTab') };
  const c = new ListConvenioRedComponent(svc as any, {} as any, dialogos as any, notif as any,
    { usuarioActual: { roles } } as any, reportes as any, tabs as any);
  c.ngOnInit();
  return { c, svc, dialogos, notif, reportes, tabs };
}

describe('ListConvenioRedComponent', () => {
  it('sin rol de RRHH no ofrece el reporte ni el descuento manual', () => {
    const { c } = crear(['VENTAS']);
    expect(c.puedeReporte).toBeFalse();
    expect(c.puedeDescuentoManual).toBeFalse();
  });

  it('RRHH VER ve el reporte pero no registra descuentos; RRHH GESTIONAR y ADMIN sí', () => {
    expect(crear(['RRHH VER']).c.puedeReporte).toBeTrue();
    expect(crear(['RRHH VER']).c.puedeDescuentoManual).toBeFalse();
    expect(crear(['RRHH GESTIONAR']).c.puedeDescuentoManual).toBeTrue();
    expect(crear(['ADMIN']).c.puedeDescuentoManual).toBeTrue();
  });

  it('pagina de a 100 y ofrece cargar más', () => {
    const pagina = Array.from({ length: 100 }, (_, i) => ({ uuid: 'u' + i, empresa_par_id: 2, empresa: 'Farmacia' }));
    const { c, svc } = crear(['RRHH VER'], { onGetVentas: jasmine.createSpy().and.returnValue(of(pagina)) });
    expect(svc.onGetVentas).toHaveBeenCalledWith(jasmine.objectContaining({ rol: 'EMPLEADORA', limite: 100, offset: 0 }), true);
    expect(c.hayMas).toBeTrue();
    expect(c.empresas).toEqual([{ id: 2, nombre: 'Farmacia' }]);
    c.cargarMas();
    expect(svc.onGetVentas).toHaveBeenCalledWith(jasmine.objectContaining({ offset: 100 }), true);
    expect(c.ventas.data.length).toBe(200);
  });

  it('si la red no responde muestra el aviso sin romper', () => {
    const { c } = crear(['RRHH VER'], { onGetVentas: jasmine.createSpy().and.returnValue(throwError(() => new Error('red apagada'))) });
    expect(c.error).toContain('No se pudo leer la red de convenios');
    expect(c.ventas.data).toEqual([]);
  });

  it('el descuento manual se manda una sola vez aunque se toque dos veces', () => {
    const respuesta = new Subject<number>();
    const { c, svc } = crear(['RRHH GESTIONAR'], { onDescuentoManual: jasmine.createSpy().and.returnValue(respuesta) });
    c.reporteEmpresaParId = 2;
    c.reportePeriodo = '2026-12';
    c.registrarDescuentoManual();
    c.registrarDescuentoManual();
    expect(svc.onDescuentoManual).toHaveBeenCalledTimes(1);
    expect(c.registrandoDescuento).toBeTrue();
    respuesta.next(3);
    respuesta.complete();
    expect(c.registrandoDescuento).toBeFalse();
  });

  it('no busca el reporte sin empresa o con período mal escrito', () => {
    const { c, svc, notif } = crear(['RRHH VER']);
    c.reporteEmpresaParId = 2;
    c.reportePeriodo = '12/2026';
    c.verReporte();
    expect(svc.onGetReportePeriodo).not.toHaveBeenCalled();
    expect(notif.openWarn).toHaveBeenCalled();
  });
  it('el PDF se abre en el visor de reportes, no se descarga directo', () => {
    const { c, reportes, tabs } = crear(['RRHH VER']);
    c.reportePeriodo = '2026-12';
    c.reporte.data = [{ documento: '123', nombre: 'ZARA', descontado: 100, reintegro: 0, neto: 100 } as any];
    c.verPdf();
    expect(reportes.onAdd).toHaveBeenCalledWith(jasmine.stringMatching(/2026-12$/), jasmine.any(String));
    expect(atob(reportes.onAdd.calls.mostRecent().args[1]).startsWith('%PDF')).toBeTrue();
    expect(tabs.addTab).toHaveBeenCalled();
  });
});
