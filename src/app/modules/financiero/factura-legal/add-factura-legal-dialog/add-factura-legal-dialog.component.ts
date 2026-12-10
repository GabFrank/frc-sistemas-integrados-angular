import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  Inject,
  OnInit,
  ViewChild,
} from "@angular/core";
import { FormControl, Validators } from "@angular/forms";
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from "@angular/material/dialog";
import { MatSelect } from "@angular/material/select";
import { MatTableDataSource } from "@angular/material/table";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { itemsBloqueados, mensajeBloqueo } from "../../../pdv/comercial/venta-touch/precio-reservado";
import { Observable, Subject, of } from "rxjs";
import { map, switchMap } from "rxjs/operators";
import { MainService } from "../../../../main.service";
import { FacturaSimilar } from "../factura-similar.model";
import { SaveFacturaLegalToFilialResponse } from "../graphql/saveFacturaLegalToFilial";
import { esEnvioAFilialSinConfirmar, esRechazoDelServidor } from "../../../../commons/core/utils/graphqlErrorUtils";
import { updateDataSource } from "../../../../commons/core/utils/numbersUtils";
import { getDigitoVerificadorString } from "../../../../commons/core/utils/rucUtils";
import { NotificacionSnackbarService } from "../../../../notificacion-snackbar.service";
import { DialogosService } from "../../../../shared/components/dialogos/dialogos.service";
import {
  SearchListDialogComponent,
  SearchListtDialogData,
} from "../../../../shared/components/search-list-dialog/search-list-dialog.component";
import { VentaItem } from "../../../operaciones/venta/venta-item.model";
import { Venta } from "../../../operaciones/venta/venta.model";
import { Cliente, ClienteResponse, ClienteDatosBasicos } from "../../../personas/clientes/cliente.model";
import { ClienteService } from "../../../personas/clientes/cliente.service";
import { Persona } from "../../../personas/persona/persona.model";
import { PersonaService } from "../../../personas/persona/persona.service";
import { CajaService } from "../../pdv/caja/caja.service";
import { EditFacturaLegalItemComponent } from "../edit-factura-legal-item/edit-factura-legal-item.component";
import {
  FacturaLegal,
  FacturaLegalItem,
  FacturaLegalItemInput,
} from "../factura-legal.model";
import { FacturaLegalService } from "../factura-legal.service";
import { PersonaSearchGQL } from "../../../personas/persona/graphql/personaSearch";
import { BotonComponent } from "../../../../shared/components/boton/boton.component";
import { TimbradoDetalle } from "../../timbrado/timbrado.modal";
import { Sucursal } from "../../../empresarial/sucursal/sucursal.model";
import { SucursalService } from "../../../empresarial/sucursal/sucursal.service";
import { TimbradoService } from "../../timbrado/timbrado.service";
import { Moneda } from "../../moneda/moneda.model";
import { MonedaService } from "../../moneda/moneda.service";
import { MonedaModuloService } from "../../../../shared/services/moneda-modulo.service";
import { CambioService } from "../../cambio/cambio.service";
import { Cambio } from "../../cambio/cambio.model";
import { Pais } from "../../../general/pais/pais.model";
import { BuscadorService } from "../../../../shared/services/buscador.service";
import { ConfiguracionCobroService } from "../../configuracion-cobro/configuracion-cobro.service";
import {
  ConfiguracionCobro,
  mensajeTopeDescuento,
  topeDescuento,
} from "../../configuracion-cobro/configuracion-cobro.model";

export interface FacturaLegalData {
  venta?: Venta;
  ventaItemList: VentaItem[];
  descuento: number;
  isServidor?: boolean;
  ligarAVenta?: boolean;
  /** Con ligarAVenta: guardar sin imprimir; la imprime el PDV al vincularla a la venta, con los pagos (filial #301). */
  imprimirAlVincular?: boolean;
  /**
   * Moneda en que se factura cuando la moneda del PDV no es la de la empresa (Fase 4): `venta.totalGs`,
   * `descuento` y los precios de `ventaItemList` ya vienen en la moneda de la empresa; la factura queda marcada con
   * esta moneda y su `tipoCambio`. Sin definir, todo es como siempre.
   */
  monedaFacturacion?: Moneda;
  /** Unidades de la moneda de la empresa por 1 unidad de `monedaFacturacion`. */
  tipoCambioFacturacion?: number;
  /**
   * Solo desde el cobro: F9 (o el botón «Descuento (F9)») cierra sin emitir con `{ pedirDescuento: true, cliente }`
   * para que el cobro aplique el descuento con el tope del cliente elegido.
   */
  permitirDescuento?: boolean;
  /** `false`: falta saldo en el cobro; el diálogo solo sirve para elegir el cliente y pedir el descuento. Sin definir = true. */
  puedeEmitir?: boolean;
  /** Cliente ya elegido en el cobro: el diálogo arranca con él cargado, como si se hubiera buscado su RUC. */
  clientePrecargado?: Cliente;
  /**
   * La parte F9 de `descuento` (sin los descuentos por producto), en la moneda de la empresa. Viaja al filial. Solo
   * llega si es > 0; sin definir = 0.
   */
  descuentoCobro?: number;
}

/** Tolerancia del tope de descuento al emitir, la misma del filial: 1 unidad de la moneda de la empresa. */
const TOLERANCIA_TOPE_CENTESIMOS = 100;

@UntilDestroy()
@Component({
  selector: "app-add-factura-legal-dialog",
  templateUrl: "./add-factura-legal-dialog.component.html",
  styleUrls: ["./add-factura-legal-dialog.component.scss"],
})
export class AddFacturaLegalDialogComponent implements OnInit, AfterViewInit {
  @ViewChild("rucInput", { static: false }) rucInput: ElementRef;
  @ViewChild("nombreInput", { static: false }) nombreInput: ElementRef;
  @ViewChild("direccionInput", { static: false }) direccionInput: ElementRef;
  @ViewChild("emailInput", { static: false }) emailInput: ElementRef;
  @ViewChild("imprimirBtb", { read: BotonComponent }) imprimirBtn: BotonComponent;
  @ViewChild("sucursalSelect", { static: false }) sucursalSelect: MatSelect;

  selectedCliente: Cliente;
  selectedVenta: Venta;

  clienteIdControl = new FormControl(null, Validators.required);
  clienteDescripcionControl = new FormControl(null, Validators.required);
  fechaControl = new FormControl(new Date());
  creditoControl = new FormControl(false);
  rucControl = new FormControl(null, [
    Validators.required,
    Validators.minLength(1),
  ]);
  direccionControl = new FormControl("");
  emailControl = new FormControl({ value: "", disabled: true });
  totalFinalControl = new FormControl(0, [
    Validators.required,
    Validators.min(1),
  ]);
  tributaControl = new FormControl(true);

  // Campos para modo filial
  sucursalControl = new FormControl(null);
  timbradoDetalleControl = new FormControl({value: null, disabled: true}, Validators.required);
  monedaControl = new FormControl(null);
  tipoCambioControl = new FormControl({value: null, disabled: true});

  dataSource = new MatTableDataSource<FacturaLegalItem>([]);
  selectedFacturaItem: FacturaLegalItem;
  cantidadHojas = 1;

  digitoVerificador = "";

  guardarSub = new Subject<boolean>();

  isNuevoCliente = false;

  isServidor = false;

  guardando = false;
  
  // Listas para modo filial
  sucursalList: Sucursal[] = [];
  timbradoDetalleList: TimbradoDetalle[] = [];
  monedaList: Moneda[] = [];
  selectedSucursal: Sucursal;
  selectedTimbradoDetalle: TimbradoDetalle;
  selectedMoneda: Moneda;
  
  // Totales calculados por moneda
  totalFinalEnMoneda: number = 0;

  // Pais del cliente, solo contra el filial (#134). Se muestra PARAGUAY sin elegir pero no se manda: el filial carga
  // el pais solo si la persona no tiene, y mandarlo siempre dejaria a todo cliente nuevo fijo como paraguayo.
  // shortcut: no se precarga al encontrar el cliente (la query detallada tambien va al central, que no tiene pais).
  selectedPais: Pais = null;
  esExtranjero = false;
  // Solo si el filial factura electrónico: en papel el país no cambia nada. Sin respuesta (filial viejo), oculto.
  mostrarPais = false;

  // Descuento desde el cobro (tope por cliente). Se copian de `data` en ngOnInit para no evaluar en el template.
  permitirDescuento = false;
  puedeEmitir = true;
  configCobro: ConfiguracionCobro = null;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: FacturaLegalData,
    private matDialogRef: MatDialogRef<AddFacturaLegalDialogComponent>,
    private facturaService: FacturaLegalService,
    private clienteService: ClienteService,
    private notificacionService: NotificacionSnackbarService,
    private dialogoService: DialogosService,
    private matDialog: MatDialog,
    private personaService: PersonaService,
    private cajaService: CajaService,
    private personaSearch: PersonaSearchGQL,
    private dialog: MatDialog,
    private sucursalService: SucursalService,
    private timbradoService: TimbradoService,
    private monedaService: MonedaService,
    private cambioService: CambioService,
    private mainService: MainService,
    private monedaModulo: MonedaModuloService,
    private buscador: BuscadorService,
    private configuracionCobroService: ConfiguracionCobroService
  ) {}

  @HostListener("document:keydown", ["$event"])
  onKeydownHandler(event: KeyboardEvent) {
    if (event?.key !== "F9" || !this.permitirDescuento || this.guardando) return;
    // Con otro diálogo abierto encima (búsqueda, ítem, confirmación) la tecla es de ese diálogo.
    const abiertos = this.matDialog?.openDialogs;
    if (abiertos?.length > 0 && abiertos[abiertos.length - 1] !== this.matDialogRef) return;
    event.preventDefault();
    this.onPedirDescuento();
  }

  /** F9 / «Descuento (F9)»: cierra sin emitir para que el cobro aplique el descuento con el tope de este cliente. */
  onPedirDescuento() {
    if (!this.permitirDescuento || this.guardando) return;
    if (this.selectedCliente?.id == null) {
      this.notificacionService.openWarn(
        "Busque y seleccione un cliente guardado para aplicar su descuento."
      );
      return;
    }
    this.matDialogRef.close({ pedirDescuento: true, cliente: this.selectedCliente });
  }
  ngAfterViewInit(): void {
    setTimeout(() => {
      if (this.isServidor && this.sucursalSelect) {
        // Si es modo filial, abrir el panel del select de sucursal
        try {
          this.sucursalSelect.open();
        } catch (e) {
          console.log('No se pudo abrir el select automáticamente');
        }
      } else if (this.rucInput) {
        // Modo normal, enfocar en RUC
        this.rucInput.nativeElement.focus();
      }
    }, 600);
  }

  onSucursalSelectOpened() {
    // Este método se llama cuando el select se abre, útil para debugging
  }

  ngOnInit(): void {
    this.clienteDescripcionControl.disable();
    this.direccionControl.disable();
    this.emailControl.disable();
    
    // Detectar modo filial
    this.isServidor = this.data?.isServidor === true;
    this.permitirDescuento = this.data?.permitirDescuento === true;
    this.puedeEmitir = this.data?.puedeEmitir !== false;
    if (this.data?.permitirDescuento === true || this.data?.descuentoCobro > 0) {
      // El tope global; si falla queda null y solo cuenta el tope propio del cliente.
      this.configuracionCobroService
        .onGetConfiguracionPdv()
        .pipe(untilDestroyed(this))
        .subscribe({
          next: (config) => (this.configCobro = config ?? null),
          error: () => (this.configCobro = null),
        });
    }
    if (!this.isServidor) {
      this.facturaService
        .onGetFacturaElectronicaHabilitada()
        .pipe(untilDestroyed(this))
        .subscribe({
          next: (res) => (this.mostrarPais = res === true),
          error: () => (this.mostrarPais = false),
        });
    }
    
    this.cargarDatos();

    if (this.data?.clientePrecargado != null) {
      this.precargarCliente(this.data.clientePrecargado);
    }
    
    // Si es modo filial, cargar datos adicionales
    if (this.isServidor) {
      this.cargarDatosFilial();
    }

    this.rucControl.valueChanges.pipe(untilDestroyed(this)).subscribe((res) => {
      if (this.rucControl.value?.length > 4) {
        this.digitoVerificador = getDigitoVerificadorString(
          this.rucControl.value
        );
      } else {
        this.digitoVerificador = "";
      }
    });
    
    // Suscribirse a cambios en totales para recalcular en moneda extranjera
    this.totalFinalControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => {
      this.calcularTotalEnMoneda();
    });
    
    this.tipoCambioControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => {
      this.calcularTotalEnMoneda();
    });
  }

  cargarDatos() {
    if (this.data.venta != null) {
      this.totalFinalControl.setValue(this.data?.venta?.totalGs);
    }
    if (this.data.monedaFacturacion != null && this.data.tipoCambioFacturacion > 0
      && !this.monedaModulo.esMonedaEmpresa(this.data.monedaFacturacion)) {
      // Moneda de facturación elegida por el PDV (no se puede cambiar en este flujo).
      this.selectedMoneda = this.data.monedaFacturacion;
      this.tipoCambioControl.setValue(this.data.tipoCambioFacturacion);
      this.calcularTotalEnMoneda();
    }
    if (this.data.ventaItemList != null) {
      let facturaItemList: FacturaLegalItem[] = [];
      this.data.ventaItemList.forEach((v) => {
        let facturaItem = new FacturaLegalItem();
        facturaItem.cantidad = v.cantidad;
        facturaItem.descripcion = v.producto.descripcionFactura;
        facturaItem.precioUnitario = v.precio;
        facturaItem.total = v.cantidad * v.precio;
        facturaItem.presentacion = v.presentacion;
        facturaItem.producto = v.producto;
        // Copiar iva del producto (o de la presentacion) al item.
        // Antes se omitia y el dialog de item defaulteaba a 10, generando
        // facturas con iva incorrecto cuando el producto era exento.
        facturaItem.iva = v.producto?.iva ?? v.presentacion?.producto?.iva ?? null;
        facturaItemList.push(facturaItem);
      });
      this.cantidadHojas = Math.floor(facturaItemList.length / 7) + 1;
      this.dataSource.data = facturaItemList;
    }
  }
  
  /** El cliente que ya eligió el cobro: se carga como si se hubiera buscado su RUC. */
  precargarCliente(cliente: Cliente) {
    const documento = ((cliente?.persona?.documento ?? cliente?.documento ?? "") + "")
      .trim()
      .split("-")[0];
    if (documento) this.rucControl.setValue(documento);
    this.setCliente(cliente);
  }

  cargarDatosFilial() {
    // Cargar sucursales activas
    // this.sucursalService.onGetAllSucursalesByActive(true, true)
    //   .pipe(untilDestroyed(this))
    //   .subscribe({
    //     next: (sucursales) => {
    //       this.sucursalList = sucursales || [];
    //       console.log('Sucursales cargadas:', this.sucursalList);
    //     },
    //     error: (error) => {
    //       console.error('Error al cargar sucursales:', error);
    //       this.notificacionService.openWarn('Error al cargar sucursales');
    //     }
    //   });
     this.sucursalService.onGetAllSucursalesByActive(true, true)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (sucursales) => {
          this.sucursalList = sucursales || [];
          console.log('Sucursales cargadas:', this.sucursalList);
        },
        error: (error) => {
          console.error('Error al cargar sucursales:', error);
          this.notificacionService.openWarn('Error al cargar sucursales');
        }
      });
    
    // Cargar monedas
    this.monedaService.onGetAll(true)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (monedas) => {
          this.monedaList = monedas || [];
          console.log('Monedas cargadas:', this.monedaList);
        },
        error: (error) => {
          console.error('Error al cargar monedas:', error);
          this.notificacionService.openWarn('Error al cargar monedas');
        }
      });
    
    // Suscribirse a cambios de sucursal para cargar timbrados
    this.sucursalControl.valueChanges.pipe(untilDestroyed(this)).subscribe((sucursal: Sucursal) => {
      if (sucursal) {
        this.selectedSucursal = sucursal;
        this.timbradoDetalleControl.enable();
        this.cargarTimbradosPorSucursal(sucursal.id);
      } else {
        this.timbradoDetalleList = [];
        this.timbradoDetalleControl.setValue(null);
        this.timbradoDetalleControl.disable();
      }
    });
    
    // Suscribirse a cambios de timbrado detalle
    this.timbradoDetalleControl.valueChanges.pipe(untilDestroyed(this)).subscribe((timbradoDetalle: TimbradoDetalle) => {
      this.selectedTimbradoDetalle = timbradoDetalle;
    });
    
    // Suscribirse a cambios de moneda para cargar último cambio
    this.monedaControl.valueChanges.pipe(untilDestroyed(this)).subscribe((moneda: Moneda) => {
      if (moneda && !this.monedaModulo.esMonedaEmpresa(moneda)) {
        this.selectedMoneda = moneda;
        this.tipoCambioControl.enable();
        this.cargarUltimoCambio(moneda.id);
      } else {
        this.selectedMoneda = null;
        this.tipoCambioControl.setValue(null);
        this.tipoCambioControl.disable();
      }
    });
  }
  
  cargarTimbradosPorSucursal(sucursalId: number) {
    this.timbradoService.onGetTimbradoDetallesBySucursalId(sucursalId, true)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (timbradoDetalles) => {
          this.timbradoDetalleList = timbradoDetalles || [];
          console.log('Timbrados cargados para sucursal', sucursalId, ':', this.timbradoDetalleList);
          // Si hay solo uno, preseleccionarlo
          if (this.timbradoDetalleList.length === 1) {
            this.timbradoDetalleControl.setValue(this.timbradoDetalleList[0]);
            this.selectedTimbradoDetalle = this.timbradoDetalleList[0];
          }
        },
        error: (error) => {
          console.error('Error al cargar timbrados:', error);
          this.notificacionService.openWarn('Error al cargar timbrados para la sucursal seleccionada');
          this.timbradoDetalleList = [];
        }
      });
  }
  
  cargarUltimoCambio(monedaId: number) {
    // Intentar primero con el cambio del modelo Moneda si está disponible
    if (this.selectedMoneda?.cambio) {
      this.tipoCambioControl.setValue(this.selectedMoneda.cambio);
    } else {
      // Si no está disponible, obtener el último cambio desde el servicio
      this.cambioService.getUltimoCambioPorMonedaId(monedaId)
        .pipe(untilDestroyed(this))
        .subscribe((cambio) => {
          if (cambio && cambio.valorEnGs) {
            this.tipoCambioControl.setValue(cambio.valorEnGs);
          }
        });
    }
  }
  
  calcularTotalEnMoneda() {
    if (this.selectedMoneda && this.tipoCambioControl.value && this.totalFinalControl.value) {
      const totalConDescuento = this.totalFinalControl.value - (this.data?.descuento || 0);
      this.totalFinalEnMoneda = totalConDescuento / this.tipoCambioControl.value;
    } else {
      this.totalFinalEnMoneda = 0;
    }
  }

  buscarCliente() {
    this.clienteDescripcionControl.disable();
    this.direccionControl.disable();
    this.emailControl.disable();

    if (!this.rucControl.valid) {
      this.onClienteSearch();
      return;
    }

    const documento = ((this.rucControl.value || "") + "")
      .trim()
      .split("-")[0];
    this.rucControl.setValue(documento);

    // Usar el nuevo método que retorna ClienteResponse
    this.clienteService
      .onGetClientePorPersonaDocumentoDetallado(documento, false)
      .subscribe({
        next: (response: ClienteResponse) => {
          // Verificar si hay errores críticos
          if (response.errores && response.errores.length > 0) {
            // Mostrar errores al usuario
            const errorMessage = response.errores.join(', ');
            this.notificacionService.openWarn(errorMessage);
            
            // Manejar errores específicos
            if (errorMessage.includes("no es contribuyente")) {
              this.prepararClienteNoContribuyente();
            } else {
              this.prepararFacturaSinCliente();
            }
            return;
          }

          // Mostrar warnings si existen (informativos)
          if (response.warnings && response.warnings.length > 0) {
            response.warnings.forEach(warning => {
              this.notificacionService.openWarn(warning);
            });
          }

          // Si tenemos el cliente completo, usarlo
          if (response.cliente && response.cliente.id) {
            this.setCliente(response.cliente);
            setTimeout(() => {
              if (this.clienteDescripcionControl.disabled) {
                this.direccionInput?.nativeElement?.focus();
              } else {
                this.nombreInput?.nativeElement?.focus();
              }
            }, 100);
          } else if (response.datosBasicos) {
            // Si no hay cliente pero hay datos básicos, usar esos datos
            this.prepararClienteDesdeDatosBasicos(response.datosBasicos);
          } else {
            // No hay cliente ni datos básicos
            this.prepararNuevoClienteManual();
          }
        },
        error: (error) => {
          const errorMessage = this.extractErrorMessage(error);
          
          if (errorMessage?.includes("El cliente no es contribuyente de SET") || 
              errorMessage?.includes("no es contribuyente")) {
            this.prepararClienteNoContribuyente();
          } else if (errorMessage?.includes("Error al conectar con el servidor central")) {
            this.prepararClienteSinServidorCentral();
          } else {
            // Otros errores: permitir crear factura sin crear persona/cliente
            this.prepararFacturaSinCliente();
          }
        },
      });
  }

  private extractErrorMessage(error: any): string {
    if (error?.message) {
      return error.message;
    }
    if (error?.errors && error.errors.length > 0 && error.errors[0]?.message) {
      return error.errors[0].message;
    }
    if (typeof error === 'string') {
      return error;
    }
    return null;
  }

  prepararClienteNoContribuyente() {
    this.isNuevoCliente = true;
    this.selectedCliente = new Cliente();
    this.selectedCliente.documento = this.rucControl.value;
    this.selectedCliente.tributa = false;
    this.tributaControl.setValue(false);
    this.clienteDescripcionControl.enable();
    this.direccionControl.enable();
    this.emailControl.enable();
    this.clienteDescripcionControl.setValue(null);
    this.direccionControl.setValue(null);
    this.emailControl.setValue(null);
    this.nombreInput?.nativeElement.focus();
  }

  prepararClienteSinServidorCentral() {
    this.isNuevoCliente = false; // No guardar como cliente
    this.selectedCliente = null;
    this.clienteDescripcionControl.enable();
    this.direccionControl.enable();
    this.emailControl.enable();
    this.clienteDescripcionControl.setValue(null);
    this.direccionControl.setValue(null);
    this.emailControl.setValue(null);
    this.tributaControl.setValue(true);
    this.nombreInput?.nativeElement.focus();
  }

  prepararFacturaSinCliente() {
    this.isNuevoCliente = false; // No guardar como cliente
    this.selectedCliente = null;
    this.clienteDescripcionControl.enable();
    this.direccionControl.enable();
    this.emailControl.enable();
    this.clienteDescripcionControl.setValue(null);
    this.direccionControl.setValue(null);
    this.emailControl.setValue(null);
    this.tributaControl.setValue(true);
    this.nombreInput?.nativeElement.focus();
  }

  prepararNuevoClienteManual() {
    this.isNuevoCliente = true;
    this.selectedCliente = new Cliente();
    this.selectedCliente.documento = this.rucControl.value;
    this.selectedCliente.tributa = this.tributaControl.value;
    this.clienteDescripcionControl.enable();
    this.direccionControl.enable();
    this.emailControl.enable();
    this.clienteDescripcionControl.setValue(null);
    this.direccionControl.setValue(null);
    this.emailControl.setValue(null);
    this.nombreInput?.nativeElement.focus();
  }

  prepararClienteDesdeDatosBasicos(datosBasicos: ClienteDatosBasicos) {
    // Cliente no se pudo guardar pero tenemos datos de SIFEN
    // Permitir generar factura con estos datos sin guardar como cliente
    this.isNuevoCliente = false; // No guardar como cliente
    this.selectedCliente = null;
    
    // Llenar formulario con datos básicos de SIFEN
    this.clienteDescripcionControl.enable();
    this.direccionControl.enable();
    this.emailControl.enable();
    
    this.clienteDescripcionControl.setValue(datosBasicos.razonSocial || datosBasicos.nombreFantasia || null);
    this.direccionControl.setValue(datosBasicos.direccion || null);
    this.emailControl.setValue(null); // SIFEN no retorna email en datos básicos
    
    // Configurar tributa según datos de SIFEN
    this.tributaControl.setValue(datosBasicos.tributa !== false); // Default true si no está definido
    
    // Mostrar advertencia informativa
    this.notificacionService.openWarn(
      'El cliente no se pudo guardar en el servidor central, ' +
      'pero puedes generar la factura con la información de SIFEN.'
    );
    
    this.nombreInput?.nativeElement.focus();
  }

  setCliente(res: Cliente) {
    if (res == null) return;
    
    this.selectedCliente = new Cliente();
    Object.assign(this.selectedCliente, res);
    this.isNuevoCliente = false;
    this.notificacionService.openSucess("Cliente encontrado");
    this.clienteDescripcionControl.enable();
    this.direccionControl.enable();
    this.emailControl.enable();
    this.clienteDescripcionControl.setValue(res.persona?.nombre);
    this.direccionControl.setValue(res?.persona?.direccion);
    this.emailControl.setValue(res.persona?.email || null);
    this.clienteDescripcionControl.disable();
    // Dirección y email permanecen habilitados para permitir edición
    this.tributaControl.setValue(res?.tributa == false ? false : true);
    // Wait for clienteService response and handle success and error
    //     if (this.selectedCliente?.verificadoSet == false) {
    //       this.clienteService.onConsultaRuc(this.rucControl.value).subscribe({
    //         next: (rucRes) => {
    //           if (rucRes?.ruc != null) {
    //             this.clienteDescripcionControl.setValue(rucRes?.nombre);
    //             this.direccionControl.setValue(rucRes?.direccion);
    //             this.tributaControl.setValue(true);
    //             if (
    //               (this.selectedCliente.nombre != rucRes.nombre &&
    //                 this.selectedCliente.nombre != rucRes?.nombreFantasia) ||
    //               this.selectedCliente.persona.direccion != rucRes.direccion
    //             )
    //               this.dialogoService
    //                 .confirm(
    //                   "Atención!!",
    //                   "Los datos del cliente guardados en el sistema son diferentes a los verificados en la plataforma de SET, le gustaria actualizar?"
    //                 )
    //                 .subscribe((dialogRes) => {
    //                   if (dialogRes) {
    //                     this.selectedCliente.nombre = rucRes.nombre;
    //                     this.selectedCliente.direccion = rucRes.direccion;
    //                     this.selectedCliente.tributa = true;
    //                     this.selectedCliente.verificadoSet = true;
    //                     this.clienteService
    //                       .onSaveCliente(this.selectedCliente.toInput())
    //                       .subscribe();
    //                   }
    //                 });
    //           } else {
    //             console.log("entra en el no tributa");
    //             this.tributaControl.setValue(false);
    //             this.selectedCliente.tributa = false;
    //             this.selectedCliente.verificadoSet = true;
    //             this.selectedCliente.documento = rucRes.ruc;
    //
    //             this.clienteService
    //               .onSaveCliente(this.selectedCliente.toInput())
    //               .subscribe();
    //           }
    //         },
    //         error: (error) => {
    //           this.notificacionService.openSucess("No fue posible consultar SET");
    //         },
    //         complete: () => {},
    //       });
    //     }
  }

  crearNuevoCliente(persona?: Persona) {
    this.prepararNuevoClienteManual();
    if (persona) {
      this.clienteDescripcionControl.setValue(persona.nombre);
      this.direccionControl.setValue(persona.direccion);
      this.emailControl.setValue(persona.email || null);
    }
    // this.clienteService.onConsultaRuc(this.rucControl.value).subscribe({
    //   next: (rucRes) => {
    //     if (rucRes?.nombre != null) {
    //       this.clienteDescripcionControl.setValue(rucRes.nombre);
    //       this.direccionControl.setValue(rucRes?.direccion);
    //       this.selectedCliente = new Cliente;
    //       this.selectedCliente.documento = rucRes.ruc;
    //     } else {
    //       this.dialogoService
    //         .confirm(
    //           "Atención!!",
    //           "Este ruc no esta registrado en la SET. Desea editar el ruc o continuar?",
    //           "Si continua se cambiara a facturación con cédula (sin guión)",
    //           null,
    //           true,
    //           "Editar ruc",
    //           "Continuar"
    //         )
    //         .subscribe((dialogRes) => {
    //           if(!dialogRes){
    //             this.tributaControl.setValue(false);
    //             this.clienteDescripcionControl.enable();
    //             this.direccionControl.enable();
    //             this.nombreInput.nativeElement.focus();
    //             this.selectedCliente = new Cliente;
    //             this.selectedCliente.documento = rucRes.ruc;
    //           } else {
    //             this.nombreInput.nativeElement.select();
    //           }
    //
    //         });
    //     }
    //   },
    //   error: (error) => {
    //     this.clienteDescripcionControl.enable();
    //     this.direccionControl.enable();
    //     this.nombreInput.nativeElement.focus();
    //   },
    //   complete: () => {
    //     if (persona != null) {
    //       //hay persona no hay cliente
    //       if(this.selectedCliente == null) this.selectedCliente = new Cliente();
    //       this.selectedCliente.persona = persona;
    //       this.selectedCliente.tipo = TipoCliente.NORMAL;
    //       this.setCliente(this.selectedCliente);
    //     }
    //   },
    // });
  }

  onGuardarCliente() {
    this.imprimirBtn.onGetFocus();
  }

  onCancelarNuevoCliente() {}

  editItem(item, i) {}

  deleteItem(item, i) {
    this.dataSource.data = updateDataSource(this.dataSource.data, null, i);
    this.calcularTotal();
  }

  onSelectItem(row) {}

  addItem(item, i?) {
    this.matDialog
      .open(EditFacturaLegalItemComponent, {
        data: {
          facturaItem: item,
          moneda: this.selectedMoneda,
          tipoCambio: this.tipoCambioControl.value,
        },
        // Modal de ancho normal (como el resto de la app) en vez de ocupar el
        // 100%: asi la tabla "Lista de productos" de atras sigue a la vista
        // mientras se cargan items.
        width: "620px",
        maxWidth: "95vw",
      })
      .afterClosed()
      .subscribe((res) => {
        if (res != null) {
          this.dataSource.data = updateDataSource(this.dataSource.data, res, i);
          this.calcularTotal();
        }
      });
  }

  calcularTotal() {
    let total = 0;
    this.dataSource.data.forEach((f) => {
      total += f.cantidad * f.precioUnitario;
    });
    this.totalFinalControl.setValue(total);
    this.calcularTotalEnMoneda();
  }

  onCancelar() {
    this.matDialogRef.close(null);
  }

  onGuardar() {
    if (this.guardando) {
      // Evita disparar un segundo guardado (factura duplicada, con su propio
      // número correlativo) si el cajero toca el botón más de una vez
      // mientras la primera solicitud todavía está en curso.
      return;
    }
    if (!this.puedeEmitir) {
      // Falta saldo en el cobro: el diálogo solo sirve para elegir el cliente y pedir el descuento (F9).
      return;
    }
    if (this.data?.descuentoCobro > 0) {
      // El cliente pudo cambiar entre el F9 y la emisión: el descuento del cobro tiene que entrar en el tope del
      // cliente elegido ahora. Base: el total sin descontar, la suma de los ítems (la misma que emite y que valida el
      // filial como totalFinal + descuento), no el `venta.totalGs` con que arrancó el control.
      this.calcularTotal();
      const totalBruto = this.totalFinalControl.value || 0;
      // Con la tolerancia del filial (1 unidad de la moneda de la empresa): con otra moneda del PDV el redondeo por
      // ítem puede dejar el descuento al máximo apenas arriba del tope recalculado acá.
      const tope = topeDescuento(totalBruto, this.configCobro, this.selectedCliente);
      if (tope != null && Math.round(this.data.descuentoCobro * 100) > Math.round(tope * 100) + TOLERANCIA_TOPE_CENTESIMOS) {
        this.notificacionService.openWarn(
          mensajeTopeDescuento(this.configCobro, this.selectedCliente)
        );
        return;
      }
    }
    this.guardando = true;
    // Antes de emitir, avisar si ya se generó una factura casi idéntica en este turno
    // de caja. Va acá y no después de guardar porque emitir imprime y consume un
    // número de timbrado: una vez emitida, ya no se puede deshacer.
    this.verificarFacturaDuplicada().subscribe((emitirIgual) => {
      if (!emitirIgual) {
        this.guardando = false;
        return;
      }
      this.continuarGuardado();
    });
  }

  /**
   * @return observable que emite true si se debe emitir la factura (no hay duplicado,
   * o el cajero confirmó que quiere emitirla igual) y false si decidió cancelar.
   */
  private verificarFacturaDuplicada(): Observable<boolean> {
    const items: FacturaLegalItemInput[] = this.dataSource.data.map((f) =>
      f.toInput()
    );
    this.calcularTotal();
    const totalFinal =
      this.totalFinalControl.value - (this.data?.descuento || 0);

    return this.facturaService
      .onVerificarFacturaSimilar(
        this.mainService?.usuarioActual?.id,
        this.selectedCliente?.id,
        totalFinal,
        items,
        // En modo servidor la factura va a la sucursal elegida a mano, y es contra esa
        // sucursal que hay que buscar el duplicado; el central no la puede deducir solo.
        this.isServidor ? this.selectedSucursal?.id : null,
        this.isServidor
      )
      .pipe(
        switchMap((facturaSimilar) => {
          if (facturaSimilar == null) {
            return of(true);
          }
          return this.dialogoService.confirm(
            "Atención!!",
            "Ya se emitió hoy una factura muy parecida a este cliente",
            "¿Seguro que desea generar otra factura?",
            this.detalleFacturaSimilar(facturaSimilar),
            true,
            "Sí, generar igual",
            "Cancelar"
          ).pipe(map((confirmado) => confirmado === true));
        })
      );
  }

  /**
   * Líneas de detalle de la factura previa que se muestran en el aviso. Se arma acá y
   * no en el template para no llamar funciones desde el HTML.
   */
  private detalleFacturaSimilar(facturaSimilar: FacturaSimilar): string[] {
    const hora = facturaSimilar.fecha
      ? new Date(facturaSimilar.fecha).toLocaleTimeString("es-PY", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "-";
    const total =
      facturaSimilar.totalFinal != null
        ? facturaSimilar.totalFinal.toLocaleString("es-PY") + " Gs."
        : "-";
    return [
      "Factura: " + (facturaSimilar.numeroFactura ?? "sin número"),
      "Cliente: " + (facturaSimilar.clienteNombre ?? "-"),
      "Hora: " + hora,
      "Total: " + total,
    ];
  }

  private continuarGuardado() {
    // Si es modo filial, preguntar si desea imprimir (pero el guardado siempre ocurre)
    if (this.isServidor) {
      this.dialogoService
        .confirm(
          "Atención",
          "Verificar si hay hoja en la impresora",
          "Desea imprimir después de guardar?"
        )
        .subscribe((deseaImprimir) => {
          this.onSaveFactura(deseaImprimir);
        });
    } else if (this.data?.ligarAVenta) {
      // La venta está ligada a la factura por configuración: se guarda sin
      // preguntar. Desde el PDV (imprimirAlVincular) se imprime al vincularla
      // a la venta, con los pagos; si no, se imprime ahora.
      this.onSaveFactura();
    } else {
      // Modo normal (desde venta)
      this.dialogoService
        .confirm(
          "Atención",
          "Verificar si hay hoja en la impresora",
          "Desea imprimir?"
        )
        .subscribe((res) => {
          if (res) {
            this.onSaveFactura(false);
          } else {
            this.guardando = false;
          }
        });
    }
  }

  onClienteSearch() {
    let data: SearchListtDialogData = {
      titulo: "Buscar Persona",
      query: this.personaSearch,
      tableData: [
        { id: "id", nombre: "Id", width: "10%" },
        { id: "nombre", nombre: "Nombre", width: "70%" },
        { id: "documento", nombre: "Documento/Ruc", width: "20%" },
      ],
      search: true,
      isServidor: this.isServidor,
    };
    this.dialog
      .open(SearchListDialogComponent, {
        data,
        height: "50%",
        width: "50%",
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res: Persona) => {
        if (res != null) {
          this.onClear();
          this.rucControl.setValue(res.documento);
          this.buscarCliente();
        }
      });
  }

  onClear() {
    this.selectedCliente = null;
    this.clienteDescripcionControl.enable();
    this.direccionControl.enable();
    this.clienteDescripcionControl.setValue(null);
    this.direccionControl.setValue(null);
    this.clienteDescripcionControl.disable();
    this.direccionControl.disable();
    this.rucInput.nativeElement.select();
    this.tributaControl.setValue(true);
    this.emailControl.setValue(null);
    this.emailControl.disable();
    this.setPais(null);
  }

  onBuscarPais() {
    this.buscador
      .abrir("pais", { servidor: false })
      .pipe(untilDestroyed(this))
      .subscribe((pais: Pais) => {
        if (pais != null) this.setPais(pais);
      });
  }

  /** El filial factura B2F a un extranjero (#134): admite pasaporte con letras y no lleva RUC. */
  setPais(pais: Pais) {
    this.selectedPais = pais;
    const codigo = pais?.codigo?.trim().toUpperCase();
    this.esExtranjero = codigo != null && codigo !== "PY" && codigo !== "PRY";
    if (this.esExtranjero) this.tributaControl.setValue(false);
  }

  onRucEnter(event: Event) {
    const keyboardEvent = event as KeyboardEvent;
    keyboardEvent.preventDefault();
    this.buscarCliente();
  }

  onNombreEnter(event: Event) {
    const keyboardEvent = event as KeyboardEvent;
    keyboardEvent.preventDefault();
    // Siempre ir a Dirección después de Razón Social
    setTimeout(() => {
      this.direccionInput?.nativeElement?.focus();
    }, 50);
  }

  onDireccionEnter(event: Event) {
    const keyboardEvent = event as KeyboardEvent;
    keyboardEvent.preventDefault();
    setTimeout(() => {
      this.emailInput?.nativeElement?.focus();
    }, 50);
  }

  onEmailEnter(event: Event) {
    const keyboardEvent = event as KeyboardEvent;
    keyboardEvent.preventDefault();
    setTimeout(() => {
      this.imprimirBtn?.onGetFocus();
    }, 50);
  }

  onSaveCliente() {
    if (
      this.rucControl.valid &&
      this.clienteDescripcionControl.valid &&
      this.totalFinalControl.valid
    ) {
      this.onGuardar();
    }
  }

  onSaveFactura(deseaImprimir: boolean = false) {
    // Precio reservado para clientes (SPEC-PRECIO-RESERVADO-CLIENTE): se avisa ANTES de emitir. Después la venta no se
    // guardaría (la filial la rechaza) y quedaría una factura emitida sin venta.
    const reservados = itemsBloqueados(this.data?.ventaItemList, this.selectedCliente?.id);
    if (reservados.length > 0) {
      this.notificacionService.openWarn(mensajeBloqueo(reservados), 8);
      return;
    }
    let factura = new FacturaLegal();
    factura.credito = this.creditoControl.value;
    factura.direccion = this.direccionControl.value;
    factura.email = this.emailControl.value;
    factura.fecha = this.fechaControl.value;
    factura.nombre = this.clienteDescripcionControl.value;
    factura.ruc = this.rucControl.value;
    factura.caja = this.cajaService?.selectedCaja;
    factura.descuento = this.data?.descuento || 0;
    // Solo desde el cobro: sin el dato no viaja (el central no conoce el campo)
    if (this.data?.descuentoCobro > 0) factura.descuentoCobro = this.data.descuentoCobro;
    // Solo la venta de un delivery trae id: el filial liga la factura y rechaza otra si ya tiene una (#221)
    factura.venta = this.data?.venta;

    // Calcular totales antes de guardar
    this.calcularTotal();
    
    // Asignar totalFinal (con descuento aplicado)
    const totalConDescuento = this.totalFinalControl.value - (this.data?.descuento || 0);
    factura.totalFinal = totalConDescuento;
    
    // Si es modo filial, agregar campos adicionales
    if (this.isServidor) {
      factura.sucursalId = this.selectedSucursal?.id;
      factura.monedaExtranjera = this.selectedMoneda && !this.monedaModulo.esMonedaEmpresa(this.selectedMoneda)
        ? this.selectedMoneda.denominacion 
        : null;
      factura.tipoCambio = this.tipoCambioControl.value;
      factura.timbradoDetalle = this.selectedTimbradoDetalle;
    } else if (this.data.monedaFacturacion != null && this.selectedMoneda != null) {
      // Desde el PDV con otra moneda: la factura va en la moneda de la empresa, marcada con la de facturación.
      factura.monedaExtranjera = this.selectedMoneda.denominacion;
      factura.tipoCambio = this.tipoCambioControl.value;
    }
    
    if (!this.isServidor && this.mostrarPais && this.selectedPais != null) {
      factura.paisId = this.selectedPais.id;
    }

    // Preparar datos del cliente para enviar al backend (el backend manejará creación/actualización)
    if (this.selectedCliente?.id != null) {
      // Cliente existente con ID
      factura.cliente = this.selectedCliente;
    } else if (this.clienteDescripcionControl.value && this.rucControl.value) {
      // Cliente nuevo o sin ID - crear objeto temporal con datos del formulario
      // El backend se encargará de crear/actualizar el cliente
      const clienteTemp = new Cliente();
      clienteTemp.documento = this.rucControl.value;
      clienteTemp.nombre = this.clienteDescripcionControl.value;
      clienteTemp.direccion = this.direccionControl.value;
      clienteTemp.tributa = this.tributaControl.value;
      factura.cliente = clienteTemp;
    }
    
    const facturaItemInputList: FacturaLegalItemInput[] = this.dataSource.data.map((f) => f.toInput());
    const facturaInput = factura.toInput();

    // Si es modo filial, usar el nuevo método
    if (this.isServidor) {
      this.onSaveFacturaToFilial(facturaInput, facturaItemInputList, deseaImprimir);
    } else {
      // Modo normal (desde venta).
      //
      // No se reintenta ante un fallo. El "fallback al servidor local" que había acá
      // mandaba servidor=false, igual que este intento, así que no caía a otro servidor:
      // volvía a llamar al mismo. Y como el backend puede fallar DESPUÉS de haber
      // guardado la factura, ese reintento emitía una segunda con otro número de
      // timbrado. Emitir es irreversible, así que ante la duda se avisa al cajero en
      // vez de re-emitir: la factura pudo haberse guardado y hay que mirar la lista
      // antes de volver a intentar.
      //
      // Un rechazo del servidor no es duda: el backend corta antes de escribir y el
      // motivo ya se avisó, así que solo se libera el botón para corregir y emitir (#470).
      this.facturaService
        .onSaveFactura(facturaInput, facturaItemInputList, false, !this.imprimeAlVincular())
        .pipe(untilDestroyed(this))
        .subscribe({
          next: (res) => this.alResponderLaEmision(res),
          error: (err) => {
            console.error("Error al guardar la factura legal:", err);
            this.onFacturaNoConfirmada();
          },
        });
    }
  }
  
  onSaveFacturaToFilial(facturaInput: any, facturaItemInputList: FacturaLegalItemInput[], deseaImprimir: boolean) {
    this.facturaService
      .onSaveFacturaToFilial(
        facturaInput,
        facturaItemInputList,
        this.selectedSucursal.id,
        this.selectedTimbradoDetalle.id,
        this.selectedMoneda?.id,
        this.tipoCambioControl.value
      )
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (res: SaveFacturaLegalToFilialResponse) => this.alResponderElEnvioAFilial(res, deseaImprimir),
        error: (error) => this.alFallarElEnvioAFilial(error),
      });
  }

  alResponderElEnvioAFilial(res: SaveFacturaLegalToFilialResponse, deseaImprimir: boolean) {
    if (res?.facturaId == null) {
      // El central siempre devuelve el id o falla; sin id no hay confirmación de que no se emitió.
      this.onFacturaNoConfirmada();
      return;
    }
    this.notificacionService.openGuardadoConExito();
    // Si el usuario quiere imprimir, esperar replicación y luego imprimir
    if (deseaImprimir) {
      this.esperarReplicacionEImprimir(res.facturaId, this.selectedSucursal.id);
    } else {
      this.matDialogRef.close({
        facturado: true,
        cliente: this.selectedCliente,
      });
    }
  }

  /**
   * Solo un rechazo del filial libera el botón sin más: el motivo ya lo mostró `onCustomMutation`
   * (se llama sin `silentLoad`), así que acá no se suma otro aviso (#471). Un corte entre el central
   * y el filial o un 500 del filial llegan con la misma forma que un rechazo, pero la factura pudo
   * haberse emitido: se avisa que no se pudo confirmar, como ante un error de red.
   */
  alFallarElEnvioAFilial(error: any) {
    console.error("Error al guardar factura en filial:", error);
    if (esRechazoDelServidor(error) && !esEnvioAFilialSinConfirmar(error)) {
      this.guardando = false;
    } else {
      this.onFacturaNoConfirmada();
    }
  }
  
  esperarReplicacionEImprimir(facturaId: number, sucursalId: number) {
    // Esperar 1 segundo antes de empezar a buscar
    setTimeout(() => {
      this.facturaService
        .pollFacturaLegal(facturaId, sucursalId, 3, 5000)
        .pipe(untilDestroyed(this))
        .subscribe({
          next: (factura: FacturaLegal) => {
            if (factura) {
              // Factura encontrada, imprimir
              this.facturaService.onReimprimirFactura(facturaId, sucursalId);
              this.matDialogRef.close({
                facturado: true,
                cliente: this.selectedCliente,
              });
            } else {
              // No se encontró después de los reintentos
              this.notificacionService.openWarn(
                "La factura se guardó correctamente, pero no se pudo imprimir. " +
                "La factura debería aparecer en la lista en breve."
              );
              this.matDialogRef.close({
                facturado: true,
                cliente: this.selectedCliente,
              });
            }
          },
          error: (error) => {
            console.error("Error al buscar factura para imprimir:", error);
            this.notificacionService.openWarn(
              "La factura se guardó correctamente, pero hubo un error al intentar imprimir. " +
              "Puede reimprimirla desde la lista de facturas."
            );
            this.matDialogRef.close({
              facturado: true,
              cliente: this.selectedCliente,
            });
          },
        });
    }, 1000);
  }

  alResponderLaEmision(res: { data?: TimbradoDetalle; error?: any }) {
    if (res?.data != null && res.error == null) {
      this.handleFacturaSuccess(res.data);
    } else if (res?.data == null && esRechazoDelServidor(res?.error)) {
      this.guardando = false;
    } else {
      this.onFacturaNoConfirmada();
    }
  }

  /**
   * El servidor no confirmó la factura. No se puede saber si llegó a guardarse: el
   * backend consume el número de timbrado y recién después hace tareas que pueden
   * fallar. Por eso no se reintenta solo — se libera el botón y se le pide al cajero
   * que verifique en la lista de facturas antes de volver a emitir.
   */
  private onFacturaNoConfirmada() {
    this.guardando = false;
    this.notificacionService.openAlgoSalioMal(
      "No se pudo confirmar la factura. Verifique en la lista de facturas si se emitió antes de volver a intentar."
    );
  }

  private handleFacturaSuccess(res: TimbradoDetalle) {
    this.facturaService.onShowWarningIfTimbradoAboutToExpire(res);
    this.facturaService.onShowWarningIfTimbradoRangoAboutToExpire(res);
    this.matDialogRef.close({
      facturado: true,
      cliente: this.selectedCliente,
      facturaLegalId: res?.facturaLegalId,
      impresionPendiente: this.imprimeAlVincular(),
    });
  }

  private imprimeAlVincular(): boolean {
    return this.data?.ligarAVenta === true && this.data?.imprimirAlVincular === true;
  }
}
