import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';

import { PagoTouchComponent } from './pago-touch.component';
import { AddFacturaLegalDialogComponent } from '../../../../financiero/factura-legal/add-factura-legal-dialog/add-factura-legal-dialog.component';
import { DescuentoDialogComponent } from './descuento-dialog/descuento-dialog.component';
import { AddVentaCreditoDialogComponent } from '../../../../financiero/venta-credito/add-venta-credito-dialog/add-venta-credito-dialog.component';
import { of, Subject } from 'rxjs';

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
    // Sin descuento del cobro la clave no viaja: un filial sin el campo rechazaría la factura.
    expect('descuentoCobro' in abiertos[0].data).toBeFalse();
  });

  it('el F9 del cliente marca la línea que registra como la del cliente', () => {
    c.saldoCero = () => false;
    const cliente = { id: 9, nombre: 'CLIENTE', descuentoTopePorcentaje: 25 };
    let marcado: boolean;
    c.addCobroDetalle = () => (marcado = c.registrandoDescuentoCliente);
    cierre = 20000;
    c.onDescuento(cliente);
    expect(marcado).toBeTrue();
    expect(c.registrandoDescuentoCliente).toBeFalse();

    marcado = undefined;
    c.isDialogOpen = false;
    c.onDescuento();
    expect(marcado).toBeFalse();
  });
});

/** El tope del cliente solo vale con su factura: sin ella el cobro sigue con el tope global. */
describe('PagoTouchComponent: descuento del cliente sin factura', () => {
  let c: any;
  let avisos: string[];
  let cerrado: boolean;
  let lineaCliente: any;

  const linea = (valor: number, extra: object) =>
    Object.assign({ valor, moneda: { cambio: 1 }, descuento: false, aumento: false, pago: true }, extra);

  beforeEach(() => {
    c = Object.create(PagoTouchComponent.prototype);
    avisos = [];
    cerrado = false;
    c.data = { valor: 100000, itemList: [] };
    c.configCobro = { descuentoConTope: true, descuentoTopePorcentaje: 10 };
    c.esOtraMoneda = false;
    c.facturado = false;
    c.cobroDeliveryEnVuelo = false;
    c.ventaTarjetaHabilitada = false;
    c.hayTarjetaNueva = () => false;
    c.notificacionSnackbar = { openWarn: (texto: string) => avisos.push(texto) };
    c.setFocusToValorInput = () => {};
    c.cerrarConRespuesta = () => (cerrado = true);
    lineaCliente = linea(25000, { descuento: true, pago: false, formaPago: { descripcion: 'EFECTIVO' } });
    c.lineaDescuentoCliente = lineaCliente;
    c.cobroDetalleList = [lineaCliente, linea(75000, { formaPago: { descripcion: 'EFECTIVO' } })];
  });

  it('no cierra como ticket si el descuento del cliente pasa el tope global', fakeAsync(() => {
    let enfocado = 0;
    c.setFocusToValorInput = () => enfocado++;
    c.onFinalizar(null, null, false);
    expect(cerrado).toBeFalse();
    expect(avisos).toEqual(['Emita la factura (F12) o quite el descuento del cliente.']);
    tick();
    expect(enfocado).toBe(1);
  }));

  it('cierra si el descuento del cliente entra en el tope global', () => {
    lineaCliente.valor = 10000;
    c.onFinalizar(null, null, false);
    expect(cerrado).toBeTrue();
    expect(avisos).toEqual([]);
  });

  it('cierra si se facturó (el filial ya validó el tope del cliente)', () => {
    c.facturado = true;
    c.onFinalizar();
    expect(cerrado).toBeTrue();
    expect(avisos).toEqual([]);
  });

  it('el F12 que emite y finaliza no se bloquea', () => {
    c.isDialogOpen = false;
    c.configFactura = 'ok';
    c.configTarjeta = 'ok';
    c.finalizarConFacturaHabilitado = true;
    c.saldoCero = () => true;
    c.monedaEmpresa = () => ({ id: 1, cambio: 1 });
    c.formGroup = { get: () => ({ value: 100000 }), controls: { saldo: { value: 0 } } };
    c.matDialog = {
      open: () => ({ afterClosed: () => ({ subscribe: (fn: (r: any) => void) => fn({ facturado: true, cliente: { id: 9 } }) }) }),
    };
    c.onFactura();
    expect(cerrado).toBeTrue();
    expect(avisos).toEqual([]);
  });

  it('quitar la línea del cliente la olvida y el cobro cierra con el tope global', () => {
    c.data.delivery = undefined;
    c.valorParcialPagado = 100000;
    c.factorDeLinea = () => 1;
    c.factorDe = () => 1;
    c.formGroup = { controls: { saldo: { setValue: () => {} }, valor: { setValue: () => {} } } };
    c.onDeleteItem(lineaCliente, 0);
    expect(c.lineaDescuentoCliente).toBeNull();
    c.onFinalizar();
    expect(cerrado).toBeTrue();
  });
});

/** Delivery: el envío no entra en la base del tope del cliente y las líneas guardadas no son descuento del cobro. */
describe('PagoTouchComponent: descuento del cliente en un delivery', () => {
  let c: any;
  let abiertos: { componente: any; data: any }[];
  let cierre: any;

  const linea = (valor: number, extra: object) =>
    Object.assign({ valor, moneda: { cambio: 1 }, descuento: false, aumento: false, pago: true }, extra);

  beforeEach(() => {
    c = Object.create(PagoTouchComponent.prototype);
    abiertos = [];
    cierre = undefined;
    c.cobroDetalleList = [];
    // 100.000 de ítems + 10.000 de envío (el constructor lo suma a `data.valor`).
    c.data = { valor: 110000, itemList: [], delivery: { venta: { id: 3 } } };
    c.envioDelivery = 10000;
    c.configCobro = { descuentoConTope: true, descuentoTopePorcentaje: 10 };
    c.configFactura = 'ok';
    c.configTarjeta = 'ok';
    c.finalizarConFacturaHabilitado = false;
    c.esOtraMoneda = false;
    c.isDialogOpen = false;
    c.selectedFormaPago = { id: 1, descripcion: 'EFECTIVO' };
    c.monedaEmpresa = () => ({ id: 1, cambio: 1 });
    c.saldoCero = () => false;
    c.formGroup = {
      get: () => ({ value: 110000 }),
      controls: { saldo: { value: 110000 }, valor: { setValue: () => {} } },
    };
    c.notificacionSnackbar = { openWarn: () => {} };
    c.setFocusToValorInput = () => {};
    c.matDialog = {
      open: (componente: any, config: any) => {
        abiertos.push({ componente, data: config?.data });
        return { afterClosed: () => ({ subscribe: (fn: (r: any) => void) => fn(cierre) }) };
      },
    };
  });

  it('descuentoCobro no cuenta la línea de descuento guardada que se reabre', () => {
    const guardada = linea(5000, { id: 40, descuento: true, pago: false, formaPago: { descripcion: 'EFECTIVO' } });
    c.cobroDetalleList = [guardada];
    c.onFactura();
    expect(abiertos[0].data.descuento).toBe(5000);
    expect('descuentoCobro' in abiertos[0].data).toBeFalse();
  });

  it('descuentoCobro cuenta solo la línea del descuento del cliente', () => {
    const guardada = linea(5000, { id: 40, descuento: true, pago: false, formaPago: { descripcion: 'EFECTIVO' } });
    const delCliente = linea(20000, { id: 41, descuento: true, pago: false, formaPago: { descripcion: 'EFECTIVO' } });
    c.lineaDescuentoCliente = delCliente;
    c.cobroDetalleList = [guardada, delCliente];
    c.onFactura();
    expect(abiertos[0].data.descuento).toBe(25000);
    expect(abiertos[0].data.descuentoCobro).toBe(20000);
  });

  it('el F9 del cliente toma como base los ítems, sin el envío', () => {
    c.onDescuento({ id: 9, nombre: 'CLIENTE', descuentoTopePorcentaje: 25 });
    expect(abiertos[0].componente).toBe(DescuentoDialogComponent);
    expect(abiertos[0].data.valorTotal).toBe(100000);
    expect(abiertos[0].data.tope).toBe(25000);
  });

  it('el F9 sin cliente sigue con el envío en la base', () => {
    c.onDescuento();
    expect(abiertos[0].data.valorTotal).toBe(110000);
    expect(abiertos[0].data.tope).toBe(11000);
  });
});

/**
 * El descuento del cliente pedido desde la factura, una vez registrado, vuelve a la factura para emitir. Con la
 * factura ligada y saldo pendiente se abre sola al cierre. Componente sin levantar, Object.create.
 */
describe('PagoTouchComponent: la factura se reabre tras el descuento del cliente', () => {
  let c: any;
  let avisos: string[];
  let abiertos: { componente: any; data: any }[];
  /** Lo que devuelve cada diálogo, en orden; sin más respuestas, el diálogo queda abierto (no llama). */
  let respuestas: any[];
  let cerrado: boolean;

  const linea = (valor: number, extra: object) =>
    Object.assign({ valor, moneda: { cambio: 1 }, descuento: false, aumento: false, pago: true }, extra);
  const clienteConTope = { id: 9, nombre: 'CLIENTE', descuentoTopePorcentaje: 25 };

  beforeEach(() => {
    c = Object.create(PagoTouchComponent.prototype);
    avisos = [];
    abiertos = [];
    respuestas = [];
    cerrado = false;
    c.cobroDetalleList = [];
    c.data = { valor: 100000, itemList: [] };
    c.configCobro = { descuentoConTope: true, descuentoTopePorcentaje: 10 };
    c.configFactura = 'ok';
    c.configTarjeta = 'ok';
    c.finalizarConFacturaHabilitado = true;
    c.esOtraMoneda = false;
    c.facturado = false;
    c.isDialogOpen = false;
    c.cobroDeliveryEnVuelo = false;
    c.ventaTarjetaHabilitada = false;
    c.selectedCliente = null;
    c.selectedFormaPago = { id: 1, descripcion: 'EFECTIVO' };
    c.monedaEmpresa = () => ({ id: 1, cambio: 1 });
    c.hayTarjetaNueva = () => false;
    c.saldoCero = () => false;
    c.formGroup = {
      get: () => ({ value: 100000 }),
      controls: { saldo: { value: 100000 }, valor: { setValue: () => {} } },
    };
    c.notificacionSnackbar = { openWarn: (texto: string) => avisos.push(texto) };
    c.setFocusToValorInput = () => {};
    c.cerrarConRespuesta = () => (cerrado = true);
    c.matDialog = {
      open: (componente: any, config: any) => {
        abiertos.push({ componente, data: config?.data });
        const hay = respuestas.length > 0;
        const res = respuestas.shift();
        return { afterClosed: () => ({ subscribe: (fn: (r: any) => void) => { if (hay) fn(res); } }) };
      },
    };
    // Lo que hace addCobroDetalle con un descuento: registra la línea (y la del cliente si es su F9).
    c.addCobroDetalle = (valor: number) => {
      const item = linea(valor, { descuento: true, pago: false, formaPago: { descripcion: 'EFECTIVO' } });
      c.cobroDetalleList.push(item);
      if (c.registrandoDescuentoCliente) c.registrarLineaDescuentoCliente(item, c.descuentoClienteEnCurso);
    };
  });

  const facturas = () => abiertos.filter((a) => a.componente === AddFacturaLegalDialogComponent).length;

  it('factura no ligada: registrado el descuento, la factura se reabre sola con el cliente', fakeAsync(() => {
    c.finalizarConFacturaHabilitado = false;
    respuestas = [{ pedirDescuento: true, cliente: clienteConTope }, 20000];
    c.onFactura();
    expect(abiertos[1].componente).toBe(DescuentoDialogComponent);
    expect(facturas()).toBe(1);
    tick();
    expect(facturas()).toBe(2);
    expect(abiertos[2].data.clientePrecargado).toBe(clienteConTope);
    expect(abiertos[2].data.descuentoCobro).toBe(20000);
  }));

  it('factura ligada con saldo cero: se reabre para emitir', fakeAsync(() => {
    c.saldoCero = () => true;
    respuestas = [{ pedirDescuento: true, cliente: clienteConTope }, 20000];
    c.onFactura();
    tick();
    expect(facturas()).toBe(2);
    expect(abiertos[2].data.puedeEmitir).toBeTrue();
  }));

  it('cancelar el DescuentoDialog no reabre nada', fakeAsync(() => {
    c.finalizarConFacturaHabilitado = false;
    respuestas = [{ pedirDescuento: true, cliente: clienteConTope }, null];
    c.onFactura();
    tick();
    expect(facturas()).toBe(1);
    expect(c.lineaDescuentoCliente).toBeFalsy();
  }));

  it('factura ligada con saldo pendiente: avisa y la abre sola al cierre, una vez', fakeAsync(() => {
    respuestas = [{ pedirDescuento: true, cliente: clienteConTope }, 20000];
    c.onFactura();
    tick();
    expect(facturas()).toBe(1);
    expect(avisos).toEqual(['Complete el pago: al cerrar (Enter) se abre la factura.']);

    // Pago completo: el cierre abre la factura en lugar del aviso.
    c.cobroDetalleList.push(linea(80000, { formaPago: { descripcion: 'EFECTIVO' } }));
    c.saldoCero = () => true;
    c.onFinalizar(null, null, false);
    expect(facturas()).toBe(2);
    expect(abiertos[2].data.puedeEmitir).toBeTrue();
    expect(cerrado).toBeFalse();

    // La cerró sin emitir: vuelve el aviso de siempre.
    c.isDialogOpen = false;
    avisos = [];
    c.onFinalizar(null, null, false);
    expect(facturas()).toBe(2);
    expect(avisos).toEqual(['Emita la factura (F12) o quite el descuento del cliente.']);
    expect(cerrado).toBeFalse();
    tick();
  }));

  it('con el descuento dentro del tope global igual abre la factura prometida al cierre', fakeAsync(() => {
    respuestas = [{ pedirDescuento: true, cliente: clienteConTope }, 8000];
    c.onFactura();
    tick();
    expect(avisos).toEqual(['Complete el pago: al cerrar (Enter) se abre la factura.']);

    c.cobroDetalleList.push(linea(92000, { formaPago: { descripcion: 'EFECTIVO' } }));
    c.saldoCero = () => true;
    c.onFinalizar(null, null, false);
    expect(facturas()).toBe(2);
    expect(cerrado).toBeFalse();

    // La cerró sin emitir: con el descuento dentro del tope global cierra como ticket, como siempre.
    c.isDialogOpen = false;
    c.onFinalizar(null, null, false);
    expect(facturas()).toBe(2);
    expect(cerrado).toBeTrue();
    tick();
  }));

  it('ya facturado no vuelve a abrir la factura', fakeAsync(() => {
    respuestas = [{ pedirDescuento: true, cliente: clienteConTope }, 8000];
    c.onFactura();
    tick();
    c.facturado = true;
    c.saldoCero = () => true;
    c.onFinalizar(null, null, false);
    expect(facturas()).toBe(1);
    expect(cerrado).toBeTrue();
    tick();
  }));

  it('un cierre a crédito que no es convenio no abre la factura', fakeAsync(() => {
    respuestas = [{ pedirDescuento: true, cliente: clienteConTope }, 20000];
    c.onFactura();
    tick();
    c.cobroDetalleList.push(linea(80000, { formaPago: { descripcion: 'FIRMA' } }));
    avisos = [];
    c.onFinalizar({ cliente: { id: 9 } }, []);
    expect(facturas()).toBe(1);
    expect(avisos).toEqual(['Emita la factura (F12) o quite el descuento del cliente.']);
    tick();
  }));

  it('quitar la línea del cliente olvida la factura pendiente', fakeAsync(() => {
    respuestas = [{ pedirDescuento: true, cliente: clienteConTope }, 20000];
    c.onFactura();
    tick();
    c.valorParcialPagado = 20000;
    c.factorDeLinea = () => 1;
    c.factorDe = () => 1;
    c.formGroup.controls.saldo.setValue = () => {};
    c.onDeleteItem(c.lineaDescuentoCliente, 0);
    expect(c.lineaDescuentoCliente).toBeNull();
    expect(c.facturaAlCompletarPago).toBeFalse();
    tick();
  }));
});

/**
 * Convenio con el descuento del cliente: solo clientes con tope propio; el convenio se reabre con el saldo que queda
 * y cierra sin factura. Componente sin levantar, Object.create.
 */
describe('PagoTouchComponent: descuento del cliente en convenio', () => {
  let c: any;
  let avisos: string[];
  let abiertos: { componente: any; data: any }[];
  let respuestas: any[];
  let finalizado: any[];
  let cerrado: boolean;
  let consultado: any;

  const linea = (valor: number, extra: object) =>
    Object.assign({ valor, moneda: { cambio: 1 }, descuento: false, aumento: false, pago: true }, extra);
  const efectivo = { id: 1, descripcion: 'EFECTIVO' };
  const convenio = { id: 3, descripcion: 'CONVENIO' };
  const clienteDelCredito = { id: 9, saldo: 500000, persona: { id: 90 } };

  beforeEach(() => {
    c = Object.create(PagoTouchComponent.prototype);
    avisos = [];
    abiertos = [];
    respuestas = [];
    finalizado = null;
    cerrado = false;
    consultado = { id: 9, descuentoTopePorcentaje: 25 };
    c.cobroDetalleList = [];
    c.data = { valor: 100000, itemList: [] };
    c.configCobro = { descuentoConTope: true, descuentoTopePorcentaje: 10 };
    c.esOtraMoneda = false;
    c.facturado = false;
    c.isDialogOpen = false;
    c.cobroDeliveryEnVuelo = false;
    c.ventaTarjetaHabilitada = false;
    c.hayTarjetaNueva = () => false;
    c.selectedCliente = null;
    c.formaPagoList = [efectivo, convenio];
    c.selectedFormaPago = efectivo;
    c.setFormaPago = (d: string) => (c.selectedFormaPago = c.formaPagoList.find((f: any) => f.descripcion == d));
    c.monedas = [{ id: 1, denominacion: 'GUARANI', cambio: 1 }];
    c.saldoCero = () => false;
    c.formGroup = {
      get: () => ({ value: 100000 }),
      controls: { saldo: { value: 100000 }, valor: { setValue: () => {} } },
    };
    c.notificacionSnackbar = { openWarn: (texto: string) => avisos.push(texto) };
    c.setFocusToValorInput = () => {};
    c.cerrarConRespuesta = () => (cerrado = true);
    c.clienteService = { onGetById: () => of(consultado) };
    c.matDialog = {
      open: (componente: any, config: any) => {
        abiertos.push({ componente, data: config?.data });
        const hay = respuestas.length > 0;
        const res = respuestas.shift();
        return { afterClosed: () => ({ subscribe: (fn: (r: any) => void) => { if (hay) fn(res); } }) };
      },
    };
    c.addCobroDetalle = (valor: number) => {
      const item = linea(valor, { descuento: true, pago: false, formaPago: efectivo });
      c.cobroDetalleList.push(item);
      // El saldo baja con el descuento.
      c.formGroup.controls.saldo.value -= valor;
      if (c.registrandoDescuentoCliente) c.registrarLineaDescuentoCliente(item, c.descuentoClienteEnCurso);
    };
  });

  const convenios = () => abiertos.filter((a) => a.componente === AddVentaCreditoDialogComponent);

  it('solo el convenio ofrece el descuento, con el cliente del cobro precargado', () => {
    c.selectedCliente = clienteDelCredito;
    c.onConvenioClick();
    expect(convenios().length).toBe(1);
    expect(convenios()[0].data.permitirDescuento).toBeTrue();
    expect(convenios()[0].data.clientePrecargado).toBe(clienteDelCredito);

    c.isDialogOpen = false;
    c.onFirmaClick();
    expect(convenios()[1].data.permitirDescuento).toBeUndefined();
  });

  it('pedido en el convenio: descuento con el tope fresco del cliente y el convenio se reabre con el nuevo saldo', fakeAsync(() => {
    respuestas = [{ pedirDescuento: true, cliente: clienteDelCredito }, 25000];
    c.onConvenioClick();
    expect(abiertos[1].componente).toBe(DescuentoDialogComponent);
    expect(abiertos[1].data.tope).toBe(25000);
    expect(c.selectedCliente.descuentoTopePorcentaje).toBe(25);
    expect(c.selectedCliente.saldo).toBe(500000);
    tick();
    expect(convenios().length).toBe(2);
    expect(convenios()[1].data.valor).toBe(75000);
    expect(convenios()[1].data.clientePrecargado.id).toBe(9);
    expect(avisos).toEqual([]);
  }));

  it('cliente sin tope propio: avisa y reabre el convenio con él, sin descuento', () => {
    consultado = { id: 9, descuentoTopePorcentaje: null };
    respuestas = [{ pedirDescuento: true, cliente: clienteDelCredito }];
    c.onConvenioClick();
    expect(avisos).toEqual(['Este cliente no tiene descuento habilitado.']);
    expect(convenios().length).toBe(2);
    expect(convenios()[1].data.clientePrecargado.id).toBe(9);
    expect(abiertos.some((a) => a.componente === DescuentoDialogComponent)).toBeFalse();
  });

  it('con un descuento ya cargado avisa el de siempre', () => {
    const otro = linea(5000, { descuento: true, pago: false, formaPago: efectivo });
    c.lineaDescuentoCliente = otro;
    c.cobroDetalleList = [otro];
    respuestas = [{ pedirDescuento: true, cliente: clienteDelCredito }];
    c.onConvenioClick();
    expect(avisos).toEqual(['Ya hay un descuento en este cobro; quítelo para aplicar el del cliente.']);
    // Se reabre el convenio (una vez) con el cliente, sin tener que volver a apretar F6.
    expect(convenios().length).toBe(2);
    expect(convenios()[1].data.clientePrecargado).toBe(clienteDelCredito);
  });

  it('cancelar el DescuentoDialog reabre el convenio con el cliente, una vez', () => {
    respuestas = [{ pedirDescuento: true, cliente: clienteDelCredito }, null];
    c.onConvenioClick();
    expect(abiertos[1].componente).toBe(DescuentoDialogComponent);
    expect(convenios().length).toBe(2);
    expect(convenios()[1].data.clientePrecargado.id).toBe(9);
    expect(convenios()[1].data.valor).toBe(100000);
    expect(c.lineaDescuentoCliente).toBeFalsy();
  });

  it('mientras se consulta el tope los atajos del cobro quedan apagados', () => {
    const consulta = new Subject<any>();
    c.clienteService = { onGetById: () => consulta };
    respuestas = [{ pedirDescuento: true, cliente: clienteDelCredito }];
    c.onConvenioClick();
    expect(c.isDialogOpen).toBeTrue();
    consulta.next(consultado);
    expect(abiertos[1].componente).toBe(DescuentoDialogComponent);
  });

  it('si la consulta del tope falla se apagan los atajos y se reabre el convenio', () => {
    const consulta = new Subject<any>();
    c.clienteService = { onGetById: () => consulta };
    respuestas = [{ pedirDescuento: true, cliente: clienteDelCredito }];
    c.onConvenioClick();
    expect(c.isDialogOpen).toBeTrue();
    consulta.error('sin red');
    expect(avisos).toEqual([]);
    expect(convenios().length).toBe(2);
    expect(c.isDialogOpen).toBeTrue(); // el convenio reabierto
  });

  it('cualquier otra línea sigue bloqueando el convenio (también la de los descuentos por producto)', () => {
    const precargada = linea(5000, { descuento: true, pago: false, formaPago: efectivo });
    c.lineaDescuentoPrecargada = precargada;
    c.cobroDetalleList = [precargada];
    c.onConvenioClick();
    expect(avisos).toEqual(['No se puede aplicar descuento a una venta por convenio.']);
    expect(convenios().length).toBe(0);
  });

  it('confirmado con el mismo cliente cierra por convenio sin pedir factura', fakeAsync(() => {
    respuestas = [{ pedirDescuento: true, cliente: clienteDelCredito }, 25000,
      { ventaCredito: { cliente: clienteDelCredito }, itens: [], factura: true }];
    c.onConvenioClick();
    tick();
    expect(cerrado).toBeTrue();
    expect(avisos).toEqual([]);
    const lineaConvenio = c.cobroDetalleList.find((l: any) => l.formaPago?.descripcion == 'CONVENIO');
    expect(lineaConvenio.valor).toBe(75000);
    tick();
  }));

  it('confirmado con otro cliente se bloquea', fakeAsync(() => {
    respuestas = [{ pedirDescuento: true, cliente: clienteDelCredito }, 25000,
      { ventaCredito: { cliente: { id: 77, saldo: 500000 } }, itens: [] }];
    c.onConvenioClick();
    tick();
    expect(cerrado).toBeFalse();
    expect(avisos).toEqual(['El descuento es de otro cliente: confirme el convenio con ese cliente o quite el descuento.']);
    expect(c.cobroDetalleList.some((l: any) => l.formaPago?.descripcion == 'CONVENIO')).toBeFalse();
    tick();
  }));

  it('un descuento del cliente sin tope propio (pedido desde la factura) no cierra por convenio', () => {
    const delCliente = linea(8000, { descuento: true, pago: false, formaPago: efectivo });
    c.lineaDescuentoCliente = delCliente;
    c.clienteDelDescuento = { id: 9, descuentoTopePorcentaje: null };
    c.cobroDetalleList = [delCliente];
    respuestas = [{ ventaCredito: { cliente: clienteDelCredito }, itens: [] }];
    c.onConvenioClick();
    expect(cerrado).toBeFalse();
    expect(avisos).toEqual(['No se puede aplicar descuento a una venta por convenio.']);
  });

  it('un descuento sobre el tope del cliente no cierra por convenio', () => {
    const delCliente = linea(30000, { descuento: true, pago: false, formaPago: efectivo });
    c.lineaDescuentoCliente = delCliente;
    c.clienteDelDescuento = { id: 9, descuentoTopePorcentaje: 25 };
    c.cobroDetalleList = [delCliente];
    respuestas = [{ ventaCredito: { cliente: clienteDelCredito }, itens: [] }];
    c.onConvenioClick();
    expect(cerrado).toBeFalse();
    expect(avisos).toEqual(['El descuento supera el tope de 25%.']);
  });
});
