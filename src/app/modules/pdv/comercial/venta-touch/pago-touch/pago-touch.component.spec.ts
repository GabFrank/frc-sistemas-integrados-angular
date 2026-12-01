import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';

import { PagoTouchComponent } from './pago-touch.component';
import { AddFacturaLegalDialogComponent } from '../../../../financiero/factura-legal/add-factura-legal-dialog/add-factura-legal-dialog.component';
import { DescuentoDialogComponent } from './descuento-dialog/descuento-dialog.component';

describe('PagoTouchComponent', () => {
  let component: PagoTouchComponent;
  let fixture: ComponentFixture<PagoTouchComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ PagoTouchComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PagoTouchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

/**
 * F12 abre la factura con el F9 habilitado; F9 en la factura vuelve al cobro con el cliente elegido y el
 * descuento se aplica con su tope. Componente sin levantar, Object.create.
 */
describe('PagoTouchComponent: descuento del cliente desde la factura', () => {
  let c: any;
  let avisos: string[];
  let abiertos: { componente: any; data: any }[];
  let cierre: any;

  const linea = (valor: number, extra: object) =>
    Object.assign({ valor, moneda: { cambio: 1 }, descuento: false, aumento: false, pago: true }, extra);

  beforeEach(() => {
    c = Object.create(PagoTouchComponent.prototype);
    avisos = [];
    abiertos = [];
    cierre = undefined;
    c.cobroDetalleList = [];
    c.data = { valor: 100000, itemList: [] };
    c.configCobro = { descuentoConTope: true, descuentoTopePorcentaje: 10 };
    c.configFactura = 'ok';
    c.configTarjeta = 'ok';
    c.finalizarConFacturaHabilitado = true;
    c.esOtraMoneda = false;
    c.isDialogOpen = false;
    c.selectedCliente = { id: 7, nombre: 'ANTERIOR' };
    c.selectedFormaPago = { id: 1, descripcion: 'EFECTIVO' };
    c.monedaEmpresa = () => ({ id: 1, cambio: 1 });
    c.formGroup = {
      get: () => ({ value: 100000 }),
      controls: { saldo: { value: 100000 }, valor: { setValue: () => {} } },
    };
    c.notificacionSnackbar = { openWarn: (texto: string) => avisos.push(texto) };
    c.setFocusToValorInput = () => {};
    c.matDialog = {
      open: (componente: any, config: any) => {
        abiertos.push({ componente, data: config?.data });
        return { afterClosed: () => ({ subscribe: (fn: (r: any) => void) => fn(cierre) }) };
      },
    };
  });

  it('con finalizarConFactura y saldo pendiente abre la factura con puedeEmitir false', () => {
    c.saldoCero = () => false;
    c.onFactura();
    expect(avisos).toEqual([]);
    expect(abiertos.length).toBe(1);
    expect(abiertos[0].componente).toBe(AddFacturaLegalDialogComponent);
    expect(abiertos[0].data.puedeEmitir).toBeFalse();
  });

  it('con saldo cero abre con puedeEmitir true, permitirDescuento true y clientePrecargado = selectedCliente', () => {
    c.saldoCero = () => true;
    c.onFinalizar = () => {};
    c.onFactura();
    const data = abiertos[0].data;
    expect(data.puedeEmitir).toBeTrue();
    expect(data.permitirDescuento).toBeTrue();
    expect(data.clientePrecargado).toBe(c.selectedCliente);
  });

  it('pedirDescuento con tarjeta en el cobro avisa y no abre DescuentoDialog', fakeAsync(() => {
    let enfocado = 0;
    c.setFocusToValorInput = () => enfocado++;
    c.saldoCero = () => false;
    c.cobroDetalleList = [linea(30000, { formaPago: { descripcion: 'TARJETA' } })];
    cierre = { pedirDescuento: true, cliente: { id: 9, descuentoTopePorcentaje: 25 } };
    c.onFactura();
    expect(abiertos.length).toBe(1);
    expect(avisos).toEqual(['Hay un pago con tarjeta: aplique el descuento antes de pasar la tarjeta.']);
    expect(c.selectedCliente.id).toBe(9);
    tick();
    expect(enfocado).toBe(1);
  }));

  it('pedirDescuento con descuento ya cargado avisa', fakeAsync(() => {
    let enfocado = 0;
    c.setFocusToValorInput = () => enfocado++;
    c.saldoCero = () => false;
    c.cobroDetalleList = [linea(5000, { descuento: true, pago: false, formaPago: { descripcion: 'EFECTIVO' } })];
    cierre = { pedirDescuento: true, cliente: { id: 9, descuentoTopePorcentaje: 25 } };
    c.onFactura();
    expect(abiertos.length).toBe(1);
    expect(avisos).toEqual(['Ya hay un descuento en este cobro; quítelo para aplicar el del cliente.']);
    tick();
    expect(enfocado).toBe(1);
  }));

  it('pedirDescuento abre DescuentoDialog con el tope del cliente', () => {
    c.saldoCero = () => false;
    const cliente = { id: 9, nombre: 'CLIENTE', descuentoTopePorcentaje: 25 };
    cierre = { pedirDescuento: true, cliente };
    c.onFactura();
    expect(abiertos.length).toBe(2);
    expect(abiertos[1].componente).toBe(DescuentoDialogComponent);
    expect(abiertos[1].data.tope).toBe(25000);
    expect(abiertos[1].data.mensajeTope).toContain('25%');
    expect(c.selectedCliente).toBe(cliente);
  });

  it('F12 manda descuentoCobro', () => {
    c.saldoCero = () => false;
    c.cobroDetalleList = [linea(20000, { descuento: true, pago: false, formaPago: { descripcion: 'EFECTIVO' } })];
    c.onFactura();
    expect(abiertos[0].data.descuentoCobro).toBe(20000);

    abiertos = [];
    c.isDialogOpen = false;
    const precargada = linea(8000, { descuento: true, pago: false, formaPago: { descripcion: 'EFECTIVO' } });
    c.lineaDescuentoPrecargada = precargada;
    c.cobroDetalleList = [precargada];
    c.onFactura();
    expect(abiertos[0].data.descuento).toBe(8000);
    expect(abiertos[0].data.descuentoCobro).toBe(0);
  });
});
