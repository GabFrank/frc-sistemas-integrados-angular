import { discardPeriodicTasks, fakeAsync, flush, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';

import { AddVentaCreditoData, AddVentaCreditoDialogComponent } from './add-venta-credito-dialog.component';

/**
 * El cliente lo elige el buscador (`app-buscador-field`), que emite `seleccionado`: acá se prueba lo que hace el
 * diálogo con esa elección, el cliente precargado desde el cobro y el «Descuento (F9)» del convenio.
 */
describe('AddVentaCreditoDialogComponent', () => {
  const cliente: any = { id: '798', saldo: 8416000, credito: 10000000, persona: { id: '934', nombre: 'FARMACIA FRANCO AREVALOS S.A' } };
  /** El central responde después de que la llamada volvió, como Apollo. */
  const RED_MS = 100;

  let component: AddVentaCreditoDialogComponent;
  let notificacion: jasmine.SpyObj<any>;
  let clienteService: jasmine.SpyObj<any>;
  let dialogRef: jasmine.SpyObj<any>;

  function crear(data: AddVentaCreditoData) {
    component = new AddVentaCreditoDialogComponent(
      data, dialogRef, notificacion, null, { sucursalActual: { id: 1 }, usuarioActual: { id: 2 } } as any, null, clienteService);
    component.clienteField = { select: () => { }, focus: () => { } } as any;
    component.ngOnInit();
  }

  beforeEach(() => {
    notificacion = jasmine.createSpyObj('NotificacionSnackbarService', ['openWarn']);
    clienteService = jasmine.createSpyObj('ClienteService', ['onGetByPersonaIdFromServer']);
    clienteService.onGetByPersonaIdFromServer.and.returnValue(of(cliente).pipe(delay(RED_MS)));
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
  });

  it('elegido en el buscador queda seleccionado con su saldo y sin aviso', fakeAsync(() => {
    crear({ valor: 12000 });
    component.onClienteSelect(cliente);
    flush();
    discardPeriodicTasks();

    expect(component.selectedCliente).toBe(cliente);
    expect(component.saldoEnCredito).toBe(8416000);
    expect(notificacion.openWarn).not.toHaveBeenCalled();
  }));

  it('limpiar el campo invalida la selección (#390)', () => {
    crear({ valor: 12000 });
    component.onClienteSelect(cliente);
    component.onClienteSelect(null);

    expect(component.selectedCliente).toBeNull();
    expect(component.saldoEnCredito).toBeNull();
  });

  it('con saldo menor al total avisa y no habilita la confirmación', fakeAsync(() => {
    crear({ valor: 12000 });
    component.onClienteSelect({ ...cliente, saldo: 5000 });
    flush();

    expect(notificacion.openWarn).toHaveBeenCalledWith('No posee saldo suficiente. Verifique en el aplicativo.');
    expect(component.total > component.saldoEnCredito).toBeTrue();
  }));

  describe('cliente precargado', () => {
    it('aunque traiga saldo lo vuelve a buscar en el servidor (el filial lo devuelve en 0)', fakeAsync(() => {
      crear({ valor: 12000, clientePrecargado: { ...cliente, saldo: 0 } });
      expect(clienteService.onGetByPersonaIdFromServer).toHaveBeenCalledWith(934);
      tick(RED_MS);
      expect(component.selectedCliente).toBe(cliente);
      expect(component.saldoEnCredito).toBe(8416000);
      expect(notificacion.openWarn).not.toHaveBeenCalled();
      flush();
    }));

    it('sin saldo (viene de la factura) lo busca por la persona, como el buscador', fakeAsync(() => {
      crear({ valor: 12000, clientePrecargado: { id: '798', persona: { id: '934' } } as any });
      expect(component.selectedCliente).toBeUndefined();
      tick(RED_MS);
      flush();

      expect(clienteService.onGetByPersonaIdFromServer).toHaveBeenCalledWith(934);
      expect(component.selectedCliente).toBe(cliente);
      expect(component.saldoEnCredito).toBe(8416000);
    }));

    /** Red de convenios (#746): sin el central no hay venta a crédito, así ninguna venta a convenio pasa el límite. */
    it('sin conexión con el central no habilita el crédito (el filial da saldo 0)', fakeAsync(() => {
      clienteService.onGetByPersonaIdFromServer.and.returnValue(throwError('sin conexión').pipe(delay(RED_MS)));
      crear({ valor: 12000, clientePrecargado: { ...cliente, saldo: 0 } });
      tick(RED_MS);
      flush();

      expect(component.selectedCliente == null || component.saldoEnCredito == null
        || component.total > component.saldoEnCredito).toBeTrue();
      component.onClienteSelect({ ...cliente, saldo: 0 });
      expect(notificacion.openWarn).toHaveBeenCalledWith('No posee saldo suficiente. Verifique en el aplicativo.');
      expect(component.total > component.saldoEnCredito).toBeTrue();
      flush();
    }));

    it('sin precargado arranca vacío', () => {
      crear({ valor: 12000 });
      expect(component.selectedCliente).toBeUndefined();
      expect(clienteService.onGetByPersonaIdFromServer).not.toHaveBeenCalled();
    });
  });

  describe('Descuento (F9)', () => {
    it('con permitirDescuento y cliente elegido cierra pidiendo el descuento', () => {
      crear({ valor: 12000, permitirDescuento: true });
      component.onClienteSelect(cliente);
      component.onPedirDescuento();

      expect(dialogRef.close).toHaveBeenCalledWith({ pedirDescuento: true, cliente });
    });

    it('sin cliente elegido avisa y no cierra', () => {
      crear({ valor: 12000, permitirDescuento: true });
      component.onPedirDescuento();

      expect(notificacion.openWarn).toHaveBeenCalledWith('Elegí el cliente antes de pedir su descuento.');
      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('sin permitirDescuento (FIRMA) no hace nada', () => {
      crear({ valor: 12000 });
      component.onClienteSelect(cliente);
      component.onPedirDescuento();

      expect(component.permitirDescuento).toBeFalse();
      expect(dialogRef.close).not.toHaveBeenCalled();
    });
  });
});
