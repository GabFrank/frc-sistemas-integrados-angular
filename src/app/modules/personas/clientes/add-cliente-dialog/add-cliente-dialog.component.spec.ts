import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { AddClienteDialogComponent } from './add-cliente-dialog.component';
import { ClienteService } from '../cliente.service';
import { PersonaService } from '../../persona/persona.service';
import { PersonaSearchGQL } from '../../persona/graphql/personaSearch';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { BuscadorService } from '../../../../shared/services/buscador.service';
import { MainService } from '../../../../main.service';
import { ROLES } from '../../roles/roles.enum';

describe('AddClienteDialogComponent', () => {
  let component: AddClienteDialogComponent;
  let fixture: ComponentFixture<AddClienteDialogComponent>;
  let clienteService: jasmine.SpyObj<ClienteService>;
  let dialogRef: jasmine.SpyObj<MatDialogRef<AddClienteDialogComponent>>;
  let roles: string[];
  let personaElegida: any;

  const clienteCargado = (tope?: number): any => ({
    id: 7,
    tipo: 'NORMAL',
    credito: 0,
    tributa: false,
    descuentoTopePorcentaje: tope,
    persona: { id: 1, nombre: 'Ana', documento: '123', telefono: '1' },
  });

  function crear(cliente: any) {
    TestBed.configureTestingModule({
      declarations: [AddClienteDialogComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ClienteService, useValue: clienteService },
        { provide: PersonaService, useValue: {
          onSavePersona: () => of({ id: 1, nombre: 'Ana', documento: '123', telefono: '1' }),
          onGetPaisDePersona: () => of(null),
        } },
        { provide: MAT_DIALOG_DATA, useValue: { cliente } },
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(personaElegida) }) } },
        { provide: PersonaSearchGQL, useValue: {} },
        { provide: NotificacionSnackbarService, useValue: jasmine.createSpyObj('NotificacionSnackbarService', ['openWarn', 'openGuardadoConExito']) },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: BuscadorService, useValue: {} },
        { provide: MainService, useValue: { usuarioActual: { roles } } },
      ],
    });
    // Se prueba la clase, no la plantilla
    TestBed.overrideComponent(AddClienteDialogComponent, { set: { template: '' } });
    fixture = TestBed.createComponent(AddClienteDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    roles = [ROLES.TESORERIA_GESTIONAR];
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    clienteService = jasmine.createSpyObj('ClienteService', ['onSaveCliente', 'onSaveClienteDescuentoTope']);
    clienteService.onSaveCliente.and.returnValue(of(clienteCargado()));
    clienteService.onSaveClienteDescuentoTope.and.returnValue(of(clienteCargado(25)));
  });

  it('sin TESORERIA_GESTIONAR ni ADMIN el campo del tope esta deshabilitado', () => {
    roles = [];
    crear(clienteCargado(10));
    expect(component.descuentoTopeControl.disabled).toBeTrue();
  });

  it('con TESORERIA_GESTIONAR el campo esta habilitado y muestra el tope del cliente', () => {
    crear(clienteCargado(10));
    expect(component.descuentoTopeControl.enabled).toBeTrue();
    expect(component.descuentoTopeControl.value).toBe(10);
  });

  it('con ADMIN el campo esta habilitado', () => {
    roles = [ROLES.ADMIN];
    crear(clienteCargado());
    expect(component.descuentoTopeControl.enabled).toBeTrue();
  });

  it('con el valor cambiado, tras guardar el cliente llama onSaveClienteDescuentoTope(id, 25)', () => {
    crear(clienteCargado(10));
    component.descuentoTopeControl.setValue(25);
    component.onSave();
    expect(clienteService.onSaveClienteDescuentoTope).toHaveBeenCalledWith(7, 25, true, { avisarExito: false });
    expect(dialogRef.close).toHaveBeenCalled();
  });

  it('sin cambio en el tope no llama onSaveClienteDescuentoTope', () => {
    crear(clienteCargado(10));
    component.onSave();
    expect(clienteService.onSaveClienteDescuentoTope).not.toHaveBeenCalled();
    expect(dialogRef.close).toHaveBeenCalled();
  });

  it('vacio manda null para quitar el tope propio', () => {
    crear(clienteCargado(10));
    component.descuentoTopeControl.setValue(null);
    component.onSave();
    expect(clienteService.onSaveClienteDescuentoTope).toHaveBeenCalledWith(7, null, true, { avisarExito: false });
  });

  it('en un alta, elegir otra persona sin cliente limpia el tope de la anterior', () => {
    crear(null);
    component.descuentoTopeControl.setValue(10);
    (component as any).descuentoTopeCargado = 10;
    personaElegida = { id: 2, nombre: 'Beto', documento: '456', telefono: '2', isCliente: false };
    component.onBuscarPersona();
    expect(component.descuentoTopeControl.value).toBeNull();
    // sin tocar el campo no se manda nada: la pantalla y la base coinciden
    component.onSave();
    expect(clienteService.onSaveClienteDescuentoTope).not.toHaveBeenCalled();
  });

  it('rechaza valores fuera de (0, 100]', () => {
    crear(clienteCargado());
    component.descuentoTopeControl.setValue(0);
    expect(component.descuentoTopeControl.invalid).toBeTrue();
    component.descuentoTopeControl.setValue(100.5);
    expect(component.descuentoTopeControl.invalid).toBeTrue();
    component.descuentoTopeControl.setValue(100);
    expect(component.descuentoTopeControl.valid).toBeTrue();
  });
});
