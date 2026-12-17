import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EMPTY, Observable, of, throwError } from 'rxjs';

import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { SucursalService } from '../../../empresarial/sucursal/sucursal.service';
import { FuncionarioService } from '../../../personas/funcionarios/funcionario.service';
import { PersonaService } from '../../../personas/persona/persona.service';
import { UsuarioService } from '../../../personas/usuarios/usuario.service';
import { LegajoService } from '../legajo.service';
import { InformacionGeneralComponent } from './informacion-general.component';

/** Domicilio en el mapa del legajo (central #794): solo lectura, y sin romper el legajo si no se puede leer. */
describe('InformacionGeneralComponent · domicilio en el mapa', () => {
  function abrir(ubicacion: Observable<string | null>): ComponentFixture<InformacionGeneralComponent> {
    TestBed.configureTestingModule({
      declarations: [InformacionGeneralComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: PersonaService, useValue: {} },
        { provide: FuncionarioService, useValue: { onGetFuncionarioById: () => of({ id: 7, persona: { id: 3, nombre: 'ANA' } }) } },
        { provide: SucursalService, useValue: { onGetAllSucursales: () => of([]) } },
        { provide: LegajoService, useValue: { onGetDocumentos: () => EMPTY, onGetUbicacionUrl: () => ubicacion } },
        { provide: NotificacionSnackbarService, useValue: {} },
        { provide: UsuarioService, useValue: {} },
      ],
    });
    const f = TestBed.createComponent(InformacionGeneralComponent);
    f.componentInstance.funcionarioId = 7;
    f.detectChanges();
    f.detectChanges();
    return f;
  }

  it('con enlace lo muestra', () => {
    const f = abrir(of('https://maps.app.goo.gl/AbC'));
    expect(f.nativeElement.querySelector('a').getAttribute('href')).toBe('https://maps.app.goo.gl/AbC');
  });

  it('sin enlace dice «Sin cargar»', () => {
    expect(abrir(of(null)).nativeElement.textContent).toContain('Sin cargar');
  });

  it('si no se pudo consultar no dice nada y el legajo queda usable', () => {
    const f = abrir(throwError(() => new Error('Campo desconocido')));
    expect(f.nativeElement.querySelector('.ubicacion')).toBeNull();
    expect(f.componentInstance.cargaFallida).toBeFalse();
    expect(f.componentInstance.nombreControl.value).toBe('ANA');
  });
});
