import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  Inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from "@angular/core";
import { FormControl, FormGroup, Validators } from "@angular/forms";
import { MatAutocompleteTrigger } from "@angular/material/autocomplete";
import { MatButton } from "@angular/material/button";
import {
  MatDialog,
  MatDialogRef,
  MAT_DIALOG_DATA,
} from "@angular/material/dialog";
import { CurrencyMaskInputMode } from "ngx-currency";
import { of, Subscription } from "rxjs";
import { itemsBloqueados, mensajeBloqueo } from "../precio-reservado";
import { catchError, take } from "rxjs/operators";
import { MainService } from "../../../../../main.service";
import { MonedasGetAllGQL } from "../../../../../modules/financiero/moneda/graphql/monedasGetAll";
import { Moneda } from "../../../../../modules/financiero/moneda/moneda.model";
import { NotificacionColor, NotificacionSnackbarService } from "../../../../../notificacion-snackbar.service";
import { CargandoDialogService } from "../../../../../shared/components/cargando-dialog/cargando-dialog.service";
import { ConfirmarOpciones, DialogosService } from "../../../../../shared/components/dialogos/dialogos.service";
import { TecladoNumericoComponent } from "../../../../../shared/components/teclado-numerico/teclado-numerico.component";
import { FormaPago } from "../../../../financiero/forma-pago/forma-pago.model";
import { FormaPagoService } from "../../../../financiero/forma-pago/forma-pago.service";
import {
  SeleccionarBilletesTouchComponent,
  SelectBilletesResponseData,
} from "../seleccionar-billetes-touch/seleccionar-billetes-touch.component";

export interface PagoData {
  valor: number;
  itemList?: VentaItem[];
  descuento?: number;
  delivery?: Delivery;
  isCredito?: boolean;
  /**
   * Moneda del PDV (Fase 4), solo cuando NO es la de la empresa: `valor`, el saldo, el descuento y los totales
   * están en ella. Sin definir, la moneda base es el guaraní y todo es como siempre.
   */
  monedaBase?: Moneda;
}

export interface TarjetaPago {
  terminalPosId: number | null;
  /**
   * Proveedor de la terminal escaneada. Define que formato de QR se prueba primero al leer el
   * cupon: el cajero ya eligio la maquinita, asi que no hace falta adivinar.
   */
  proveedorServicioId?: number | null;
  monto: number;
  /** Moneda del COBRO. Sin ella, el monto guardado en venta_tarjeta no tiene unidad. */
  monedaId?: number | null;
  terminalDescripcion?: string;
  /**
   * Simbolo y decimales de la moneda del cobro, para la sena impresa.
   *
   * Viajan resueltos desde aca porque aca esta el objeto `Moneda` completo del cobro. `venta-touch`
   * solo recibe el `monedaId`, y buscarlo alla contra su lista de monedas seria repetir una
   * resolucion que ya esta hecha --y que falla silenciosa si la lista no cargo.
   */
  monedaSimbolo?: string;
  monedaDecimales?: number;
  /** Datos del cupón ya leídos (en memoria, antes de que la venta se guarde). undefined = pospuesto. */
  datosCupon?: DatosCupon;
}

export interface PagoResponseData {
  cobroDetalleList: CobroDetalle[];
  facturado?: boolean;
  ventaCredito?: VentaCredito;
  itens?: VentaCreditoCuotaInput[];
  ticket?: boolean;
  cliente?: Cliente;
  tarjetaPagos?: TarjetaPago[];
  facturaLegalId?: number;
  /** La factura se guardó sin imprimir: la imprime quien la vincula a la venta (filial #301). */
  facturaImpresionPendiente?: boolean;
}

import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { AddFacturaLegalDialogComponent } from "../../../../financiero/factura-legal/add-factura-legal-dialog/add-factura-legal-dialog.component";
import { FacturaLegalService } from "../../../../financiero/factura-legal/factura-legal.service";
import { AddVentaCreditoDialogComponent } from "../../../../financiero/venta-credito/add-venta-credito-dialog/add-venta-credito-dialog.component";
import {
  VentaCredito,
  VentaCreditoCuotaInput,
} from "../../../../financiero/venta-credito/venta-credito.model";
import { VentaItem } from "../../../../operaciones/venta/venta-item.model";
import { Venta } from "../../../../operaciones/venta/venta.model";
import {
  DescuentoDialogComponent,
  DescuentoDialogData,
} from "./descuento-dialog/descuento-dialog.component";
import { Delivery } from "../../../../operaciones/delivery/delivery.model";
import { VentaService } from "../../../../operaciones/venta/venta.service";
import { CobroDetalle } from "../../../../operaciones/venta/cobro/cobro-detalle.model";
import { Cliente } from "../../../../personas/clientes/cliente.model";
import { ClienteService } from "../../../../personas/clientes/cliente.service";
import { BotonComponent } from "../../../../../shared/components/boton/boton.component";
import { MonedaService } from "../../../../financiero/moneda/moneda.service";
import { ScanTerminalPosDialogComponent, ScanTerminalPosResult } from "../../../../financiero/terminal-pos/scan-terminal-pos-dialog/scan-terminal-pos-dialog.component";
import { ConfiguracionVentaTarjetaService } from "../../../../financiero/venta-tarjeta/configuracion-venta-tarjeta-dialog/configuracion-venta-tarjeta.service";
import { VentaTarjetaService } from "../../../../financiero/venta-tarjeta/venta-tarjeta.service";
import { ConfiguracionFacturaConVentaService } from "../../../../financiero/factura-legal/configuracion-factura-con-venta-dialog/configuracion-factura-con-venta.service";
import { EscanearCuponDialogComponent, EscanearCuponDialogData } from "../../../../financiero/venta-tarjeta/qr-pos/escanear-cupon-dialog/escanear-cupon-dialog.component";
import { esCobroTarjetaRegistrable, lineaConMismoCupon, lineasTarjetaSinTerminal } from "../../../../financiero/venta-tarjeta/qr-pos/cobro-tarjeta";
import { cuponVencido, DecimalesPorMoneda, HORAS_ANTIGUEDAD_MAXIMA } from "../../../../financiero/venta-tarjeta/qr-pos/qr-pos-parser";
import { DatosCupon } from "../../../../financiero/venta-tarjeta/qr-pos/formato-qr-pos.model";
import { CajaService } from "../../../../financiero/pdv/caja/caja.service";
import { ConfiguracionCobroService } from "../../../../financiero/configuracion-cobro/configuracion-cobro.service";
import { aumentoPermitido, aumentosRegistradosGs, ConfiguracionCobro, descuentoPermitido, descuentosRegistradosGs, mensajeTopeAumento, mensajeTopeDescuento, tieneTopePropio, topeDescuento } from "../../../../financiero/configuracion-cobro/configuracion-cobro.model";
import {
  ContextoConsulta,
  TIMEOUT_CONSULTA_DE_FONDO_MS,
  TIMEOUT_CONSULTA_MOSTRADOR_MS,
} from "../../../../../generics/generic-crud.service";
import { esRechazoDelServidor } from '../../../../../commons/core/utils/graphqlErrorUtils';
import { elegirMonedaEmpresa, MonedaModuloService } from '../../../../../shared/services/moneda-modulo.service';
import { cotizacionEmpresa, factorABase, redondearEnMoneda, saldoCerrado, saldoTrasLinea } from '../moneda-pdv.util';

@UntilDestroy({ checkProperties: true })
@Component({
  selector: "app-pago-touch",
  templateUrl: "./pago-touch.component.html",
  styleUrls: ["./pago-touch.component.css"],
})
export class PagoTouchComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild("autoMonedaInput", { static: false, read: MatAutocompleteTrigger })
  matMonedaTrigger: MatAutocompleteTrigger;
  @ViewChild("autoMonedaInput", { static: false }) autoMonedaInput: ElementRef;
  @ViewChild("autoFormaPagoInput", {
    static: false,
    read: MatAutocompleteTrigger,
  })
  matFormaPagoTrigger: MatAutocompleteTrigger;
  @ViewChild("autoFormaPagoInput", { static: false })
  autoFormaPagoInput: ElementRef;

  @ViewChild("valorInput", { static: false }) valorInput: ElementRef;
  @ViewChild("btnFinalizar", { static: false }) btnFinalizar: MatButton;
  @ViewChild("container", { read: ElementRef }) container: ElementRef;

  @ViewChild("efectivoInput", { read: BotonComponent })
  efectivoInput: BotonComponent;

  monedas: Moneda[] = [];
  selectedMoneda: Moneda;
  /** La moneda base del cobro (la del PDV; el guaraní salvo Fase 4). `data.valor` y el saldo están en ella. */
  monedaBase: Moneda = null;
  /** true solo si la moneda del PDV no es la de la empresa. */
  esOtraMoneda = false;
  /** Cuántas unidades de la moneda base vale 1 unidad de cada moneda fija (con base == empresa, su cambio). */
  factorGs: number = 1;
  factorRs: number = null;
  factorDs: number = null;
  /** Máscara del campo «valor» según los decimales de la moneda elegida. */
  optionsValor: any;
  /** El saldo está en cero (o por debajo de media unidad de la moneda base con decimales). */
  saldoEnCero = false;
  selectedFormaPago: FormaPago;
  formGroup: FormGroup;
  cobroDetalle: CobroDetalle;
  cambioRs;
  cambioDs;
  cambioArg;
  cobroDetalleList: CobroDetalle[] = [];
  valorParcialPagado = 0;
  /** Una línea de un delivery guardándose en el filial (#390). */
  private cobroDeliveryEnVuelo = false;
  isDialogOpen = false;
  isVuelto = false;
  isDescuento = false;
  isAumento = false;
  formaPagoList: FormaPago[];
  formaPagoSub: Subscription;
  facturado = false;
  selectedCliente: Cliente;
  /**
   * La línea de descuento que arma el cobro con `data.descuento` (los descuentos por producto). No es un
   * descuento del cobro (F9): no entra en el `descuentoCobro` que viaja a la factura.
   */
  private lineaDescuentoPrecargada: CobroDetalle = null;
  /**
   * La línea de descuento que se registró con el tope del cliente (F9 pedido desde la factura). Ese tope solo
   * vale con la factura: sin ella el cobro no cierra si el descuento no entra en el tope global.
   */
  private lineaDescuentoCliente: CobroDetalle = null;
  /** Mientras dura el `addCobroDetalle` del F9 del cliente: la línea que se registre es la del cliente. */
  private registrandoDescuentoCliente = false;
  /** El F9 del cliente en curso: a qué cliente es y qué hacer cuando su línea quede registrada. */
  private descuentoClienteEnCurso: { cliente: Cliente; alRegistrar?: () => void } = null;
  /** El cliente de `lineaDescuentoCliente`: el convenio solo cierra con ese cliente y su tope. */
  private clienteDelDescuento: Cliente = null;
  /**
   * El descuento del cliente se pidió desde la factura ligada con saldo pendiente: al llegar al cierre se abre la
   * factura en lugar del aviso. Una sola vez: si el cajero la cierra sin emitir, sigue el aviso.
   */
  private facturaAlCompletarPago = false;
  /** La tarifa de envío del delivery (en la moneda base) que se sumó a `data.valor`. 0 sin delivery. */
  private envioDelivery = 0;
  isCredito = false;
  finalizarConFacturaHabilitado = false;
  facturaLegalId: number;
  facturaImpresionPendiente = false;

  /**
   * Si las configs del cobro respondieron (#390). `false` en las banderas de arriba es «deshabilitado»
   * solo si respondieron: si no, una línea TARJETA se guardaba sin terminal ni cupón (sin conciliar) y
   * «Factura (F12)» emitía una factura suelta. Con `fallo` se bloquea lo afectado.
   */
  configTarjeta: EstadoConfigCobro = "cargando";
  configFactura: EstadoConfigCobro = "cargando";

  /**
   * Se consulta UNA vez al abrir el diálogo (contra el filial, para funcionar sin internet) y
   * queda fijo durante todo el cobro. Si el flujo está deshabilitado, TARJETA funciona como
   * cualquier otra forma de pago: sin escaneo de terminal ni de cupón.
   */
  ventaTarjetaHabilitada = false;
  /**
   * Si `onFinalizar` exige la terminal de cada tarjeta antes de cerrar. Arranca en `true` y queda
   * en `true` si la consulta falla (filial sin V104.5): el lado seguro. Ver `lineasTarjetaSinTerminal`.
   */
  terminalObligatoria = true;
  /**
   * Tope del aumento (#546), del filial. `null` mientras carga o si la consulta falla: `aumentoPermitido`
   * lo lee como tope del 20%, nunca como «sin tope».
   */
  configCobro: ConfiguracionCobro = null;
  /** Decimales por moneda, para escalar el importe del cupón (viene en la menor unidad). */
  decimalesPorMoneda: DecimalesPorMoneda = {};

  selectedCurrency: any;

  currencyOptionsGuarani = {
    allowNegative: true,
    precision: 0,
    thousands: ".",
    nullable: false,
    inputMode: CurrencyMaskInputMode.NATURAL,
    align: "right",
    allowZero: true,
    decimal: null,
    prefix: "",
    suffix: "",
    max: null,
    min: null,
  };

  currencyOptionsNoGuarani = {
    allowNegative: true,
    precision: 2,
    thousands: ",",
    nullable: false,
    inputMode: CurrencyMaskInputMode.FINANCIAL,
    align: "right",
    allowZero: true,
    decimal: ".",
    prefix: "",
    suffix: "",
    max: null,
    min: null,
  };

  isLoaded = 0;

  constructor(
    private monedasService: MonedaService,
    public mainService: MainService,
    private matDialog: MatDialog,
    @Inject(MAT_DIALOG_DATA) public data: PagoData,
    public dialogRef: MatDialogRef<PagoTouchComponent>,
    private dialog: DialogosService,
    private notificacionSnackbar: NotificacionSnackbarService,
    private formaPagoService: FormaPagoService,
    private cargandoDialog: CargandoDialogService,
    private ventaService: VentaService,
    private configuracionVentaTarjetaService: ConfiguracionVentaTarjetaService,
    private ventaTarjetaService: VentaTarjetaService,
    private configuracionFacturaConVentaService: ConfiguracionFacturaConVentaService,
    private cajaService: CajaService,
    private configuracionCobroService: ConfiguracionCobroService,
    private monedaModulo: MonedaModuloService,
    private clienteService: ClienteService,
    private facturaLegalService: FacturaLegalService
  ) {
    this.formaPagoList = [];
    this.optionsValor = this.currencyOptionsGuarani;
    if (data?.monedaBase != null) this.factorGs = null;
    if (data.delivery != null) {
      // Un delivery legado sin tarifa rompía acá (precio null): se cobra sin ella y se avisa (#390)
      if (data.delivery.precio?.valor == null) {
        this.notificacionSnackbar.openWarn('Este delivery no tiene tarifa de envío cargada: revisalo antes de cobrar.', 6);
      }
      // La tarifa de envío está en la moneda de la empresa; con otra moneda del PDV el total (`data.valor`) está en esa
      // moneda y la tarifa se lleva a ella. La cotización sale de la que ya tiene el delivery (viene convertido), si no
      // de la actual.
      let envio = data.delivery.precio?.valor ?? 0;
      if (data?.monedaBase != null && envio !== 0) {
        envio = data.delivery.envioEnBase ?? redondearEnMoneda(
          envio / (cotizacionEmpresa(data.monedaBase, this.monedaEmpresa()) ?? 1), data.monedaBase);
      }
      data.valor += envio;
      this.envioDelivery = envio;
    }
    if (data?.isCredito == true) this.isCredito = true;
  }

  ngOnInit(): void {
    // Una factura de «Finalizar con factura» guardada sin imprimir y un cobro que se cierra sin finalizar (Esc,
    // un bloqueo de onFinalizar): nadie la vincula, así que sale ahora, como antes de #301 del filial.
    this.dialogRef.beforeClosed().subscribe((res: PagoResponseData) => {
      if (this.facturaImpresionPendiente && res?.facturaImpresionPendiente !== true && this.facturaLegalId != null) {
        this.facturaLegalService.onImprimirFacturaLigada(this.facturaLegalId, this.mainService.sucursalActual?.id);
      }
    });
    // Con su id: closeDialog() sin id cierra el primer spinner pendiente, que puede ser el de un
    // guardado en curso, y el de acá quedaba abierto hasta el timer de seguridad (#316, #319).
    const { requestId } = this.cargandoDialog.openDialog();
    //inicializando arrays
    //
    this.setPrecios();
    this.getFormaPagos();
    this.createForm();
    // Con su «Buscando…» como barrera mientras cargan, pero acotado (#390). Un null es un error del
    // servidor: no se sabe la config, igual que si no respondió.
    const contextoCentral: ContextoConsulta = { timeoutMs: TIMEOUT_CONSULTA_DE_FONDO_MS, silenciarAvisoTimeout: true };
    const contextoFilial: ContextoConsulta = { timeoutMs: TIMEOUT_CONSULTA_MOSTRADOR_MS, silenciarAvisoTimeout: true };
    this.configuracionFacturaConVentaService.onGetConfiguracion(true, contextoCentral).subscribe({
      next: (res) => {
        if (res == null) return this.configNoCargo("factura");
        this.finalizarConFacturaHabilitado = res.habilitado === true;
        this.configFactura = "ok";
      },
      error: () => this.configNoCargo("factura"),
    });
    // Contra el filial (false = servidor local), para poder cobrar con tarjeta sin internet.
    this.configuracionVentaTarjetaService.onGetConfiguracion(false, contextoFilial).subscribe({
      next: (config) => {
        if (config == null) return this.configNoCargo("tarjeta");
        // ⚠️ Y solo si la caja habla con el filial (#151 del filial). Con `isLocal: false` no hay link
        // local: esta consulta la contesta el central --que la tiene y dice `habilitado`--, pero el
        // central no tiene `crearCapturaCupon` ni `completarVentaTarjeta`, y su `saveVentaTarjeta`
        // escribiría `venta_tarjeta` del lado que solo la recibe por réplica. «Sacar foto» fallaba
        // con un error de esquema. TARJETA queda como con el módulo apagado; no es un fallo de
        // configuración, así que `configTarjeta` sigue en "ok" y no se bloquea el cobro.
        this.ventaTarjetaHabilitada = config.habilitado === true && this.mainService.isLocal();
        this.configTarjeta = "ok";
      },
      error: () => this.configNoCargo("tarjeta"),
    });
    // Aparte de `habilitado` a propósito: si el filial todavía no tiene el campo, esta falla sola y
    // se queda en true, sin arrastrar a la de arriba.
    this.configuracionVentaTarjetaService.onGetTerminalObligatoria(false).subscribe({
      next: (valor) => (this.terminalObligatoria = valor),
      error: () => (this.terminalObligatoria = true),
    });
    // Sin barrera ni aviso: si no responde (filial viejo o sin red), rige el 20%.
    this.configuracionCobroService.onGetConfiguracionPdv().pipe(untilDestroyed(this)).subscribe({
      next: (config) => {
        this.configCobro = config;
        this.avisarDescuentoPrecargadoSobreTope();
      },
      error: () => (this.configCobro = null),
    });
    setTimeout(() => {
      this.setFocusToValorInput();
      this.cargandoDialog.closeDialog(requestId);
    }, 500);
    // El autoFocus del diálogo corre al terminar la animación de apertura y, en una caja lenta, después del
    // timer de arriba: dejaba el foco en un botón y el monto sin seleccionar. Al abrirse se vuelve a seleccionar
    // (y `cdkFocusInitial` en el input hace que ese autoFocus caiga en el valor y no en el primer botón).
    this.dialogRef.afterOpened().pipe(untilDestroyed(this)).subscribe(() => this.setFocusToValorInput());

    this.formGroup.controls.moneda.valueChanges
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        let aux = this.formGroup.controls.valor.value;
        if (this.selectedMoneda != null) {
          setTimeout(() => {
            // El saldo está en la moneda base: se lo pasa a la moneda elegida con su factor.
            // Number: con texto en «valor» la línea en otra moneda quedaba en NaN (#841).
            this.formGroup.controls.valor.setValue(
              Number((
                this.saldoBase() /
                this.factorDe(this.selectedMoneda)
              ).toFixed(2))
            );
          }, 0);
        }
        this.isLoaded++;
      });
    this.formaPagoSub = this.formaPagoService.formaPagoSub
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        this.formaPagoList = res;
        if (this.formaPagoList?.length > 0) {
          this.setFormaPago(this.formaPagoList[0]?.descripcion);
        }
        this.isLoaded++;
      });

    let loadTimer = setInterval(() => {
      if (this.isLoaded == 2) {
        if (this.data.descuento > 0) {
          let item = new CobroDetalle();
          item.formaPago = this.selectedFormaPago;
          // El descuento viene en la moneda base (la del PDV): la línea lleva esa moneda y su cambio.
          item.moneda = this.monedaBase ?? this.selectedMoneda;
          item.cambio = (this.monedaBase ?? this.selectedMoneda)?.cambio;
          item.valor = this.data.descuento;
          item.vuelto = false;
          item.descuento = true;
          item.aumento = false;
          item.pago = false;
          this.lineaDescuentoPrecargada = item;
          this.valorParcialPagado += item.valor;
          this.formGroup.controls.valor.setValue(
            this.saldoBase()
          );
          this.formGroup.controls.saldo.setValue(
            this.saldoBase()
          );
          this.cobroDetalleList.push(item);
          // Reescribir el valor con el input enfocado le saca la selección.
          this.setFocusToValorInput();
          this.avisarDescuentoPrecargadoSobreTope();
        }
        if (this.data.delivery != null) {
          this.data.delivery?.venta?.cobro?.cobroDetalleList.forEach((c) => {
            this.isDescuento = c.descuento;
            this.isAumento = c.aumento;
            this.setFormaPago(c.formaPago?.descripcion);
            this.setMoneda(c.moneda?.denominacion, false);
            this.formGroup.get("valor").setValue(c.valor);
            this.addCobroDetalle(null, c);
          });
        }
        clearInterval(loadTimer);
      }
    }, 500);

    // setTimeout(() => {
    //   if (this.data?.delivery != null) {
    //     this.data?.delivery?.venta?.cobro?.cobroDetalleList.forEach(cd => {
    //       this.setMoneda(cd.moneda.denominacion, false)
    //       this.setFormaPago(cd.formaPago.descripcion)
    //       this.formGroup.get("valor").setValue(cd.valor)
    //       this.isAumento = false;
    //       this.isDescuento = false;
    //       this.addCobroDetalle();
    //     });
    //   }
    // }, 1000);
  }

  // agrega un listener en el container raiz del componente para escuchar las teclas presionadas
  ngAfterViewInit(): void {
    this.container.nativeElement.addEventListener("keydown", (e) => {
      if (!this.isDialogOpen) {
        switch (e.key) {
          case "F1":
            this.setMoneda("GUARANI", false);
            break;
          case "F2":
            this.setMoneda("REAL", false);
            break;
          case "F3":
            this.setMoneda("DOLAR", false);
            break;
          case "F4":
            this.setFormaPago("EFECTIVO");
            break;
          case "F5":
            this.setFormaPago("TARJETA");
            break;
          case "F6":
            if (!this.isCredito) this.onConvenioClick();
            break;
          case "Escape":
            break;
          case "Enter":
            if (!this.isDialogOpen) {
              if (this.saldoCero()) {
                this.onFinalizar(null, null, false);
              } else {
                this.addCobroDetalle();
              }
            }
            break;
          case "F8":
            if (
              !this.saldoCero() &&
              this.formGroup.controls.saldo.value < 0
            ) {
              this.onAumento();
            }
            break;
          case "F9":
            if (
              !this.saldoCero() &&
              this.formGroup.controls.saldo.value > 0
            ) {
              this.onDescuento();
            }
            break;
          case "F10":
            if (!this.isDialogOpen) {
              if (this.saldoCero()) {
                this.onFinalizar(null, null, false);
              } else {
                this.addCobroDetalle();
              }
            }
            break;
          case "F12":
            this.onFactura();
            break;
          default:
            break;
        }
      }
    });
  }

  createForm() {
    this.formGroup = new FormGroup({
      formaPago: new FormControl(null, Validators.required),
      moneda: new FormControl(null, Validators.required),
      valorTotal: new FormControl(null),
      valor: new FormControl(null, Validators.required),
      saldo: new FormControl(null),
    });

    this.formGroup.get("valorTotal").setValue(this.data.valor);
    this.formGroup.get("valor").setValue(this.data.valor);
    this.formGroup.get("saldo").setValue(this.data.valor);
    this.saldoEnCero = this.saldoCero(this.data.valor);
    // Para los botones del HTML (no se llama a funciones desde la plantilla).
    this.formGroup
      .get("saldo")
      .valueChanges.pipe(untilDestroyed(this))
      .subscribe((v) => (this.saldoEnCero = this.saldoCero(v)));

    this.formGroup
      .get("valor")
      .valueChanges.pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (this.formGroup.get("saldo").value < 0 && res > 0) {
          this.formGroup.get("valor").setValue(res * -1);
        } else {
        }
      });
  }

  getFormaPagos() {
    this.formaPagoService
      .onGetAllFormaPago(false)
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        // null = no se pudieron leer (#390): queda la lista que ya había (la del FormaPagoService).
        if (!res?.length) return;
        this.formaPagoList = res;
        this.selectedFormaPago = this.formaPagoList[0];
        this.setFormaPago(this.selectedFormaPago.descripcion);
      });
  }

  /** La moneda de la empresa (principal). */
  private monedaEmpresa(): Moneda | null {
    return this.monedaModulo.empresa$.value ?? elegirMonedaEmpresa(this.monedas);
  }

  /** Decimales de la moneda base (0 = entera, como el guaraní). */
  private decimalesBase(): number {
    return this.monedaBase ? this.monedasService.decimalesDeMoneda(this.monedaBase) : 0;
  }

  /**
   * Lo que falta cobrar, en la base. El resto que queda por debajo del redondeo de la moneda de alguna línea del cobro
   * (más `linea`, la que se está agregando) se da por cobrado: R$ 78,26 por 90.000 Gs. dejaba 1 Gs. (#843). Todas y no
   * solo la última: una línea en Gs. después de la de R$ no puede cobrar el medio guaraní que esa dejó.
   */
  private saldoBase(linea?: CobroDetalle): number {
    const saldo = this.data.valor - this.valorParcialPagado;
    const lineas = linea != null ? [...(this.cobroDetalleList ?? []), linea] : (this.cobroDetalleList ?? []);
    return lineas.some((l) => saldoTrasLinea(saldo, l.moneda, this.factorDeLinea(l)) === 0) ? 0 : saldo;
  }

  /** ¿El saldo (o cualquier diferencia) está cerrado? Sin decimales, solo el 0 de siempre. */
  private saldoCero(saldo: number = this.formGroup?.controls?.saldo?.value): boolean {
    return saldoCerrado(saldo, this.decimalesBase());
  }

  /**
   * Cuántas unidades de la moneda base vale 1 unidad de `moneda` (con `cambio` propio si la línea se guardó con
   * otro). Con base == empresa es el cambio de la moneda, como siempre; 1 para la moneda base. null = sin cotización.
   */
  private factorDe(moneda: Moneda | null | undefined, cambio?: number | null): number | null {
    if (moneda == null || this.monedaBase == null) return null;
    const m = cambio != null ? { id: moneda.id, cambio } : moneda;
    return factorABase(m, this.monedaBase, this.monedaEmpresa());
  }

  private factorDeLinea(item: CobroDetalle): number {
    return this.factorDe(item.moneda, item.cambio) ?? item.moneda?.cambio ?? 1;
  }

  /** Máscara del campo «valor»: entera con 0 decimales; financiera con decimales. */
  private actualizarOpciones(): void {
    const decimales = this.selectedMoneda ? this.monedasService.decimalesDeMoneda(this.selectedMoneda) : 0;
    this.optionsValor = decimales <= 0
      ? this.currencyOptionsGuarani
      : (decimales === this.currencyOptionsNoGuarani.precision
        ? this.currencyOptionsNoGuarani
        : { ...this.currencyOptionsNoGuarani, precision: decimales });
  }

  setPrecios() {
    this.monedasService.onGetAll(false)
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        // null = no se pudieron leer (#390): quedan las monedas y los cambios que ya había.
        if (res == null) return;
        this.monedas = this.conCotizacionDelDelivery(res);
        this.decimalesPorMoneda = (res || []).reduce((acc, m) => {
          if (m?.id != null) acc[m.id] = m.decimales ?? 0;
          return acc;
        }, {} as DecimalesPorMoneda);
        this.cambioRs = this.monedas.find(
          (m) => m.denominacion == "REAL"
        )?.cambio ?? null;
        this.cambioDs = this.monedas.find(
          (m) => m.denominacion == "DOLAR"
        )?.cambio ?? null;
        this.cambioArg = this.monedas.find(
          (m) => m.denominacion == "PESO ARG"
        )?.cambio ?? null;
        // La moneda base: la del PDV si es otra; si no, el guaraní de siempre.
        const idBase = this.data?.monedaBase?.id;
        this.monedaBase = idBase != null
          ? (this.monedas.find((m) => String(m.id) === String(idBase)) ?? this.data.monedaBase)
          : this.monedas.find((m) => m.denominacion == "GUARANI");
        this.esOtraMoneda = idBase != null;
        const fija = (d: string) => this.monedas.find((m) => m.denominacion == d);
        this.factorGs = this.factorDe(fija("GUARANI"));
        this.factorRs = this.factorDe(fija("REAL"));
        this.factorDs = this.factorDe(fija("DOLAR"));
        this.formGroup.controls.moneda.setValue(this.monedaBase?.id);
        if (this.esOtraMoneda) {
          // El campo «valor» se cargo antes de conocer la moneda base, con la mascara entera: 3,45 quedaba
          // en 3. Con la mascara de la base ya puesta se vuelve a cargar el saldo.
          this.selectedMoneda = this.monedaBase;
          this.actualizarOpciones();
          const saldoBase = redondearEnMoneda(this.saldoBase(), this.monedaBase);
          setTimeout(() => {
            this.formGroup.controls.valor.setValue(saldoBase);
            this.setFocusToValorInput();
          }, 0);
        }
        this.saldoEnCero = this.saldoCero();
      });
  }

  /**
   * Un delivery ya armado en la moneda del PDV se cobra con la cotización de su venta, no con la del día (#718): si
   * no, `cobro_detalle.cambio` y la caja descuadran contra la venta y la factura. La moneda del PDV de la lista se
   * reemplaza por una copia con ese cambio (inverso de `cotizacionEmpresa`); de ella salen el cambio y la cotización
   * de cada línea, los factores de las otras monedas, la factura y el crédito. Sin cotización en la venta (no se
   * convirtió), la lista queda tal cual: el cambio del día, como `contextoDelivery` en venta-touch.
   */
  private conCotizacionDelDelivery(monedas: Moneda[]): Moneda[] {
    const venta = this.data?.delivery?.venta;
    const idBase = this.data?.monedaBase?.id;
    const cotizacion = Number(venta?.cotizacion);
    if (idBase == null || venta?.monedaId == null || String(venta.monedaId) !== String(idBase)
      || !isFinite(cotizacion) || !(cotizacion > 0)) {
      return monedas;
    }
    const empresa = this.monedaModulo.empresa$.value ?? elegirMonedaEmpresa(monedas);
    const cambio = cotizacion * (empresa?.cambio > 0 ? +empresa.cambio : 1);
    return monedas.map((m) => (String(m?.id) === String(idBase) ? Object.assign(new Moneda(), m, { cambio }) : m));
  }

  // @HostListener("document:keyup", ["$event"]) onKeydownHandler(
  //   event: KeyboardEvent
  // ) {
  //   if (!this.isDialogOpen) {

  //   }

  // }

  onMonedaSearch(a?): void {
    let texto;
    a == null ? (texto = this.formGroup.get("moneda").value) : (texto = a);
    let filteredMonedas = this.monedas.filter((m) => {
      if (m.id == +texto || m.denominacion.match(/.*i.*/)) {
        return m;
      }
    });
    if (filteredMonedas.length == 1) {
      setTimeout(() => {
        this.formGroup.get("moneda").setValue(filteredMonedas[0].id);
        this.setFocusToValorInput();
        this.matMonedaTrigger.closePanel();
      }, 1000);
    }
  }

  displayMoneda(value?: number) {
    let res = value ? this.monedas?.find((_) => _.id === value) : undefined;
    this.selectedMoneda = res;
    this.actualizarOpciones();
    this.setFocusToValorInput();
    return res ? res.id + " - " + res.denominacion : undefined;
  }

  onMonedaAutoClosed() {
    this.autoMonedaInput.nativeElement.select();
  }

  onFormaPagoSearch() {
    let texto = this.formGroup.get("formaPago").value;
    let filteredFormaPago = this.formaPagoList.filter((m) => {
      if (m.id == +texto || m.descripcion.match(/.*i.*/)) {
        return m;
      }
    });
    if (filteredFormaPago.length == 1) {
      setTimeout(() => {
        this.formGroup.get("formaPago").setValue(filteredFormaPago[0].id);
        this.autoFormaPagoInput.nativeElement.select();
        this.matFormaPagoTrigger.closePanel();
      }, 1000);
    }
  }

  onFormaPagoAutoClosed() {
    this.autoFormaPagoInput.nativeElement.select();
    if (this.selectedFormaPago.descripcion == "CONVENIO") {
      this.onConvenioClick();
    }
  }

  displayFormaPago(value?: number) {
    let res = value
      ? this.formaPagoList?.find((_) => _.id === value)
      : undefined;
    this.selectedFormaPago = res;
    return res ? res?.id + " - " + res?.descripcion : undefined;
  }

  setMoneda(moneda, openDialog?) {
    this.selectedMoneda = this.monedas.find((m) => m.denominacion == moneda);
    this.formGroup.controls.moneda.setValue(this.selectedMoneda?.id);
    this.actualizarOpciones();
    // El dialogo de billetes es una calculadora de CONTEO de efectivo: con TARJETA seleccionada
    // no tiene nada que contar y solo estorba. La moneda se sigue seleccionando siempre (arriba
    // de este guard) — lo unico que se condiciona es abrir el dialogo.
    //
    // Los call sites que pasan `false` explicito (teclas F1/F2/F3 y el replay de delivery) no
    // entran aca y no cambian.
    if (openDialog == null) {
      openDialog = this.selectedFormaPago?.descripcion === "EFECTIVO";
    }
    this.setFocusToValorInput();
    if (openDialog == true) {
      this.isDialogOpen = true;
      this.matDialog
        .open(SeleccionarBilletesTouchComponent, {
          autoFocus: false,
          restoreFocus: false,
          data: {
            moneda: this.selectedMoneda,
            isVuelto: this.formGroup.controls.valor.value > 0 ? false : true,
            // El dialogo espera el saldo en la moneda de la empresa (lo divide por moneda.cambio). Con otra
            // moneda del PDV el saldo esta en esa moneda: se lleva a la de la empresa. Si no, el de siempre.
            valor: this.esOtraMoneda
              ? this.saldoBase() * (cotizacionEmpresa(this.monedaBase, this.monedaEmpresa()) ?? 1)
              : this.saldoBase(),
          },
          width: "60%",
        })
        .afterClosed()
        .pipe(untilDestroyed(this))
        .subscribe((res: SelectBilletesResponseData) => {
          if (res != null) {
            this.formGroup.controls.valor.setValue(res.valor);
            this.isVuelto = res.isVuelto;
            this.addCobroDetalle();
          }
          setTimeout(() => {
            this.setFocusToValorInput();
          }, 0);
          this.isDialogOpen = false;
        });
    }
  }

  setFormaPago(formaPago) {
    if (this.formaPagoList?.length > 0) {
      this.selectedFormaPago = this.formaPagoList.find(
        (fp) => fp.descripcion == formaPago
      );
      if (this.selectedFormaPago != null) {
        this.formGroup.controls.formaPago.setValue(this.selectedFormaPago.id);
      } else {
        this.notificacionSnackbar.openWarn("Forma de pago no válida");
      }
    }
  }

  onOtrasMonedasClick() { }

  onOtrasFormaPagoClick() { }

  openTecladoNumerico() {
    let ref = this.matDialog.open(TecladoNumericoComponent, {
      data: {
        numero: this.formGroup.get("valor").value,
        financial: this.monedasService.decimalesDeMoneda(this.selectedMoneda) > 0,
      },
    });
    ref
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          this.formGroup.get("valor").setValue(res);
        }
      });
  }

  addCobroDetalle(selectedValor?: number, selectedItem?: CobroDetalle) {
    if (selectedItem?.id == null && this.data?.delivery != null) {
      if (this.cobroDeliveryEnVuelo) return; // un segundo Enter duplicaría la línea
      if (this.data.delivery.cobroIncierto) {
        this.notificacionSnackbar.openWarn('Un cobro de este delivery quedó sin confirmar: cerrá y abrilo de nuevo desde la lista de deliverys.', 8);
        return;
      }
    }
    if (this.selectedFormaPago.descripcion == "CONVENIO") {
      this.onConvenioClick();
      return;
    }
    let valor =
      selectedValor != null ? selectedValor : this.formGroup.get("valor").value;
    // El campo puede traer texto (replay de un delivery, cambio de moneda) y redondearEnMoneda da NaN con un string (#841).
    if (valor != null) valor = Number(valor);
    let saldo = this.formGroup.get("saldo").value;
    if (this.saldoCero(saldo)) {
      return this.onFinalizar();
    }
    if (this.isDescuento) {
      // valor = (this.data.valor - this.valorParcialPagado);
      // El descuento va siempre en la moneda base (la del PDV; el guaraní de siempre).
      this.selectedMoneda = this.monedaBase ?? this.monedas.find(
        (m) => m.denominacion == "GUARANI"
      );
      this.actualizarOpciones();
    }
    if (valor < 0 && !this.isAumento) this.isVuelto = true;
    if (
      this.selectedFormaPago.descripcion == "TARJETA" &&
      (this.isVuelto || this.isDescuento)
    ) {
      this.selectedFormaPago = this.formaPagoList.find(
        (f) => f.descripcion == "EFECTIVO"
      );
    }
    // Si selectedItem ya trae id, esta llamada es un REPLAY de una línea ya persistida (por
    // ejemplo, al reabrir un delivery: ngOnInit reconstruye cobroDetalleList reinvocando
    // addCobroDetalle por cada línea que el cobro ya tenía guardada). El escaneo automático
    // solo tiene sentido para una línea nueva que el cajero está cargando ahora — dispararlo en
    // un replay abriría un diálogo modal por cada tarjeta ya cobrada en sesiones anteriores.
    const esLineaNueva = selectedItem?.id == null;
    // Una línea ya guardada (replay) no se bloquea: solo las nuevas.
    if (esLineaNueva && this.selectedFormaPago?.descripcion == "TARJETA" && this.bloqueaPorConfig("tarjeta")) {
      return;
    }
    // Una moneda sin cotización registraba el cobro con monto NaN (valor * null/undefined).
    // GUARANI tiene cambio 1: no pasa por acá. Un replay usa la cotización con la que se guardó
    // la línea, así una línea ya cobrada no desaparece. Sin return: el reset de abajo corre igual.
    const cambio =
      this.selectedMoneda?.cambio || (!esLineaNueva ? selectedItem?.cambio : null);
    // Cuánto vale 1 unidad de la moneda de la línea en la moneda base (con el cambio de la línea guardada si es un replay).
    const factor = this.factorDe(this.selectedMoneda ?? selectedItem?.moneda, cambio);
    const sinCotizacion = this.formGroup.valid && !this.saldoCero(saldo) && (!cambio || factor == null);
    if (sinCotizacion) {
      this.notificacionSnackbar.openWarn(
        `No hay cotización cargada para ${this.selectedMoneda?.denominacion || "la moneda seleccionada"}: no se puede registrar el cobro en esa moneda.`
      );
    }
    // Una línea sin monto corrompería el saldo: se avisa y se vuelve a cargar el saldo en el campo.
    const valorInvalido = !sinCotizacion && valor != null && !isFinite(valor);
    if (valorInvalido) {
      this.notificacionSnackbar.openWarn("El monto ingresado no es válido: no se registró el cobro.");
      if (factor) this.formGroup.controls.valor.setValue(this.saldoBase() / factor);
    }
    // Si esta línea abre el escaneo de la tarjeta, el foco es del diálogo: el campo «valor» lo
    // recupera `finEscaneoTarjeta` cuando el escaneo termina.
    let abrioEscaneo = false;
    if (this.formGroup.valid && !this.saldoCero(saldo) && !sinCotizacion && !valorInvalido) {
      let item = new CobroDetalle();
      if (selectedItem != null) Object.assign(item, selectedItem);
      item.formaPago = this.selectedFormaPago;
      item.moneda = this.selectedMoneda ?? item.moneda;
      item.cambio = cambio;
      // Con otra moneda del PDV el saldo pasa por cotizaciones con decimales: una linea nueva (el vuelto
      // sobre todo) se guarda redondeada a los decimales de su moneda, como se entrega. En la moneda de
      // la empresa queda exactamente como siempre.
      item.valor = this.esOtraMoneda && esLineaNueva ? redondearEnMoneda(valor, item.moneda) : valor;
      item.vuelto = this.isVuelto;
      item.descuento = this.isDescuento;
      item.aumento = this.isAumento;
      item.pago = !this.isVuelto && !this.isDescuento && !this.isAumento;
      const esDescuentoCliente = this.registrandoDescuentoCliente && item.descuento;
      const descuentoEnCurso = esDescuentoCliente ? this.descuentoClienteEnCurso : null;
      // Una línea de delivery se guarda al agregarla (antes de finalizar): ya lleva la cotización de su moneda.
      if (this.esOtraMoneda && esLineaNueva && this.data?.delivery != null) {
        const cotizacion = cotizacionEmpresa(item.moneda, this.monedaEmpresa());
        if (cotizacion != null) item.cotizacion = cotizacion;
      }
      this.valorParcialPagado += item.valor * factor;

      this.formGroup
        .get("valor")
        .setValue(
          this.saldoBase(item) /
          factor
        );
      this.formGroup.controls.saldo.setValue(
        this.saldoBase(item)
      );
      if (this.data?.delivery != null && item?.id == null) {
        item.cobro = this.data?.delivery?.venta?.cobro;
        // Lo pagado y el saldo ya se sumaron: si la línea no se registra se devuelven (#390)
        const pagadoAntes = this.valorParcialPagado - item.valor * factor;
        this.cobroDeliveryEnVuelo = true;
        this.ventaService
          .onSaveCobroDetalle(item.toInput(), false)
          .pipe(untilDestroyed(this))
          .subscribe({
            next: (cbRes) => {
              this.cobroDeliveryEnVuelo = false;
              if (cbRes != null) {
                item.id = cbRes.id;
                item.requiereRegistroTarjeta = esLineaNueva;
                this.cobroDetalleList.push(item);
                if (esDescuentoCliente) this.registrarLineaDescuentoCliente(item, descuentoEnCurso);
                if (esLineaNueva) this.escanearSiEsTarjeta(item);
              } else {
                // El filial responde vacío sin guardar nada (p. ej. ya hay un descuento en el cobro)
                this.cobroDeliveryNoRegistrado(true, pagadoAntes, factor, true);
              }
            },
            error: (err) => {
              this.cobroDeliveryEnVuelo = false;
              this.cobroDeliveryNoRegistrado(esRechazoDelServidor(err), pagadoAntes, factor);
            }
          });
      } else {
        // Una línea ya guardada de un delivery también se registra: su venta_tarjeta no existe hasta que el
        // delivery se concluye acá, y un delivery concluido no vuelve a este cobro. Antes se la daba por
        // registrada y el delivery cobraba con tarjeta sin terminal ni registro (#358). El escaneo sigue
        // solo para la línea nueva: la terminal de las guardadas se pide al finalizar.
        item.requiereRegistroTarjeta = esLineaNueva || this.data?.delivery != null;
        this.cobroDetalleList.push(item);
        if (esDescuentoCliente) this.registrarLineaDescuentoCliente(item, descuentoEnCurso);
        if (esLineaNueva) abrioEscaneo = this.escanearSiEsTarjeta(item);
      }
    }
    this.isVuelto = false;
    this.isDescuento = false;
    this.isAumento = false;
    this.setFormaPago(this.formaPagoList[0]?.descripcion);
    // ⚠️ No enfocar el cobro si se abrió el escaneo: este llamado le ganaba el foco al diálogo de
    // terminal, el lector escribía en «valor» y su Enter finalizaba la venta sin terminal.
    if (!abrioEscaneo) this.setFocusToValorInput();
  }

  /**
   * La línea del F9 del cliente quedó en el cobro (en un delivery, cuando el filial la guardó). Lo que sigue
   * (reabrir la factura o el convenio) corre después de que `addCobroDetalle` termine: saldo y foco ya puestos.
   */
  private registrarLineaDescuentoCliente(item: CobroDetalle, enCurso: { cliente: Cliente; alRegistrar?: () => void } | null): void {
    this.lineaDescuentoCliente = item;
    this.clienteDelDescuento = enCurso?.cliente ?? null;
    const alRegistrar = enCurso?.alRegistrar;
    if (alRegistrar != null) setTimeout(() => alRegistrar(), 0);
  }

  /** Se quitó la línea del descuento del cliente: el cobro vuelve al tope global. */
  private olvidarDescuentoCliente(): void {
    this.lineaDescuentoCliente = null;
    this.clienteDelDescuento = null;
    this.facturaAlCompletarPago = false;
  }

  setFocusToValorInput() {
    // Puede llamarse antes de que exista la vista (respuestas que llegan rápido) o ya cerrado el diálogo.
    if (this.valorInput?.nativeElement == null) return;
    this.valorInput.nativeElement.focus();
    setTimeout(() => {
      this.valorInput?.nativeElement?.select();
    }, 100);
  }

  /**
   * El escaneo de cada tarjeta ya pasó (o se pospuso) al agregarla — ver
   * {@link escanearSiEsTarjeta}. Acá solo se junta lo que cada línea ya tiene en memoria y se
   * cierra: nada de diálogos ni de llamadas al backend en este punto. La venta todavía no
   * existe, así que tampoco hay nada que podamos guardar del lado de tarjeta hasta que
   * venta-touch confirme el saveVenta.
   */
  onFinalizar(
    ventaCredito?: VentaCredito,
    itens?: VentaCreditoCuotaInput[],
    ticket?: boolean,
    desdeFactura = false
  ) {
    // Con una línea del delivery guardándose el saldo ya la cuenta: finalizar cerraría el delivery sin ella. Con
    // un cobro sin confirmar, cerrarlo podría dejarlo incompleto o cobrarlo dos veces (#390).
    if (this.cobroDeliveryEnVuelo) {
      return;
    }
    if (this.data?.delivery?.cobroIncierto) {
      this.notificacionSnackbar.openWarn('Un cobro de este delivery quedó sin confirmar: cerrá y abrilo de nuevo desde la lista de deliverys.', 8);
      return;
    }
    // Precio reservado para clientes (SPEC-PRECIO-RESERVADO-CLIENTE): solo por convenio o con factura a un cliente
    // habilitado. Misma regla que la filial: el cliente del convenio o, si no, el de la factura.
    const reservados = itemsBloqueados(this.data?.itemList, ventaCredito?.cliente?.id ?? this.selectedCliente?.id);
    if (reservados.length > 0) {
      this.notificacionSnackbar.openWarn(mensajeBloqueo(reservados), 8);
      return;
    }
    // Todos los caminos de cierre pasan por acá (Enter, F10, botón, saldo 0 en addCobroDetalle):
    // es el único lugar donde la regla no se puede saltear.
    if (this.hayTarjetaNueva() && this.bloqueaPorConfig("tarjeta")) {
      return;
    }
    // El convenio con el descuento del cliente es un cierre válido sin factura: ya lo validó `onConvenioClick` y lo
    // valida el filial.
    const cierreConvenio = ventaCredito != null
      && this.cobroDetalleList?.some((l) => !l.descuento && l.formaPago?.descripcion == "CONVENIO");
    // El descuento se pidió desde la factura con saldo pendiente: al cerrar se abre la factura, entre o no el
    // descuento en el tope global (se le prometió la factura al cajero).
    if (
      this.facturaAlCompletarPago && !cierreConvenio && ventaCredito == null && !desdeFactura && !this.facturado
      && this.lineaDescuentoCliente != null && this.cobroDetalleList?.includes(this.lineaDescuentoCliente)
    ) {
      this.facturaAlCompletarPago = false;
      this.onFactura();
      return;
    }
    if (!cierreConvenio && this.descuentoClienteSinFactura()) {
      this.notificacionSnackbar.openWarn("Emita la factura (F12) o quite el descuento del cliente.", 6);
      setTimeout(() => this.setFocusToValorInput(), 0);
      return;
    }
    if (this.ventaTarjetaHabilitada && this.terminalObligatoria) {
      const sinTerminal = lineasTarjetaSinTerminal(this.cobroDetalleList);
      if (sinTerminal.length > 0) {
        const cd = sinTerminal[0];
        this.notificacionSnackbar.notification$.next({
          color: NotificacionColor.warn,
          texto: `Falta elegir la terminal de la tarjeta de ${Number(cd.valor).toLocaleString('es-PY')} `
            + `${cd.moneda?.simbolo || 'Gs.'}. Escaneá el código de la terminal para poder cerrar la venta.`,
          duracion: 5,
        });
        this.escanearTarjeta(cd);
        return;
      }
    }
    const tarjetaPagos: TarjetaPago[] = this.ventaTarjetaHabilitada
      ? this.cobroDetalleList
          // `requiereRegistroTarjeta` y no solo el predicado: la marca la pone addCobroDetalle (las
          // líneas nuevas, y todas las de un delivery, que todavía no tienen venta_tarjeta: #358).
          .filter(cd => esCobroTarjetaRegistrable(cd) && cd.requiereRegistroTarjeta)
          .map(cd => ({
            terminalPosId: cd.terminalPos?.id ?? null,
            proveedorServicioId: cd.terminalPos?.proveedorServicio?.id ?? null,
            monto: cd.valor,
            monedaId: cd.moneda?.id ?? null,
            monedaSimbolo: cd.moneda?.simbolo ?? undefined,
            monedaDecimales: cd.moneda?.decimales ?? undefined,
            terminalDescripcion: cd.terminalPos
              ? [cd.terminalPos.descripcion, cd.terminalPos.codigo].filter(Boolean).join(' - ')
              : undefined,
            datosCupon: cd.datosCupon,
          }))
      : [];
    this.cerrarConRespuesta(ventaCredito, itens, ticket, tarjetaPagos);
  }

  /**
   * Pega el cupon a la linea. El identificador viaja en el propio CobroDetalleInput de ESTA linea
   * (toInput() ya lo manda), asi que el vinculo cobro<->cupon queda grabado con el saveVenta,
   * exacto y sin que nadie tenga que adivinarlo despues.
   *
   * Esto es lo que cierra el caso de dos tarjetas del MISMO monto en una venta: el backend no
   * puede desempatarlas por monto, pero aca sabemos con certeza sobre que linea se escaneo,
   * porque el dialogo se abrio parado en ella.
   */
  private aplicarCupon(item: CobroDetalle, datosCupon: DatosCupon): void {
    item.datosCupon = datosCupon;
    item.identificadorTransaccion = datosCupon.identificadorTransaccion;
  }

  /**
   * Mismo dialogo y mismo texto que el completar desde la lista, para que la regla se comporte
   * igual por las dos puertas.
   *
   * "Escanear otro" NO aplica el cupon y vuelve a abrir la lectura sobre la misma linea: el
   * cajero rehace el escaneo sin perder la terminal ya elegida. Cancelar ahi deja la linea
   * pendiente, que es el mismo camino que "Registrar mas tarde".
   */
  private confirmarDiferenciaCupon(
    item: CobroDetalle,
    datosCupon: DatosCupon,
    avisos: string[]
  ): void {
    const opciones: ConfirmarOpciones = {
      titulo: 'El cupón no coincide con este cobro',
      mensaje:
        `Este cobro es de ${Number(item.valor).toLocaleString('es-PY')} ` +
        `${item.moneda?.simbolo || 'Gs.'} en ` +
        `${[item.terminalPos?.descripcion, item.terminalPos?.codigo].filter(Boolean).join(' - ') || 'esta terminal'}, ` +
        `pero ${avisos.join(' y ')}. ¿Es el cupón correcto?`,
      si: 'Registrar igual',
      no: 'Escanear otro',
    };

    this.isDialogOpen = true;
    this.dialog
      .confirmar({ ...opciones, ancho: '520px' })
      .pipe(untilDestroyed(this))
      .subscribe((confirmado) => {
        if (!confirmado) {
          // "Escanear otro": escanearTarjeta vuelve a poner la guarda, no hay ventana sin ella.
          this.escanearTarjeta(item);
          return;
        }
        this.aplicarCupon(item, datosCupon);
        this.finEscaneoTarjeta();
        this.notificacionSnackbar.notification$.next({
          color: NotificacionColor.warn,
          texto: `Registrado con diferencia: ${avisos.join(' y ')}.`,
          duracion: 6,
        });
      });
  }

  /**
   * Dispara el escaneo apenas se agrega una línea TARJETA — no al finalizar. Es lo que permite
   * mostrar el estado por línea (pendiente / registrada) en la tabla y ofrecer el ícono de QR
   * para reabrir. Si el flujo está deshabilitado, TARJETA queda como forma de pago normal.
   */
  private escanearSiEsTarjeta(item: CobroDetalle): boolean {
    if (!this.ventaTarjetaHabilitada) return false;
    if (!esCobroTarjetaRegistrable(item)) return false;
    this.escanearTarjeta(item);
    return true;
  }

  /**
   * Cierra el escaneo de tarjeta: vuelve a activar los atajos del cobro y le devuelve el foco al
   * campo «valor». Se llama donde el escaneo TERMINA de verdad: sin terminal, más tarde, cupón no
   * usable, cupón aplicado o diferencia confirmada. NO antes de `procesarCupon`: ese consulta el
   * duplicado por red y puede abrir la confirmación de diferencia, y en ese intervalo un Enter
   * finalizaba la venta con el cupón sin aplicar (auditoría del diff, 2026-09-28).
   */
  private finEscaneoTarjeta(): void {
    this.isDialogOpen = false;
    this.setFocusToValorInput();
  }

  /**
   * Elegir la terminal y, opcionalmente, leer el cupón — todo en memoria, sin tocar el backend.
   * Se puede volver a llamar para la misma línea (ícono QR de la tabla) tantas veces como haga
   * falta antes de Finalizar: siempre reemplaza lo que la línea ya tenía.
   */
  escanearTarjeta(item: CobroDetalle): void {
    // Con el flujo deshabilitado no hay terminal ni cupón que pedir, venga de donde venga la llamada.
    if (!this.ventaTarjetaHabilitada) return;
    // Mientras dure el escaneo, los atajos del cobro (Enter/F10 = finalizar, F12, F4/F5, ...) quedan
    // apagados. Sin esto, un Enter del lector que caía fuera del diálogo cerraba la venta.
    this.isDialogOpen = true;
    this.matDialog.open(ScanTerminalPosDialogComponent, {
      width: '380px',
      disableClose: true,
      data: {
        terminalPos: item.terminalPos,
        // Para poder reconocer un cupón en el mismo input: el formato del proveedor de esta línea
        // se prueba primero, y los importes se escalan con los decimales de cada moneda.
        proveedorServicioId: item.terminalPos?.proveedorServicio?.id,
        decimalesPorMoneda: this.decimalesPorMoneda,
        // Para que el diálogo pueda rechazar ahí mismo un cupón ya usado, en vez de cerrarse y
        // dejar una línea pendiente que el cajero no pidió.
        sucursalId: Number(this.mainService.sucursalActual?.id),
      }
    }).afterClosed().pipe(untilDestroyed(this)).subscribe((result: ScanTerminalPosResult) => {
      if (!result?.terminalPos) { // canceló la selección de terminal: la línea queda como estaba
        this.finEscaneoTarjeta();
        return;
      }
      item.terminalPos = result.terminalPos;

      // El cajero escaneó directamente el cupón y la terminal se resolvió sola --por la serie que
      // el propio cupón imprime--. El segundo diálogo no tiene nada que preguntar.
      if (result.datosCupon) {
        // La guarda sigue puesta: procesarCupon consulta el duplicado por red y puede abrir la
        // confirmación de diferencia. Él mismo la apaga cuando termina (finEscaneoTarjeta).
        this.procesarCupon(item, result.datosCupon);
        return;
      }

      const data: EscanearCuponDialogData = {
        terminalDescripcion: [result.terminalPos.descripcion, result.terminalPos.codigo].filter(Boolean).join(' - '),
        proveedorServicioId: result.terminalPos.proveedorServicio?.id,
        // De acá sale qué camino se le ofrece al cajero y cuál se le cierra. Si viene null, el
        // diálogo bloquea con el motivo: sin formato no hay forma de leer el cupón.
        formatoTerminalPos: result.terminalPos.formatoTerminalPos,
        monto: item.valor,
        // La moneda del COBRO, no la de la terminal: el monto que se muestra es el de esta línea.
        monedaCobroId: item.moneda?.id,
        monedaSimbolo: item.moneda?.simbolo,
        monedaTerminalId: result.terminalPos.moneda?.id,
        monedaTerminalSimbolo: result.terminalPos.moneda?.simbolo,
        decimalesPorMoneda: this.decimalesPorMoneda,
        sucursalId: Number(this.mainService.sucursalActual?.id),
        // Para la captura por foto: el token cuelga de la caja abierta, y el usuario queda
        // registrado para saber quien la pidio.
        cajaId: this.cajaService.selectedCaja?.id,
        usuarioId: this.mainService.usuarioActual?.id,
        // Con la terminal, el filial sabe que formato aplicar y devuelve los campos ya separados
        // en vez de texto crudo. Sin ella la captura sigue andando, solo que como lupa.
        terminalPosId: result.terminalPos.id,
        // La configuracion por aparato: si en ESTA caja se puede tipear el cupon a mano. Sin esto
        // la perilla del ABM no tendria ningun lector, que es el defecto que este mismo modulo ya
        // arrastro con `datos_extra`.
        cargaManualPermitida: result.terminalPos.cargaManualPermitida,
      };
      this.matDialog.open(EscanearCuponDialogComponent, { data, disableClose: false })
        .afterClosed()
        .pipe(untilDestroyed(this))
        .subscribe((datosCupon) => {
          if (!datosCupon) {
            this.finEscaneoTarjeta();
            // Pospuesto al reabrir: si la línea YA tenía un cupón bueno de un escaneo anterior,
            // no se pisa. "Más tarde" significa "no tengo nada nuevo que darte ahora", no
            // "olvidate lo que ya habías leído".
            this.notificacionSnackbar.notification$.next({
              color: NotificacionColor.warn,
              texto: 'Queda pendiente de registrar. Podés volver a escanearlo desde el ícono de QR en la lista.',
              duracion: 5,
            });
            return;
          }
          this.procesarCupon(item, datosCupon);
        });
    });
  }

  /**
   * Aplica un cupón ya leído a la línea, avisando si no coincide con el cobro.
   *
   * Está aparte porque ahora hay DOS puertas: el diálogo de lectura de siempre, y el input único
   * del primer diálogo cuando el cajero escanea el cupón directamente y la terminal se resuelve
   * sola por la serie. Las dos tienen que comportarse igual — una diferencia acá sería que la
   * misma regla valga o no según por dónde entró el cupón.
   */
  private procesarCupon(item: CobroDetalle, datosCupon: DatosCupon): void {
    // ⚠️ EL DUPLICADO SE PREGUNTA ACA, ANTES DE APLICAR EL CUPON A LA LINEA.
    //
    // El backend lo vuelve a chequear al guardar y esa es la validacion que manda, pero enterarse
    // recien ahi es tarde: medido el 2026-09-16, la venta se guardaba CONCLUIDA igual, su
    // venta_tarjeta quedaba PENDIENTE sin datos, y el cajero veia "Algo salio mal" con la pantalla
    // vaciandose -- que se lee como "la venta no se hizo". Un cajero que rehace la venta ahi le
    // cobra dos veces al cliente.
    //
    // Va en `procesarCupon` y no en el dialogo de lectura porque este es el unico punto por el que
    // pasan las DOS puertas: el dialogo de siempre y el input del primer dialogo cuando la terminal
    // se resuelve sola desde el cupon. Por esa segunda puerta el adelanto no corria.
    // Si el diálogo ya preguntó, no se vuelve a preguntar: sería un viaje de ida y vuelta por
    // cobro para confirmar lo mismo. El chequeo se queda igual para cualquier puerta que NO haya
    // preguntado -- que es la garantía de que la regla no se puede saltear agregando una puerta
    // nueva, justamente el hueco que este código tenía.
    //
    // Antes que todo, incluso que el atajo `verificado`: el backend solo ve cupones ya guardados,
    // y el mismo cupón en dos líneas de este cobro pasaba las dos veces (#625, venta 81509 de
    // Itaipú). No se aplica: si la línea tenía un cupón bueno de antes, se conserva.
    if (lineaConMismoCupon(this.cobroDetalleList, item, datosCupon)) {
      this.avisarCuponNoUsable('Ese cupón ya está cargado en otra línea de este cobro.');
      this.finEscaneoTarjeta();
      return;
    }
    if (datosCupon.verificado) { this.evaluarCupon(item, datosCupon); return; }

    this.ventaTarjetaService
      .onMotivoCuponNoUsable(
        datosCupon.qrCrudo,
        datosCupon.identificadorTransaccion,
        Number(this.mainService.sucursalActual?.id),
        datosCupon.codigoAutorizacion,
        item.terminalPos?.id != null ? Number(item.terminalPos.id) : undefined
      )
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (motivo) => {
          if (motivo) {
            this.avisarCuponNoUsable(motivo);
            this.finEscaneoTarjeta();
            return;   // la linea queda PENDIENTE: el cupon no se aplica
          }
          this.evaluarCupon(item, datosCupon);
        },
        // Un fallo de red no puede bloquear el cobro: el backend valida igual al guardar.
        error: () => this.evaluarCupon(item, datosCupon),
      });
  }

  /** El cupon no se puede usar. Es un diagnostico, no un "algo salio mal". */
  private avisarCuponNoUsable(motivo: string): void {
    this.notificacionSnackbar.notification$.next({
      color: NotificacionColor.danger,
      texto: motivo + ' Escaneá el cupón que corresponde a este cobro.',
      duracion: 10,
    });
  }

  private evaluarCupon(item: CobroDetalle, datosCupon: DatosCupon): void {
    const avisos: string[] = [];
    // `item.valor` esta tipado como number pero viene del formulario, donde es un string
    // ("50.00"). Un `!==` entre 50 y "50.00" es siempre verdadero, asi que el aviso saltaba
    // en TODOS los escaneos, incluso con montos identicos — y un aviso que sale siempre deja
    // de leerse, que es peor que no tenerlo: cuando el cupon difiera de verdad, el cajero ya
    // lo va a estar ignorando. Se compara el numero, no la representacion.
    const valorCobrado = Number(item.valor);
    if (datosCupon.monto != null && Number.isFinite(valorCobrado) && datosCupon.monto !== valorCobrado) {
      avisos.push(`el cupón dice ${datosCupon.monto.toLocaleString('es-PY')} y se cobró ${valorCobrado.toLocaleString('es-PY')}`);
    }
    if (cuponVencido(datosCupon.fecha)) {
      // "el cupón" explícito: el mensaje arranca con "Este cobro es de X en Y, pero ..." y sin
      // sujeto se lee como que el COBRO tiene 24 horas. El otro aviso de la lista ya nombra al
      // cupón ("el cupón dice X y se cobró Y"), así que los dos quedan parejos.
      avisos.push(`el cupón tiene más de ${HORAS_ANTIGUEDAD_MAXIMA} horas`);
    }

    // Una diferencia se CONFIRMA, no se avisa. Es lo que ya hace el completar desde la
    // lista (RegistrarVentaTarjetaDialogComponent) y lo que pide el manual §8.3: el caso
    // mas comun es que el cajero tenga dos cupones parecidos en la mano y haya escaneado el
    // que no era. Un snackbar de 6 segundos no lo hace mirar; un dialogo si.
    //
    // Aca es mas barato que en la lista: el cupon todavia vive en memoria y la venta no
    // existe, asi que "Escanear otro" no tiene nada que deshacer.
    if (avisos.length) {
      this.confirmarDiferenciaCupon(item, datosCupon, avisos);
      return;
    }

    this.aplicarCupon(item, datosCupon);
    this.notificacionSnackbar.notification$.next(
      { color: NotificacionColor.success, texto: 'Cupón leído correctamente.', duracion: 2 }
    );
    this.finEscaneoTarjeta();
  }

  private cerrarConRespuesta(
    ventaCredito?: VentaCredito,
    itens?: VentaCreditoCuotaInput[],
    ticket?: boolean,
    tarjetaPagos: TarjetaPago[] = []
  ) {
    const response: PagoResponseData = {
      cobroDetalleList: this.cobroDetalleList,
      facturado: this.facturado,
      ventaCredito,
      itens,
      ticket,
      cliente: this.selectedCliente,
      tarjetaPagos,
      facturaLegalId: this.facturaLegalId,
      facturaImpresionPendiente: this.facturaImpresionPendiente,
    };
    this.dialogRef.close(response);
  }

  onDeleteItem(item: CobroDetalle, i) {
    // Con una línea del delivery en vuelo, revertirla pisaría el efecto del borrado (#390)
    if (this.data?.delivery != null && (this.cobroDeliveryEnVuelo || this.data.delivery.cobroIncierto)) {
      return;
    }
    if (item.id != null) {
      //quiere decir que esta guardado en la base de datos
      this.ventaService
        .onDeleteCobroDetalle(item.id, item.sucursalId, false)
        .subscribe((res) => {
          if (res) {
            // borrado con exito
            this.valorParcialPagado -= item.valor * this.factorDeLinea(item);
            this.cobroDetalleList.splice(i, 1);
            this.formGroup.controls.saldo.setValue(
              this.saldoBase()
            );
            this.formGroup.controls.valor.setValue(
              this.saldoBase() /
              this.factorDe(this.selectedMoneda)
            );
            if (item === this.lineaDescuentoCliente) this.olvidarDescuentoCliente();
            this.setFocusToValorInput();
          }
        });
    } else {
      this.valorParcialPagado -= item.valor * this.factorDeLinea(item);
      this.cobroDetalleList.splice(i, 1);
      this.formGroup.controls.saldo.setValue(
        this.saldoBase()
      );
      this.formGroup.controls.valor.setValue(
        this.saldoBase() / this.factorDe(this.selectedMoneda)
      );
      if (item === this.lineaDescuentoCliente) this.olvidarDescuentoCliente();
      this.setFocusToValorInput();
    }
  }

  /**
   * El tope del cliente solo vale con su factura («el cobro sin factura sigue con el tope global»). Si la línea del
   * descuento del cliente sigue en el cobro, no se facturó, y el descuento no entra en el tope global (misma cuenta
   * que el F9 sin cliente), el cobro no se puede cerrar como ticket.
   */
  private descuentoClienteSinFactura(): boolean {
    if (this.lineaDescuentoCliente == null || this.facturado) return false;
    if (!this.cobroDetalleList?.includes(this.lineaDescuentoCliente)) return false;
    const descontado = this.esOtraMoneda
      ? descuentosRegistradosGs(this.cobroDetalleList, (l) => this.factorDeLinea(l))
      : descuentosRegistradosGs(this.cobroDetalleList);
    return !descuentoPermitido(descontado, this.data.valor, this.configCobro);
  }

  private avisoDescuentoPrecargado = false;

  /**
   * Los descuentos por producto que trae la venta cuentan para el tope del descuento, pero ya están en el
   * precio: no se bloquea el cobro, se avisa una vez. La configuración y la línea precargada llegan en
   * cualquier orden, por eso se llama desde los dos lados.
   */
  private avisarDescuentoPrecargadoSobreTope(): void {
    if (this.avisoDescuentoPrecargado || !(this.data?.descuento > 0)) return;
    const tope = topeDescuento(this.data.valor, this.configCobro);
    const precargado = this.cobroDetalleList.some((l) => l.descuento) ? this.data.descuento : 0;
    if (tope != null && precargado > tope) {
      this.avisoDescuentoPrecargado = true;
      this.notificacionSnackbar.openWarn(
        `Los descuentos por producto de esta venta ya superan el tope del descuento. ${mensajeTopeDescuento(this.configCobro)}`, 8);
    }
  }

  /**
   * F9. Con `cliente` (pedido desde la factura o el convenio) el tope es el propio del cliente si lo tiene (> 0),
   * que reemplaza al global; sin cliente, el de Configuración › Cobro en PDV. `alRegistrar` corre solo si la línea
   * del cliente quedó registrada; `alCancelar`, si el descuento no se registra (diálogo cancelado o tope agotado).
   */
  onDescuento(cliente?: Cliente, alRegistrar?: () => void, alCancelar?: () => void) {
    // Con CONVENIO elegido el descuento no se registraba (addCobroDetalle abre el convenio) y la marca quedaba
    // puesta: el siguiente Enter guardaba el pago como descuento.
    if (this.selectedFormaPago?.descripcion == "CONVENIO") {
      this.notificacionSnackbar.openWarn("No se puede aplicar descuento a una venta por convenio.", 5);
      return;
    }
    if (this.cobroDetalleList.some(item => item.descuento)) {
      this.notificacionSnackbar.openWarn("Ya se aplicó un descuento a esta venta.");
      return;
    }
    // Con el cliente en un delivery la base es la suma de los ítems, sin el envío: la misma que usan la factura y el
    // filial. El F9 sin cliente sigue como siempre (con el envío).
    let total = cliente != null && this.data?.delivery != null ? this.data.valor - this.envioDelivery : this.data.valor;
    // Tope de Configuración › Cobro en PDV, menos los descuentos que el cobro ya tiene (en la moneda base).
    const topeTotal = topeDescuento(total, this.configCobro, cliente);
    const yaDescontado = this.esOtraMoneda
      ? descuentosRegistradosGs(this.cobroDetalleList, (l) => this.factorDeLinea(l))
      : descuentosRegistradosGs(this.cobroDetalleList);
    if (topeTotal != null && topeTotal - yaDescontado <= 0) {
      this.notificacionSnackbar.openWarn(mensajeTopeDescuento(this.configCobro, cliente), 5);
      alCancelar?.();
      return;
    }
    this.isDialogOpen = true;
    let saldo = this.formGroup?.controls?.saldo?.value;

    let data: DescuentoDialogData = {
      valorTotal: total,
      // Cuántas unidades de la moneda base vale 1 R$ / 1 US$ (con base == empresa, su cambio de siempre).
      cambioDs: this.factorDs,
      cambioRs: this.factorRs,
      monedaBase: this.esOtraMoneda ? this.monedaBase : undefined,
      saldo: saldo,
      tope: topeTotal != null ? topeTotal - yaDescontado : null,
      mensajeTope: mensajeTopeDescuento(this.configCobro, cliente),
    };
    this.matDialog
      .open(DescuentoDialogComponent, {
        data: data,
      })
      .afterClosed()
      .subscribe((res) => {
        this.isDialogOpen = false;
        if (res > 0) {
          this.isAumento = false;
          this.isVuelto = false;
          this.isDescuento = true;
          this.formGroup.controls.valor.setValue(res);
          this.registrandoDescuentoCliente = cliente != null;
          this.descuentoClienteEnCurso = cliente != null ? { cliente, alRegistrar } : null;
          try {
            this.addCobroDetalle(res);
          } finally {
            this.registrandoDescuentoCliente = false;
            this.descuentoClienteEnCurso = null;
          }
        } else {
          alCancelar?.();
        }
      });
  }

  /**
   * Botón «Aumento (F8)» y tecla F8: el mismo tope (#546). Se mide lo que se va a registrar, que es
   * «valor» (el cajero lo puede editar, no tiene por qué ser el saldo), pasado a guaraníes, más los
   * aumentos que el cobro ya tiene.
   */
  onAumento() {
    let valor = this.formGroup.controls.valor.value;
    if (valor < 0) {
      // En la moneda base. Con base == empresa son los guaraníes de siempre.
      const aumentoGs = this.esOtraMoneda
        ? -valor * (this.factorDe(this.selectedMoneda) || 1) +
          this.cobroDetalleList.filter((l) => l.aumento).reduce((suma, l) => suma + Math.abs((l.valor ?? 0) * this.factorDeLinea(l)), 0)
        : -valor * (this.selectedMoneda?.cambio || 1) + aumentosRegistradosGs(this.cobroDetalleList);
      if (!aumentoPermitido(aumentoGs, this.data.valor, this.configCobro)) {
        this.notificacionSnackbar.openWarn(mensajeTopeAumento(this.configCobro), 5);
        return;
      }
      this.isAumento = true;
      this.isVuelto = false;
      this.isDescuento = false;
      this.addCobroDetalle();
      // addCobroDetalle puede salir sin registrar (delivery en vuelo, convenio, config de tarjeta): la
      // marca no puede quedar puesta, o el próximo Enter registraría un aumento sin pasar por el tope.
      this.isAumento = false;
    }
  }

  onTicket() { }

  onPresupuesto() { }

  private configNoCargo(cual: "tarjeta" | "factura"): void {
    if (cual === "tarjeta") {
      this.ventaTarjetaHabilitada = false;
      this.configTarjeta = "fallo";
    } else {
      this.finalizarConFacturaHabilitado = false;
      this.configFactura = "fallo";
    }
    // Aviso inmediato solo para tarjeta (filial). La de factura va al central: sin internet fallaría en
    // cada cobro; avisa recién si el cajero toca F12.
    if (cual === "tarjeta") this.bloqueaPorConfig(cual);
  }

  /**
   * Líneas TARJETA que este cobro va a registrar en venta_tarjeta: misma marca y mismo predicado que
   * `onFinalizar`. Un aumento con TARJETA no se registra, así que tampoco bloquea. Las de un delivery
   * cuentan aunque ya estén guardadas (#358): sin la config no se pueden registrar.
   */
  private hayTarjetaNueva(): boolean {
    return this.cobroDetalleList?.some(
      (cd) => esCobroTarjetaRegistrable(cd) && cd.requiereRegistroTarjeta
    ) === true;
  }

  /** true (y avisa) si esa config no está confirmada: todavía cargando o no respondió. */
  private bloqueaPorConfig(cual: "tarjeta" | "factura"): boolean {
    const estado = cual === "tarjeta" ? this.configTarjeta : this.configFactura;
    if (estado === "ok") return false;
    const que = cual === "tarjeta" ? "cobro con tarjeta" : "factura con venta";
    this.notificacionSnackbar.openWarn(
      estado === "cargando"
        ? `Cargando la configuración de ${que}: esperá un momento.`
        : `No se pudo cargar la configuración de ${que}: cerrá y volvé a abrir el cobro para reintentar.`,
      4
    );
    return true;
  }

  onFactura() {
    if (this.isDialogOpen) {
      // Evita abrir dos veces el diálogo de factura si el cajero toca el
      // botón repetidas veces antes de que se registre el primer click.
      return;
    }
    if (this.bloqueaPorConfig("factura")) return;
    // La factura ligada termina en onFinalizar: si ese cierre se fuera a bloquear, la factura quedaría
    // emitida sin venta. Se frena antes de emitirla.
    if (this.hayTarjetaNueva() && this.bloqueaPorConfig("tarjeta")) return;
    // Factura ligada con saldo pendiente: se abre igual, pero solo para elegir el cliente y pedir su
    // descuento (F9); no emite hasta completar el pago.
    const puedeEmitir = !(this.finalizarConFacturaHabilitado && !this.saldoCero());
    this.isDialogOpen = true;
    let venta = new Venta();
    let descuento = 0;
    // Solo el descuento del cobro (F9), sin la línea precargada de los descuentos por producto. En un delivery,
    // solo la línea del descuento del cliente: las guardadas que se reabren no se pidieron con su tope.
    let descuentoCobro = 0;
    const esDelivery = this.data?.delivery != null;
    const empresa = this.monedaEmpresa();
    this.cobroDetalleList?.forEach((c) => {
      // Guaraníes de siempre; con otra moneda del PDV, en la moneda de la empresa (la factura va en ella).
      const unidad = this.esOtraMoneda ? (cotizacionEmpresa(c.moneda, empresa) ?? 0) : c.moneda.cambio;
      if (c.descuento) {
        descuento += c.valor * unidad;
        const delCobro = esDelivery ? c === this.lineaDescuentoCliente : c !== this.lineaDescuentoPrecargada;
        if (delCobro) descuentoCobro += c.valor * unidad;
      }
      if (c.aumento) {
        descuento -= c.valor * unidad;
      }
    });
    // Sin descuento del cobro la clave no viaja: un filial sin el campo rechazaría la factura.
    const conDescuentoCobro = descuentoCobro > 0 ? { descuentoCobro } : {};
    venta.totalGs = this.formGroup.get("valorTotal").value;
    // Con el id de la venta del delivery el filial no emite otra si PARA ENTREGA ya la facturó (#221)
    venta.id = this.data?.delivery?.venta?.id;
    if (!this.esOtraMoneda) {
      this.abrirDialogoFactura(venta, this.data.itemList, descuento, { puedeEmitir, ...conDescuentoCobro });
      return;
    }
    // Otra moneda del PDV: totales y precios llevados a la moneda de la empresa, y la factura en la moneda de
    // facturación de la filial (si no hay, la del PDV).
    const cotBase = cotizacionEmpresa(this.monedaBase, empresa);
    if (cotBase == null) {
      this.isDialogOpen = false;
      this.notificacionSnackbar.openWarn("La moneda del PDV no tiene cotización cargada: no se puede facturar.", 6);
      return;
    }
    venta.totalGs = redondearEnMoneda(venta.totalGs * cotBase, empresa);
    const items = (this.data.itemList || []).map((original) => {
      const copia = Object.assign(new VentaItem(), original);
      copia.precio = redondearEnMoneda(+original.precio * cotBase, empresa);
      return copia;
    });
    this.monedasService
      .onGetMonedaDeFacturacion()
      .pipe(take(1), catchError(() => of(null)), untilDestroyed(this))
      .subscribe((monedaFactura) => {
        const completa = (m: Moneda) => this.monedas.find((x) => String(x.id) === String(m?.id)) ?? m;
        const moneda = completa(monedaFactura ?? this.monedaBase);
        const tipoCambio = cotizacionEmpresa(moneda, empresa);
        this.abrirDialogoFactura(
          venta, items, descuento,
          {
            puedeEmitir,
            ...conDescuentoCobro,
            ...(tipoCambio != null && tipoCambio !== 1 ? { monedaFacturacion: moneda, tipoCambioFacturacion: tipoCambio } : {}),
          }
        );
      });
  }

  private abrirDialogoFactura(venta: Venta, itemList: VentaItem[], descuento: number, extra: object): void {
    this.matDialog
      .open(AddFacturaLegalDialogComponent, {
        data: {
          venta,
          ventaItemList: itemList,
          descuento,
          ligarAVenta: this.finalizarConFacturaHabilitado,
          // El cobro de créditos (isCredito) no vincula la factura a una venta: ahí se imprime al guardarla
          imprimirAlVincular: this.finalizarConFacturaHabilitado && !this.isCredito,
          // F9 en la factura vuelve acá con el cliente elegido para aplicar el descuento con su tope.
          permitirDescuento: true,
          clientePrecargado: this.selectedCliente,
          ...extra,
        },
        width: "100%",
        height: "80vh",
      })
      .afterClosed()
      .subscribe((res) => {
        if (res?.pedirDescuento) {
          this.isDialogOpen = false;
          this.selectedCliente = res.cliente;
          this.pedirDescuentoDelCliente(res.cliente);
          return;
        }
        if (res) {
          this.facturado = res?.facturado;
          this.selectedCliente = res?.cliente;
          this.facturaLegalId = res?.facturaLegalId;
          this.facturaImpresionPendiente = res?.impresionPendiente === true;
        }
        this.isDialogOpen = false;
        if (res?.facturado && this.finalizarConFacturaHabilitado) {
          this.onFinalizar(undefined, undefined, undefined, true);
          return;
        }
        setTimeout(() => {
          this.setFocusToValorInput();
        }, 0);
      });
  }

  /**
   * F9 desde la factura. El descuento cambia el total que cobra la tarjeta: con una tarjeta ya cargada no se
   * aplica. Y uno solo por cobro: si ya hay uno (F9 o el de los descuentos por producto), hay que quitarlo.
   */
  private pedirDescuentoDelCliente(cliente: Cliente): void {
    if (this.cobroDetalleList?.some((l) => !l.descuento && l.formaPago?.descripcion == "TARJETA")) {
      this.notificacionSnackbar.openWarn("Hay un pago con tarjeta: aplique el descuento antes de pasar la tarjeta.");
      setTimeout(() => this.setFocusToValorInput(), 0);
      return;
    }
    if (this.cobroDetalleList?.some((l) => l.descuento)) {
      this.notificacionSnackbar.openWarn("Ya hay un descuento en este cobro; quítelo para aplicar el del cliente.");
      setTimeout(() => this.setFocusToValorInput(), 0);
      return;
    }
    this.onDescuento(cliente, () => this.reabrirFacturaTrasDescuento());
  }

  /**
   * El descuento del cliente pedido desde la factura quedó registrado: se vuelve a la factura para emitir y cerrar.
   * Con la factura ligada y saldo pendiente no podría emitir: se avisa y se abre sola en el cierre (`onFinalizar`).
   */
  private reabrirFacturaTrasDescuento(): void {
    if (this.finalizarConFacturaHabilitado && !this.saldoCero()) {
      this.facturaAlCompletarPago = true;
      this.notificacionSnackbar.openWarn("Complete el pago: al cerrar (Enter) se abre la factura.", 6);
      setTimeout(() => this.setFocusToValorInput(), 0);
      return;
    }
    this.onFactura();
  }

  /**
   * «Descuento (F9)» del convenio. Solo clientes con tope propio (> 0): el tope se vuelve a leer, el cliente del
   * diálogo de crédito puede venir sin él. Registrado el descuento, el convenio se reabre con el nuevo saldo; si no
   * se aplica (ya hay uno, se canceló, sin tope), también se reabre, una vez, con el cliente cargado.
   */
  private pedirDescuentoEnConvenio(cliente: Cliente): void {
    this.selectedCliente = cliente;
    // Con CONVENIO elegido `onDescuento` no registra: se vuelve a la forma de pago de siempre.
    this.setFormaPago(this.formaPagoList[0]?.descripcion);
    if (this.cobroDetalleList?.some((l) => l.descuento)) {
      this.notificacionSnackbar.openWarn("Ya hay un descuento en este cobro; quítelo para aplicar el del cliente.");
      this.onConvenioClick();
      return;
    }
    // Mientras se consulta, los atajos del cobro (F6, Enter, F12) quedan apagados: otro diálogo abierto en ese
    // intervalo quedaba debajo del de descuento.
    this.isDialogOpen = true;
    // Contra el filial (false), que es el que valida el convenio con este mismo tope.
    this.clienteService
      .onGetById(+cliente.id, false)
      .pipe(take(1), untilDestroyed(this))
      .subscribe({
        next: (fresco) => {
          this.isDialogOpen = false;
          this.seguirDescuentoEnConvenio(cliente, fresco);
        },
        // El aviso del error ya lo dio la consulta: se sigue con el convenio, sin descuento.
        error: () => {
          this.isDialogOpen = false;
          this.seguirDescuentoEnConvenio(cliente, null);
        },
      });
  }

  private seguirDescuentoEnConvenio(cliente: Cliente, fresco: Cliente | null): void {
    const conTope: Cliente = Object.assign(new Cliente(), cliente, {
      descuentoTopePorcentaje: fresco?.descuentoTopePorcentaje ?? null,
      // #735: el del grupo de convenio también habilita el descuento en convenio (lo calcula el filial)
      descuentoTopeEfectivo: fresco?.descuentoTopeEfectivo ?? null,
      grupoPrincipal: fresco?.grupoPrincipal ?? null,
    });
    this.selectedCliente = conTope;
    if (!tieneTopePropio(conTope)) {
      if (fresco != null) this.notificacionSnackbar.openWarn("Este cliente no tiene descuento habilitado.");
      this.onConvenioClick();
      return;
    }
    this.onDescuento(conTope, () => this.onConvenioClick(), () => this.onConvenioClick());
  }

  /**
   * `null` si el convenio confirmado puede cerrar con el descuento del cliente que tenga el cobro; si no, el aviso.
   * Lo mismo que valida el filial: mismo cliente, con tope propio, y el descuento dentro de ese tope.
   */
  private avisoDescuentoEnConvenio(ventaCredito: VentaCredito): string | null {
    if (this.lineaDescuentoCliente == null || !this.cobroDetalleList?.includes(this.lineaDescuentoCliente)) return null;
    const cliente = this.clienteDelDescuento;
    if (cliente?.id == null || String(cliente.id) !== String(ventaCredito?.cliente?.id)) {
      return "El descuento es de otro cliente: confirme el convenio con ese cliente o quite el descuento.";
    }
    if (!tieneTopePropio(cliente)) return "No se puede aplicar descuento a una venta por convenio.";
    const base = this.data?.delivery != null ? this.data.valor - this.envioDelivery : this.data.valor;
    const descontado = this.esOtraMoneda
      ? descuentosRegistradosGs(this.cobroDetalleList, (l) => this.factorDeLinea(l))
      : descuentosRegistradosGs(this.cobroDetalleList);
    if (!descuentoPermitido(descontado, base, null, cliente)) return mensajeTopeDescuento(this.configCobro, cliente);
    return null;
  }

  onConvenioClick() {
    // `isDialogOpen` se marca recién al abrir el diálogo y se apaga al cerrarlo. Antes se ponía en
    // true acá arriba --incluso en los return tempranos-- y nunca volvía a false: después de un
    // CONVENIO los atajos del cobro (Enter, F10, F1-F6) quedaban muertos.
    // El convenio paga toda la venta: con cualquier línea cargada no se abre (el filial también lo rechaza). La única
    // excepción es el descuento del cliente (F9 en el convenio): el convenio paga el saldo que queda.
    const soloDescuentoCliente = this.cobroDetalleList?.length === 1 && this.cobroDetalleList[0] === this.lineaDescuentoCliente;
    if (this.cobroDetalleList?.length > 0 && !soloDescuentoCliente) {
      this.setFormaPago(this.formaPagoList[0]?.descripcion);
      return this.notificacionSnackbar.openWarn(
        this.cobroDetalleList.some((l) => l.descuento)
          ? "No se puede aplicar descuento a una venta por convenio."
          : "El convenio solo se puede usar como única forma de pago.",
        5
      );
    }
    this.setFormaPago("CONVENIO");
    if (this.saldoCero()) {
      return this.notificacionSnackbar.openWarn("El valor no puede ser 0.");
    } else if (this.formGroup?.controls?.saldo?.value < 0) {
      this.efectivoInput.onGetFocus();
      return this.notificacionSnackbar.openWarn(
        "El saldo es negativo, necesita dar vuelto"
      );
    } else {
      this.isDialogOpen = true;
      this.matDialog
        .open(AddVentaCreditoDialogComponent, {
          width: "100%",
          height: "80%",
          // Solo el convenio ofrece el descuento del cliente (FIRMA no).
          data: { valor: this.saldoAMonedaDelCredito(), permitirDescuento: true, clientePrecargado: this.selectedCliente },
        })
        .afterClosed()
        .subscribe((res) => {
          this.isDialogOpen = false;
          if (res?.pedirDescuento) {
            this.pedirDescuentoEnConvenio(res.cliente);
            return;
          }
          if (res?.ventaCredito != null) {
            let ventaCredito: VentaCredito = res["ventaCredito"];
            const aviso = this.avisoDescuentoEnConvenio(ventaCredito);
            if (aviso != null) {
              this.setFormaPago(this.formaPagoList[0]?.descripcion);
              this.notificacionSnackbar.openWarn(aviso, 6);
              setTimeout(() => this.setFocusToValorInput(), 0);
              return;
            }
            let cobroDetalle = new CobroDetalle();
            cobroDetalle.pago = true;
            cobroDetalle.descuento = false;
            cobroDetalle.aumento = false;
            cobroDetalle.vuelto = false;
            cobroDetalle.formaPago = this.selectedFormaPago;
            this.completarLineaDeCredito(cobroDetalle);
            this.cobroDetalleList.push(cobroDetalle);
            this.facturado = !res?.factura;
            this.selectedCliente = ventaCredito.cliente;
            console.log(ventaCredito, res["itens"]);
            this.onFinalizar(ventaCredito, res["itens"]);
          } else {
            this.setFormaPago(this.formaPagoList[0].descripcion)
          }
        });
    }
  }

  /**
   * El crédito (convenio / firma) es siempre en la moneda de la empresa. Con la moneda del PDV igual a la de
   * la empresa es el saldo tal cual, como siempre; con otra, el saldo llevado a la empresa y redondeado a sus
   * decimales.
   */
  private saldoAMonedaDelCredito(): number {
    const saldo = this.formGroup?.controls?.saldo?.value;
    if (!this.esOtraMoneda) return saldo;
    const empresa = this.monedaEmpresa();
    const cot = cotizacionEmpresa(this.monedaBase, empresa);
    return cot == null ? saldo : redondearEnMoneda(saldo * cot, empresa);
  }

  /** Completa la línea de crédito: moneda de la empresa, su cambio y el saldo en esa moneda. */
  private completarLineaDeCredito(cobroDetalle: CobroDetalle): void {
    const moneda = this.esOtraMoneda
      ? (this.monedas.find((m) => String(m.id) === String(this.monedaEmpresa()?.id)) ?? this.monedaEmpresa())
      : this.monedas.find((m) => m.denominacion == "GUARANI");
    cobroDetalle.moneda = moneda;
    // Antes estas líneas se guardaban sin cambio.
    cobroDetalle.cambio = moneda?.cambio ?? 1;
    cobroDetalle.valor = this.saldoAMonedaDelCredito();
  }

  onFirmaClick() {
    this.isDialogOpen = true;
    this.setFormaPago("FIRMA");
    this.matDialog
      .open(AddVentaCreditoDialogComponent, {
        width: "100%",
        height: "80%",
        data: { valor: this.saldoAMonedaDelCredito() },
      })
      .afterClosed()
      .subscribe((res) => {
        // Mismo defecto que CONVENIO: sin esto los atajos quedaban muertos tras cerrar el diálogo.
        this.isDialogOpen = false;
        if (res?.["ventaCredito"] != null) {
          let ventaCredito: VentaCredito = res["ventaCredito"];
          let cobroDetalle = new CobroDetalle();
          cobroDetalle.pago = true;
          cobroDetalle.descuento = false;
          cobroDetalle.aumento = false;
          cobroDetalle.vuelto = false;
          cobroDetalle.formaPago = this.selectedFormaPago;
          this.completarLineaDeCredito(cobroDetalle);
          this.cobroDetalleList.push(cobroDetalle);
          this.onFinalizar(ventaCredito, res["itens"]);
        }
      });
  }

  ngOnDestroy(): void {
    //Called once, before the instance is destroyed.
    //Add 'implements OnDestroy' to the class.
    if (this.cobroDeliveryEnVuelo && this.data?.delivery) {
      // Se cerró con una línea en vuelo: pudo haberse guardado (#390)
      this.data.delivery.cobroIncierto = true;
    }
    this.formaPagoSub.unsubscribe();
  }

  /**
   * La línea del delivery no quedó registrada: se devuelve lo sumado. Un rechazo del servidor no se aplicó; sin
   * respuesta (red, corte o respuesta vacía, que también llega como arreglo) pudo haberse guardado en el filial:
   * el delivery queda marcado y no se cierra hasta volver a leerlo de la lista (#390).
   * `sinMotivo`: el servidor no dio error ni resultado, así que el aviso es el único que ve el cajero.
   */
  private cobroDeliveryNoRegistrado(rechazado: boolean, pagadoAntes: number, cambio: number, sinMotivo = false): void {
    this.valorParcialPagado = pagadoAntes;
    this.formGroup.get("valor").setValue(this.saldoBase() / (cambio || 1));
    this.formGroup.controls.saldo.setValue(this.saldoBase());
    if (rechazado) {
      this.notificacionSnackbar.openWarn(sinMotivo
        ? 'El servidor no registró la línea (¿ya hay un descuento en este cobro?)'
        : 'No se pudo registrar el cobro: reintentá.', 5);
      return;
    }
    if (this.data?.delivery) {
      this.data.delivery.cobroIncierto = true;
    }
    this.notificacionSnackbar.openWarn('No se pudo confirmar el cobro: cerrá y abrí el delivery de nuevo desde la lista antes de seguir.', 8);
  }

  onValorEnter() {
    if (!this.isDialogOpen) {
      if (this.saldoCero()) {
        this.onFinalizar(null, null, false);
      } else {
        this.addCobroDetalle();
      }
    }
  }
}

/** Estado de cada config del cobro (#390): `ok` también cuando respondió «deshabilitado». */
type EstadoConfigCobro = "cargando" | "ok" | "fallo";
