import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';

import { SearchBarDialogComponent } from './search-bar-dialog.component';
import { SearchBarService, SearchData, SearchDataResult } from './search-bar.service';
import { MainService } from '../../../main.service';
import { NotificacionSnackbarService } from '../../../notificacion-snackbar.service';
import { ROLES } from '../../../modules/personas/roles/roles.enum';

describe('SearchBarDialogComponent', () => {
  let component: SearchBarDialogComponent;
  let fixture: ComponentFixture<SearchBarDialogComponent>;
  let searchBarService: jasmine.SpyObj<SearchBarService>;
  let dialogRef: jasmine.SpyObj<MatDialogRef<SearchBarDialogComponent>>;
  let productos$: Subject<SearchDataResult>;

  const menu: SearchData[] = [
    { title: 'CAJAS', action: 'cajas' } as SearchData,
    { title: 'CAJA MAYOR', action: 'caja-mayor' } as SearchData,
  ];
  const producto = (title: string) => ({ title, data: { id: 1 } } as SearchData);

  const tecla = (key: string, extra: Partial<KeyboardEventInit> = {}) => {
    const event = new KeyboardEvent('keydown', { key, cancelable: true, ...extra });
    component.onKeydown(event);
    return event;
  };

  // Tipea y deja llegar la respuesta de productos (debounce de 400 ms)
  const buscar = (texto: string, productos: SearchData[]) => {
    component.buscarControl.setValue(texto);
    tick(400);
    productos$.next({ componentes: [], productos });
  };

  beforeEach(async () => {
    productos$ = new Subject();
    searchBarService = jasmine.createSpyObj('SearchBarService', ['onSearch', 'filtrarComponentes', 'openTab']);
    searchBarService.onSearch.and.returnValue(productos$);
    searchBarService.filtrarComponentes.and.returnValue(menu);
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);

    await TestBed.configureTestingModule({
      declarations: [SearchBarDialogComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: SearchBarService, useValue: searchBarService },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MainService, useValue: { usuarioActual: { roles: [ROLES.ADMIN] } } },
        { provide: NotificacionSnackbarService, useValue: jasmine.createSpyObj('Notif', ['openWarn']) },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SearchBarDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('las flechas recorren menu y productos con topes', fakeAsync(() => {
    buscar('caja', [producto('CAJA DE FOSFOROS')]);
    expect(tecla('ArrowUp').defaultPrevented).toBeTrue();
    expect(component.activo).toBe(0);
    tecla('ArrowDown');
    tecla('ArrowDown');
    expect(component.activo).toBe(2);
    tecla('ArrowDown');
    expect(component.activo).toBe(2);
    tecla('ArrowUp');
    expect(component.activo).toBe(1);
    tick();
  }));

  it('Enter abre la fila resaltada, de menu o de productos', fakeAsync(() => {
    const fosforos = producto('CAJA DE FOSFOROS');
    buscar('caja', [fosforos]);
    tecla('ArrowDown');
    tecla('ArrowDown');
    tecla('Enter');
    expect(searchBarService.openTab).toHaveBeenCalledWith(menu[1]);
    tecla('ArrowDown');
    tecla('Enter');
    expect(searchBarService.openTab).toHaveBeenCalledWith(fosforos);
    expect(dialogRef.close).toHaveBeenCalledTimes(2);
    tick();
  }));

  it('Enter sin resaltado, sostenido o en composicion no hace nada', fakeAsync(() => {
    buscar('caja', []);
    tecla('Enter');
    tecla('ArrowDown');
    tecla('Enter', { repeat: true });
    tecla('Enter', { isComposing: true });
    expect(searchBarService.openTab).not.toHaveBeenCalled();
    tick();
  }));

  it('tipear borra el resaltado', fakeAsync(() => {
    buscar('caja', []);
    tecla('ArrowDown');
    component.buscarControl.setValue('cajas');
    expect(component.activo).toBe(-1);
    tick(400);
  }));

  it('al llegar productos nuevos se borra el resaltado sobre un producto viejo, no sobre el menu', fakeAsync(() => {
    buscar('caja', [producto('VIEJO 1'), producto('VIEJO 2')]);
    component.buscarControl.setValue('cajas');
    tecla('ArrowDown');
    tecla('ArrowDown');
    tecla('ArrowDown');
    expect(component.activo).toBe(2);
    tick(400);
    productos$.next({ componentes: [], productos: [producto('NUEVO')] });
    expect(component.activo).toBe(-1);

    component.buscarControl.setValue('caja m');
    tecla('ArrowDown');
    tick(400);
    productos$.next({ componentes: [], productos: [] });
    expect(component.activo).toBe(0);
  }));
});
