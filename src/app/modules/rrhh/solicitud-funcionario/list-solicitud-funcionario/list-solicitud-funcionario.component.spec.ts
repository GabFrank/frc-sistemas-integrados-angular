import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { SolicitudFuncionarioService } from '../solicitud-funcionario.service';
import { ListSolicitudFuncionarioComponent } from './list-solicitud-funcionario.component';

describe('ListSolicitudFuncionarioComponent', () => {
  const pedido = { id: 5, tipo: 'PERMISO', estado: 'PENDIENTE', funcionario: { persona: { nombre: 'ANA' } } };

  function montar(opciones: { gestiona?: boolean; cierra?: any; falla?: boolean } = {}) {
    const onGetPage = jasmine.createSpy('onGetPage').and.returnValue(of({ getTotalElements: 1, getContent: [pedido] }));
    const onResponder = jasmine.createSpy('onResponder')
      .and.returnValue(opciones.falla ? throwError(() => new Error('ya respondido')) : of(pedido));
    const open = jasmine.createSpy('open').and.returnValue({ afterClosed: () => of(opciones.cierra) });
    const openSucess = jasmine.createSpy('openSucess');
    TestBed.configureTestingModule({
      declarations: [ListSolicitudFuncionarioComponent],
      providers: [
        { provide: SolicitudFuncionarioService, useValue: { onGetPage, onResponder } },
        { provide: MatDialog, useValue: { open } },
        { provide: NotificacionSnackbarService, useValue: { openSucess } },
        { provide: MainService, useValue: { tieneAlgunRol: () => opciones.gestiona !== false } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    TestBed.overrideComponent(ListSolicitudFuncionarioComponent, { set: { template: '' } });
    const c = TestBed.createComponent(ListSolicitudFuncionarioComponent).componentInstance;
    c.ngOnInit();
    return { c, onGetPage, onResponder, open, openSucess };
  }
  const fila: any = { solicitud: pedido, funcionario: 'ANA', tipo: 'Permiso', aparte: 'Aprobar no justifica' };

  it('abre en pendientes y «Todos» consulta sin filtro', () => {
    const { c, onGetPage } = montar();
    expect(onGetPage.calls.mostRecent().args).toEqual(['PENDIENTE', null, 0, 25]);
    c.estadoControl.setValue('TODOS');
    c.tipoControl.setValue('PERMISO');
    c.onFiltrar();
    expect(onGetPage.calls.mostRecent().args).toEqual([null, 'PERMISO', 0, 25]);
  });

  it('muestra el estado con su nombre', () => {
    const { c } = montar();
    let fila: any;
    c.pag.items$.subscribe((f) => (fila = f[0]));
    expect(fila.estado).toBe('Pendiente');
  });

  it('quien solo mira no ve las acciones', () => {
    expect(montar({ gestiona: false }).c.displayedColumns).not.toContain('acciones');
  });

  it('aprueba sin respuesta y avisa qué queda por hacer aparte', () => {
    const { c, onResponder, open, onGetPage } = montar({ cierra: '' });
    c.onAprobar(fila);
    expect(open.calls.mostRecent().args[1].data).toEqual(jasmine.objectContaining(
      { opcional: true, maximo: 500, sinMayusculas: true, detalle: 'Aprobar no justifica' }));
    expect(onResponder).toHaveBeenCalledWith(5, true, '');
    expect(onGetPage).toHaveBeenCalledTimes(2);
  });

  it('rechazar exige motivo y volver atrás no manda nada', () => {
    const { c, onResponder, open } = montar({ cierra: null });
    c.onRechazar(fila);
    expect(open.calls.mostRecent().args[1].data.opcional).toBeUndefined();
    expect(onResponder).not.toHaveBeenCalled();
  });

  it('si ya lo respondió otra persona recarga sin decir que salió bien', () => {
    const { c, onGetPage, openSucess } = montar({ cierra: 'No', falla: true });
    c.onRechazar(fila);
    expect(onGetPage).toHaveBeenCalledTimes(2);
    expect(openSucess).not.toHaveBeenCalled();
  });
});
