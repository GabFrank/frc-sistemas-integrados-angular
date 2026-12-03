import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { By } from '@angular/platform-browser';
import { NEVER, of } from 'rxjs';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { BuscadorService } from '../../../../shared/services/buscador.service';
import { MonedaModuloService } from '../../../../shared/services/moneda-modulo.service';
import { SucursalService } from '../../../empresarial/sucursal/sucursal.service';
import { Cliente } from '../../../personas/clientes/cliente.model';
import { ClienteService } from '../../../personas/clientes/cliente.service';
import { PersonaSearchGQL } from '../../../personas/persona/graphql/personaSearch';
import { PersonaService } from '../../../personas/persona/persona.service';
import { CambioService } from '../../cambio/cambio.service';
import { mensajeTopeDescuento } from '../../configuracion-cobro/configuracion-cobro.model';
import { ConfiguracionCobroService } from '../../configuracion-cobro/configuracion-cobro.service';
import { MonedaService } from '../../moneda/moneda.service';
import { CajaService } from '../../pdv/caja/caja.service';
import { TimbradoService } from '../../timbrado/timbrado.service';
import { FacturaLegalItem } from '../factura-legal.model';
import { FacturaLegalService } from '../factura-legal.service';
import { AddFacturaLegalDialogComponent } from './add-factura-legal-dialog.component';

describe('AddFacturaLegalDialogComponent: respuesta de la emisión', () => {
  let component: AddFacturaLegalDialogComponent;
  let avisos: string[];
  let cierres: any[];
  let avisosDeTimbrado: number;

  beforeEach(() => {
    avisos = [];
    cierres = [];
    avisosDeTimbrado = 0;
    const args: any[] = new Array(16).fill(null);
    args[0] = {};
    args[1] = { close: (r: any) => cierres.push(r) };
    args[2] = {
      onShowWarningIfTimbradoAboutToExpire: () => avisosDeTimbrado++,
      onShowWarningIfTimbradoRangoAboutToExpire: () => avisosDeTimbrado++,
    };
    args[4] = { openAlgoSalioMal: (texto: string) => avisos.push(texto) };
    component = new (AddFacturaLegalDialogComponent as any)(...args);
    component.guardando = true;
  });

  it('guardada: cierra el diálogo con el id de la factura', () => {
    component.alResponderLaEmision({ data: { id: 3, facturaLegalId: 9 } as any });
    expect(cierres.length).toBe(1);
    expect(cierres[0].facturado).toBeTrue();
    expect(cierres[0].facturaLegalId).toBe(9);
    expect(avisosDeTimbrado).toBe(2);
    expect(avisos).toEqual([]);
  });

  it('rechazada por el servidor: libera el botón sin sumar aviso ni cerrar', () => {
    component.alResponderLaEmision({ error: [{ message: 'TIMBRADO_SIN_TELEFONO' }] });
    expect(component.guardando).toBeFalse();
    expect(avisos).toEqual([]);
    expect(cierres).toEqual([]);
  });

  it('error de red: avisa que no se pudo confirmar y libera el botón', () => {
    component.alResponderLaEmision({ error: Object.assign(new Error('Failed to fetch'), { networkError: new TypeError('Failed to fetch') }) });
    expect(component.guardando).toBeFalse();
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain('No se pudo confirmar la factura');
    expect(cierres).toEqual([]);
  });

  it('respuesta vacía: avisa que no se pudo confirmar', () => {
    component.alResponderLaEmision({ error: [{ message: 'Respuesta vacía del servidor' }] });
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain('No se pudo confirmar la factura');
  });

  it('errores con datos: no es rechazo ni éxito, avisa que no se pudo confirmar', () => {
    component.alResponderLaEmision({ data: { id: 3, facturaLegalId: 9 } as any, error: [{ message: 'fallo un campo' }] });
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain('No se pudo confirmar la factura');
    expect(cierres).toEqual([]);
  });

  it('sin datos y sin error: avisa que no se pudo confirmar', () => {
    component.alResponderLaEmision({ data: null });
    expect(avisos.length).toBe(1);
    expect(cierres).toEqual([]);
  });

  it('sin respuesta: avisa que no se pudo confirmar', () => {
    component.alResponderLaEmision(null);
    expect(avisos.length).toBe(1);
  });
});

describe('AddFacturaLegalDialogComponent: envío de la factura a un filial (#471)', () => {
  // Textos reales del central (FacturaLegalFilialService + FacturaLegalGraphQL), ya sin el prefijo de graphql-java.
  const PREFIJO = 'Error al crear factura en servidor filial: ';
  let component: AddFacturaLegalDialogComponent;
  let avisos: string[];
  let guardados: number;
  let cierres: any[];

  beforeEach(() => {
    avisos = [];
    guardados = 0;
    cierres = [];
    const args: any[] = new Array(16).fill(null);
    args[0] = {};
    args[1] = { close: (r: any) => cierres.push(r) };
    args[2] = {};
    args[4] = {
      openAlgoSalioMal: (texto: string) => avisos.push(texto),
      openGuardadoConExito: () => guardados++,
    };
    component = new (AddFacturaLegalDialogComponent as any)(...args);
    component.guardando = true;
  });

  it('rechazo del filial: libera el botón sin sumar aviso (el motivo lo mostró el genérico)', () => {
    component.alFallarElEnvioAFilial([
      { message: PREFIJO + 'Error al crear factura legal: El timbrado detalle no está disponible: sin teléfono' },
    ]);
    expect(component.guardando).toBeFalse();
    expect(avisos).toEqual([]);
    expect(cierres).toEqual([]);
  });

  it('corte con el filial (timeout del central): avisa que no se pudo confirmar', () => {
    component.alFallarElEnvioAFilial([
      { message: PREFIJO + 'Error al conectar con el servidor filial: I/O error on POST request: Read timed out' },
    ]);
    expect(component.guardando).toBeFalse();
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain('No se pudo confirmar la factura');
  });

  it('500 del filial: avisa que no se pudo confirmar', () => {
    component.alFallarElEnvioAFilial([{ message: PREFIJO + 'Error del servidor filial: could not execute statement' }]);
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain('No se pudo confirmar la factura');
  });

  it('conexión rechazada con código FILIAL_RECHAZO (#425): libera el botón sin sumar aviso', () => {
    component.alFallarElEnvioAFilial([{
      message: PREFIJO + 'Error al conectar con el servidor filial: I/O error on POST request: Connection refused',
      extensions: { codigo: 'FILIAL_RECHAZO', classification: 'DataFetchingException' },
    }]);
    expect(component.guardando).toBeFalse();
    expect(avisos).toEqual([]);
  });

  it('código FILIAL_SIN_CONFIRMAR (#425): avisa que no se pudo confirmar', () => {
    component.alFallarElEnvioAFilial([{
      message: PREFIJO + 'Error del servidor filial: x',
      extensions: { codigo: 'FILIAL_SIN_CONFIRMAR', classification: 'DataFetchingException' },
    }]);
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain('No se pudo confirmar la factura');
  });

  it('error de red con el central: avisa que no se pudo confirmar', () => {
    component.alFallarElEnvioAFilial(
      Object.assign(new Error('Failed to fetch'), { networkError: new TypeError('Failed to fetch') })
    );
    expect(component.guardando).toBeFalse();
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain('No se pudo confirmar la factura');
  });

  it('respuesta vacía: avisa que no se pudo confirmar', () => {
    component.alFallarElEnvioAFilial([{ message: 'Respuesta vacía del servidor' }]);
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain('No se pudo confirmar la factura');
  });

  it('respuesta sin id de factura: avisa que no se pudo confirmar y no cierra', () => {
    component.alResponderElEnvioAFilial({ facturaId: null } as any, false);
    expect(component.guardando).toBeFalse();
    expect(avisos.length).toBe(1);
    expect(avisos[0]).toContain('No se pudo confirmar la factura');
    expect(cierres).toEqual([]);
    expect(guardados).toBe(0);
  });

  it('guardada sin imprimir: avisa y cierra el diálogo como facturado', () => {
    component.alResponderElEnvioAFilial({ facturaId: 12 } as any, false);
    expect(guardados).toBe(1);
    expect(cierres.length).toBe(1);
    expect(cierres[0].facturado).toBeTrue();
    expect(avisos).toEqual([]);
  });
});

describe('AddFacturaLegalDialogComponent: descuento F9 desde el cobro (tope por cliente)', () => {
  let component: AddFacturaLegalDialogComponent;
  let avisos: string[];
  let cierres: any[];
  let verificaciones: number;
  let emisiones: any[];
  let dialogRef: any;
  let abiertos: any[];

  const clienteConTope = (pct?: number): Cliente =>
    Object.assign(new Cliente(), {
      id: 5,
      nombre: 'JUAN PEREZ',
      descuentoTopePorcentaje: pct,
      persona: { id: 1, nombre: 'JUAN PEREZ', documento: '1234567-8' },
    });

  function crear(data: any) {
    avisos = [];
    cierres = [];
    verificaciones = 0;
    emisiones = [];
    dialogRef = { close: (r: any) => cierres.push(r) };
    abiertos = [dialogRef];
    const args: any[] = new Array(19).fill(null);
    args[0] = { descuento: 0, ...data };
    args[1] = dialogRef;
    args[2] = {
      onGetFacturaElectronicaHabilitada: () => of(false),
      onVerificarFacturaSimilar: () => {
        verificaciones++;
        return NEVER;
      },
      onSaveFactura: (input: any) => {
        emisiones.push(input);
        return NEVER;
      },
    };
    args[4] = {
      openWarn: (texto: string) => avisos.push(texto),
      openSucess: () => {},
    };
    args[6] = { openDialogs: abiertos };
    args[18] = { onGetConfiguracionPdv: () => of(null) };
    component = new (AddFacturaLegalDialogComponent as any)(...args);
  }

  const f9 = () => new KeyboardEvent('keydown', { key: 'F9' });

  /** Un ítem por `total`: la base del tope es la suma de los ítems. */
  function cargarItems(c: AddFacturaLegalDialogComponent, total: number) {
    c.dataSource.data = [Object.assign(new FacturaLegalItem(), { cantidad: 1, precioUnitario: total })];
  }

  it('la base del tope es la suma de los ítems, no el total con que arrancó el control', () => {
    crear({ descuento: 30000, descuentoCobro: 30000 });
    component.ngOnInit();
    // El control arranca con venta.totalGs (200000) pero los ítems suman 100000: 30000 pasa el 25% de 100000.
    component.totalFinalControl.setValue(200000);
    cargarItems(component, 100000);
    const cliente = clienteConTope(25);
    component.selectedCliente = cliente;
    component.onGuardar();
    expect(component.totalFinalControl.value).toBe(100000);
    expect(avisos).toEqual([mensajeTopeDescuento(null, cliente)]);
    expect(verificaciones).toBe(0);
  });

  it('F9 con permitirDescuento y cliente con id cierra con pedirDescuento', () => {
    crear({ permitirDescuento: true });
    component.ngOnInit();
    const cliente = clienteConTope(25);
    component.selectedCliente = cliente;
    const emitir = spyOn(component, 'onSaveFactura');
    component.onKeydownHandler(f9());
    expect(cierres).toEqual([{ pedirDescuento: true, cliente }]);
    expect(emitir).not.toHaveBeenCalled();
    expect(emisiones).toEqual([]);
  });

  it('F9 sin cliente con id avisa y no cierra', () => {
    crear({ permitirDescuento: true });
    component.ngOnInit();
    component.selectedCliente = Object.assign(new Cliente(), { documento: '1234567' });
    component.onKeydownHandler(f9());
    expect(cierres).toEqual([]);
    expect(avisos).toEqual(['Busque y seleccione un cliente guardado para aplicar su descuento.']);
  });

  it('F9 sin permitirDescuento no hace nada', () => {
    crear({});
    component.ngOnInit();
    component.selectedCliente = clienteConTope(25);
    component.onKeydownHandler(f9());
    expect(cierres).toEqual([]);
    expect(avisos).toEqual([]);
  });

  it('F9 con otro diálogo abierto encima no hace nada', () => {
    crear({ permitirDescuento: true });
    component.ngOnInit();
    component.selectedCliente = clienteConTope(25);
    abiertos.push({});
    component.onKeydownHandler(f9());
    expect(cierres).toEqual([]);
  });

  it('F9 mientras emite no hace nada', () => {
    crear({ permitirDescuento: true });
    component.ngOnInit();
    component.selectedCliente = clienteConTope(25);
    component.guardando = true;
    component.onKeydownHandler(f9());
    expect(cierres).toEqual([]);
  });

  it('puedeEmitir false: onGuardar no emite', () => {
    crear({ permitirDescuento: true, puedeEmitir: false });
    component.ngOnInit();
    component.selectedCliente = clienteConTope(25);
    component.onGuardar();
    expect(verificaciones).toBe(0);
    expect(component.guardando).toBeFalse();
  });

  it('clientePrecargado carga el cliente al abrir', () => {
    const cliente = clienteConTope(25);
    crear({ permitirDescuento: true, clientePrecargado: cliente });
    const setCliente = spyOn(component, 'setCliente').and.callThrough();
    component.ngOnInit();
    expect(setCliente).toHaveBeenCalledWith(cliente);
    expect(component.selectedCliente.id).toBe(5);
    expect(component.rucControl.value).toBe('1234567');
  });

  it('no emite si descuentoCobro supera el tope del cliente elegido', () => {
    crear({ descuento: 30000, descuentoCobro: 30000 });
    component.ngOnInit();
    cargarItems(component, 100000);
    const cliente = clienteConTope(25);
    component.selectedCliente = cliente;
    component.onGuardar();
    expect(avisos).toEqual([mensajeTopeDescuento(null, cliente)]);
    expect(verificaciones).toBe(0);
    expect(component.guardando).toBeFalse();
  });

  it('emite si descuentoCobro entra en el tope del cliente elegido', () => {
    crear({ descuento: 25000, descuentoCobro: 25000 });
    component.ngOnInit();
    cargarItems(component, 100000);
    component.selectedCliente = clienteConTope(25);
    component.onGuardar();
    expect(avisos).toEqual([]);
    expect(verificaciones).toBe(1);
  });

  it('manda descuentoCobro en el input al emitir', () => {
    crear({ descuento: 25000, descuentoCobro: 20000 });
    component.ngOnInit();
    component.onSaveFactura();
    expect(emisiones.length).toBe(1);
    expect(emisiones[0].descuentoCobro).toBe(20000);
    expect(emisiones[0].descuento).toBe(25000);
  });

  it('sin descuentoCobro la clave no viaja en el input', () => {
    crear({ descuento: 25000 });
    component.ngOnInit();
    component.onSaveFactura();
    expect(emisiones.length).toBe(1);
    expect('descuentoCobro' in emisiones[0]).toBeFalse();
  });

  it('descuentoCobro 0 tampoco viaja en el input', () => {
    crear({ descuento: 25000, descuentoCobro: 0 });
    component.ngOnInit();
    component.onSaveFactura();
    expect(emisiones.length).toBe(1);
    expect('descuentoCobro' in emisiones[0]).toBeFalse();
  });

  it('sin descuentoCobro emite aunque el cliente tenga tope (cuenta como 0)', () => {
    crear({ descuento: 30000 });
    component.ngOnInit();
    cargarItems(component, 100000);
    component.selectedCliente = clienteConTope(5);
    component.onGuardar();
    expect(avisos).toEqual([]);
    expect(verificaciones).toBe(1);
  });

  it('tolera 1 unidad sobre el tope, como el filial', () => {
    crear({ descuento: 25001, descuentoCobro: 25001 });
    component.ngOnInit();
    cargarItems(component, 100000);
    component.selectedCliente = clienteConTope(25);
    component.onGuardar();
    expect(avisos).toEqual([]);
    expect(verificaciones).toBe(1);
  });

  it('pasada la tolerancia de 1 unidad no emite', () => {
    crear({ descuento: 25001.01, descuentoCobro: 25001.01 });
    component.ngOnInit();
    cargarItems(component, 100000);
    const cliente = clienteConTope(25);
    component.selectedCliente = cliente;
    component.onGuardar();
    expect(avisos).toEqual([mensajeTopeDescuento(null, cliente)]);
    expect(verificaciones).toBe(0);
  });
});

describe('AddFacturaLegalDialogComponent: botones del cobro', () => {
  async function render(data: any) {
    await TestBed.configureTestingModule({
      declarations: [AddFacturaLegalDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { descuento: 0, ...data } },
        { provide: MatDialogRef, useValue: { close: () => {} } },
        { provide: FacturaLegalService, useValue: { onGetFacturaElectronicaHabilitada: () => of(false) } },
        { provide: ClienteService, useValue: {} },
        { provide: NotificacionSnackbarService, useValue: { openWarn: () => {}, openSucess: () => {} } },
        { provide: DialogosService, useValue: {} },
        { provide: MatDialog, useValue: { openDialogs: [] } },
        { provide: PersonaService, useValue: {} },
        { provide: CajaService, useValue: {} },
        { provide: PersonaSearchGQL, useValue: {} },
        { provide: SucursalService, useValue: {} },
        { provide: TimbradoService, useValue: {} },
        { provide: MonedaService, useValue: {} },
        { provide: CambioService, useValue: {} },
        { provide: MainService, useValue: {} },
        { provide: MonedaModuloService, useValue: {} },
        { provide: BuscadorService, useValue: {} },
        { provide: ConfiguracionCobroService, useValue: { onGetConfiguracionPdv: () => of(null) } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
    const fixture = TestBed.createComponent(AddFacturaLegalDialogComponent);
    fixture.detectChanges();
    return fixture.debugElement.queryAll(By.css('app-boton')).map((b) => b.nativeElement);
  }

  it('puedeEmitir false: el boton de emitir esta disabled', async () => {
    const botones = await render({ permitirDescuento: true, puedeEmitir: false });
    const emitir = botones.find((b) => b.nombre === 'Complete el pago para emitir');
    expect(emitir).toBeTruthy();
    expect(emitir.disableExpression).toBeTrue();
    expect(botones.some((b) => b.nombre === 'Descuento (F9)')).toBeTrue();
  });

  it('sin datos del cobro: ni boton de descuento ni texto de pago pendiente', async () => {
    const botones = await render({});
    expect(botones.some((b) => b.nombre === 'Descuento (F9)')).toBeFalse();
    expect(botones.some((b) => b.nombre === 'Complete el pago para emitir')).toBeFalse();
    expect(botones.some((b) => b.nombre === 'Imprimir')).toBeTrue();
  });
});
