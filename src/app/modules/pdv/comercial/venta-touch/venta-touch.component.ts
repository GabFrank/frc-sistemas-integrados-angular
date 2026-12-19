import {
  AfterViewInit,
  Component,
  ElementRef,
  Inject,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
} from "@angular/core";
import { CONTEXTO_MOSTRADOR, LECTURA_ESTRICTA, PROPAGAR_ERROR_DE_RED, TIMEOUT_CONSULTA_MOSTRADOR_MS, CONTEXTO_SONDEO } from "../../../../generics/generic-crud.service";
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from "@angular/material/dialog";
import { Observable, Subject, Subscription, forkJoin, interval, of } from "rxjs";
import { isInt } from "../../../../commons/core/utils/numbersUtils";
import { Tab } from "../../../../layouts/tab/tab.model";
import { TabService } from "../../../../layouts/tab/tab.service";
import { MainService } from "../../../../main.service";
import { MonedasGetAllGQL } from "../../../../modules/financiero/moneda/graphql/monedasGetAll";
import { Moneda } from "../../../../modules/financiero/moneda/moneda.model";
import { SaveDeliveryGQL } from "../../../../modules/operaciones/delivery/graphql/saveDelivery";
import { SaveVueltoGQL } from "../../../../modules/operaciones/vuelto/graphql/saveVuelto";
import { SaveVueltoItemGQL } from "../../../../modules/operaciones/vuelto/vuelto-item/graphql/saveVueltoItem";
import { Codigo } from "../../../../modules/productos/codigo/codigo.model";
import { Producto } from "../../../../modules/productos/producto/producto.model";
import { ProductoService } from "../../../../modules/productos/producto/producto.service";
import { AllTiposPreciosGQL } from "../../../../modules/productos/tipo-precio/graphql/allTiposPrecios";
import { TipoPrecio } from "../../../../modules/productos/tipo-precio/tipo-precio.model";
import {
  NotificacionColor,
  NotificacionSnackbarService,
} from "../../../../notificacion-snackbar.service";
import { CargandoDialogService } from "../../../../shared/components/cargando-dialog/cargando-dialog.service";
import { DialogosService } from "../../../../shared/components/dialogos/dialogos.service";
import { WindowInfoService } from "../../../../shared/services/window-info.service";
import { FormaPago } from "../../../financiero/forma-pago/forma-pago.model";
import { FormaPagoService } from "../../../financiero/forma-pago/forma-pago.service";
import { AdicionarCajaResponse } from "../../../financiero/pdv/caja/adicionar-caja-dialog/adicionar-caja-dialog.component";
import { CajaService } from "../../../financiero/pdv/caja/caja.service";
import { CobroDetalle } from "../../../operaciones/venta/cobro/cobro-detalle.model";
import { Cobro } from "../../../operaciones/venta/cobro/cobro.model";
import { VentaItem } from "../../../operaciones/venta/venta-item.model";
import { esReservado, itemsBloqueados, mensajeBloqueo } from "./precio-reservado";
import { itemConPrecioEnCero, tienePrecioVendible } from "./precio-vendible";
import { claveMonedaDePrecio, itemsConMonedaDesactualizada, resolverPrecioDeItem } from "./precio-en-moneda";
import {
  aplicarMonedaALaVenta,
  aplicarMonedaAlCobro,
  completarCotizacionDeLineas,
  ContextoMonedaPdv,
  itemAEmpresa,
} from "./moneda-pdv-guardado";
import { DeliveryMonedaService } from "./delivery-dialog/delivery-moneda.service";
import {
  cotizacionEmpresa,
  equivalenteEmpresa,
  factorABase,
  redondearEnMoneda,
} from "./moneda-pdv.util";
import { PrecioMonedaService } from "../../../productos/precio-por-sucursal/precio-moneda.service";
import { elegirMonedaEmpresa, MonedaModuloService } from "../../../../shared/services/moneda-modulo.service";
import { Venta } from "../../../operaciones/venta/venta.model";
import { Presentacion } from "../../../productos/presentacion/presentacion.model";
import { PrecioPorSucursal } from "../../../productos/precio-por-sucursal/precio-por-sucursal.model";
import { Combo } from "../../../productos/combo/combo.model";
import { armarItemsDeCombo } from "./combo-pdv";
import {
  PagoResponseData,
  PagoTouchComponent,
  TarjetaPago,
} from "./pago-touch/pago-touch.component";
import { PdvCategoria } from "./pdv-categoria/pdv-categoria.model";
import { PdvCategoriaService } from "./pdv-categoria/pdv-categoria.service";
import { PdvGrupo } from "./pdv-grupo/pdv-grupo.model";
import { SeleccionarCajaDialogComponent } from "./seleccionar-caja-dialog/seleccionar-caja-dialog.component";
import { SeleccionarEnvaseDialogComponent } from "./seleccionar-envase-dialog/seleccionar-envase-dialog.component";
import {
  SeleccionarLoteVentaDialogComponent,
  SeleccionarLoteVentaDialogResult,
} from "./seleccionar-lote-venta-dialog/seleccionar-lote-venta-dialog.component";
import {
  SelectProductosDialogComponent,
  SelectProductosResponseData,
} from "./select-productos-dialog/select-productos-dialog.component";
import { UtilitariosDialogComponent } from "./utilitarios-dialog/utilitarios-dialog.component";
import { VentaTouchService } from "./venta-touch.service";

export interface Item {
  producto: Producto;
  cantidad;
  precio;
  index?;
  numero?;
  tipoPrecio?: TipoPrecio;
  caja?: boolean;
  unidadPorCaja?: number;
}

export enum TipoMedida {
  unidad = "Unid.",
  caja = "Caja",
}

export interface PdvTouchData {
  auxiliar: boolean;
  titulo: String;
}

export interface VentaTouchData {
  isDelivery;
  venta: Venta;
}

import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { environment } from "../../../../../environments/environment";
import {
  VentaCredito,
  VentaCreditoCuotaInput,
} from "../../../financiero/venta-credito/venta-credito.model";
import { VentaCreditoService } from "../../../financiero/venta-credito/venta-credito.service";
import { Delivery } from "../../../operaciones/delivery/delivery.model";
import { DeliveryEstado } from "../../../operaciones/delivery/enums";
import { VentaEstado } from "../../../operaciones/venta/enums/venta-estado.enums";
import { VentaService } from "../../../operaciones/venta/venta.service";
import { FacturaLegalService } from "../../../financiero/factura-legal/factura-legal.service";
import { DeliveryService } from "./delivery-dialog/delivery.service";
import {
  ListDeliveryComponent,
  ListDeliveryData,
} from "./list-delivery/list-delivery.component";
import { FormControl } from "@angular/forms";
import { catchError, defaultIfEmpty, finalize, map, startWith, switchMap, take, takeUntil, timeout } from "rxjs/operators";
import { TipoPrecioService } from "../../../productos/tipo-precio/tipo-precio.service";
import { MonedaService } from "../../../financiero/moneda/moneda.service";
import { ConfiguracionService } from "../../../../shared/services/configuracion.service";
import {
  NotificationHttpService,
  VentaStockCriticoItemPayload,
} from "../../../../shared/services/notification-http.service";
import { GastoService } from "../../../financiero/gastos/service/gasto.service";
import { MovimientoStockService } from "../../../operaciones/movimiento-stock/movimiento-stock.service";
import { PuntoDeVentaService } from "../../../financiero/punto-de-venta/punto-de-venta.service";
import { VentaTarjetaService } from "../../../financiero/venta-tarjeta/venta-tarjeta.service";
import { DecimalesPorMoneda } from "../../../financiero/venta-tarjeta/qr-pos/qr-pos-parser";
import { debePedirClienteParaFacturar, erroresDeRechazo, esRechazoDelServidor, esRechazoPorFacturaSinNombre, mensajeDeError } from '../../../../commons/core/utils/graphqlErrorUtils';
import { Cliente } from '../../../personas/clientes/cliente.model';
import { ClienteParaFacturaDialogComponent } from './cliente-para-factura-dialog/cliente-para-factura-dialog.component';
import { LoteService } from '../../../operaciones/lote/lote.service';
import { StockLotePresentacion } from '../../../operaciones/lote/lote.model';
import {
  ETIQUETA_AUTOMATICO,
  infoLote,
  juntarLotesDeLinea,
  lotesDeLineaConTextos,
  LotesDeLinea,
  LotesResultado,
  lotesVendibles,
  loteUnicoParaAsignar,
  partirLotesDeLinea
} from './seleccionar-lote-venta-dialog/lotes-caja';
import { SorteoPosService } from './sorteo-pos.service';
import { textoTicketsImpresos } from '../../../operaciones/sorteo/sorteo.util';
import type { SorteoClienteInput } from '../../../operaciones/sorteo/sorteo.model';

/** Cada cuánto el PDV relee la moneda de los precios (#709). */
export const REFRESCO_MONEDA_PRECIOS_MS = 60_000;

@UntilDestroy({ checkProperties: true })
@Component({
  selector: "app-venta-touch",
  templateUrl: "./venta-touch.component.html",
  styleUrls: ["./venta-touch.component.css"],
})
export class VentaTouchComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild("container", { read: ElementRef }) container: ElementRef;

  @Input() data: Tab;

  // selectedCaja: PdvCaja;
  selectedVenta: Venta;
  winHeigth;
  winWidth;
  // OJO: pese al nombre, `totalGs` es el total en la MONEDA DEL PDV (Fase 4); con la moneda del PDV igual a la
  // de la empresa (toda instalación actual) son guaraníes, como siempre. Lo mismo `descuentoGs`. El equivalente
  // en la moneda de la empresa se arma recién al guardar (aplicarMonedaDelPdv).
  totalGs = 0;
  descuentoGs = 0;
  /** La moneda del PDV, con su cambio del comercio. null hasta que se lee. */
  monedaPdv: Moneda | null = null;
  /** true solo si la moneda del PDV NO es la de la empresa. Con false todo es exactamente lo de siempre. */
  esOtraMoneda = false;
  /** La moneda del PDV es otra y no tiene cotización cargada: no se puede vender. */
  monedaPdvSinCotizacion = false;
  /** Lo que devolvió `monedaDelPdv` de la filial, sin el cambio (null = la de la empresa / no se leyó). */
  private monedaPdvLeida: Moneda | null = null;
  // Presentación del total (componente de totales). Los valores por defecto son los de siempre.
  totalesSimbolo = "Gs.";
  totalesFormato: string = undefined;
  totalesBandera: string | null = "assets/flags/py/py64.png";
  totalEquivalente: number | null = null;
  totalEquivalenteSimbolo = "";
  totalEquivalenteFormato: string = undefined;
  /** Cuántas unidades de la moneda del PDV vale 1 R$ / 1 US$ (con base == empresa, el cambio del comercio). */
  factorRs: number = null;
  factorDs: number = null;
  factorArg: number = null;
  // null hasta que carguen las monedas: la plantilla muestra "—" y los totales en moneda
  // extranjera quedan null. Un 1 se mostraba como cotizacion real (PDV con "1").
  cambioRs: number = null;
  cambioDs: number = null;
  cambioArg: number = null;
  selectedPdvCategoria: PdvCategoria;
  ultimoAdicionado: VentaItem[] = [];
  tiposPrecios: TipoPrecio[] = [];
  selectedTipoPrecio: TipoPrecio;
  selectedItemList: VentaItem[] = [];
  itemList: VentaItem[] = [];
  itemList2: VentaItem[] = [];
  isAuxiliar = false;
  monedas: Moneda[] = [];
  mostrarTipoPrecios = false;
  ventaSub: Subscription;
  selectCajaDialog: MatDialogRef<SeleccionarCajaDialogComponent>;
  dialogReference;
  formaPagoList: FormaPago[];
  disableCobroRapido = false;
  // Guardado de una venta en curso, desde que se dispara la mutation hasta que responde. Se levanta
  // de forma síncrona: isCargando llega ~140 ms tarde y en esa ventana F12 abría el pago de una venta
  // que F8 ya estaba cobrando (#316).
  guardandoVenta = false;
  /** Releyendo la moneda de los precios antes de cobrar (#709): mientras dura no se cobra ni se agrega. */
  verificandoPrecios = false;
  buscadorFocusSub: Subject<void> = new Subject<void>();
  buscadorOpenSearch: Subject<void> = new Subject<void>();
  clearBuscadorSub: Subject<void> = new Subject<void>();
  filteredPrecios: string[];
  modoPrecio: string;
  isDelivery = false;
  selectedDelivery: Delivery;
  mostrarPrecios = false;
  cantidadControl = new FormControl();
  modoConsulta = false;
  isDialogOpen = false;
  // Spinner de carga visible. Separado de isDialogOpen: al ocultarse no debe marcar como
  // cerrado un diálogo que sigue abierto. Los atajos se bloquean con cualquiera de los dos.
  isCargando = false;
  private _pendingTarjetaPagos: TarjetaPago[] = [];
  /** Abierto el diálogo que pide el cliente de una venta rechazada por factura sin nombre (#473). */
  private pidiendoClienteParaFacturar = false;
  /** Se están agregando los ítems de un combo, de a uno: mientras tanto no entra otro producto ni se cobra. */
  cargandoCombo = false;
  /**
   * Decimales por moneda. El importe del cupón viene como entero en la menor unidad y cuánto
   * vale depende de la moneda (9455 son 94,55 reales o 9.455 guaraníes), así que el parser
   * necesita este mapa para escalarlo bien.
   */
  decimalesPorMoneda: DecimalesPorMoneda = {};
  /**
   * Precios de venta que NO están en la moneda de la empresa (precioId → moneda), de `preciosEnOtraMoneda` de la
   * filial. Vacío si no hay ninguno o la filial no conoce la operación: todo se vende como siempre.
   */
  preciosEnOtraMoneda = new Map<string, Moneda>();
  solicitudesProcesadasTotal = 0;
  solicitudesAutorizadas = 0;
  solicitudesRechazadas = 0;
  pdvValidado = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) private dialogData: VentaTouchData,
    private dialog: MatDialog,
    public windowInfo: WindowInfoService,
    public mainService: MainService,
    private notificacionSnackbar: NotificacionSnackbarService,
    private tipoPrecioService: TipoPrecioService, //ok
    private tabService: TabService,
    private monedaService: MonedaService, //ok
    private confirmDialogService: DialogosService,
    private ventaTouchServive: VentaTouchService,
    private matDialog: MatDialog,
    private cajaService: CajaService, //ok
    private formaPagoService: FormaPagoService, //ok
    private cargandoService: CargandoDialogService,
    private dialogoService: DialogosService,
    private ventaService: VentaService, //ok
    private deliveryMonedaService: DeliveryMonedaService,
    private configService: ConfiguracionService,
    private notificationHttpService: NotificationHttpService,
    private gastoService: GastoService,
    private movimientoStockService: MovimientoStockService,
    private puntoDeVentaService: PuntoDeVentaService,
    private ventaTarjetaService: VentaTarjetaService,
    private facturaLegalService: FacturaLegalService,
    private productoService: ProductoService,
    private pdvCategoriaService: PdvCategoriaService,
    private loteService: LoteService,
    private sorteoPos: SorteoPosService,
    private monedaModulo: MonedaModuloService,
    private precioMonedaService: PrecioMonedaService
  ) {
    this.winHeigth = windowInfo.innerHeight + "px";
    this.winWidth = windowInfo.innerWidth + "px";
    this.isDialogOpen = false;
    // Sin el `?.` una configuración incompleta (por ejemplo, una que sólo trae los campos de
    // servidor) revienta el constructor y la pestaña del PDV queda en blanco. Antes eso no dejaba
    // ni un log; ahora TabContentComponent avisa, pero el PDV igual tiene que abrir: se cae a los
    // precios por defecto en vez de no abrir.
    const config = this.configService.getConfig();
    this.filteredPrecios = (config?.precios || 'EXPO, EXPO-DEPOSITO').split(',');
    this.modoPrecio = config?.modo;
  }

  ngOnInit(): void {
    this.iniciarRefrescoMonedaDePrecios();
    // Monedas y formas de pago se piden recién con el PDV validado (validarPdvSucursal): con el filial
    // sin responder su spinner de 60 s tapaba el aviso de la validación (#387).
    this.formaPagoList = [];

    setTimeout(() => {
      this.isAuxiliar = this.data?.tabData?.data?.auxiliar;
    }, 0);

    console.log('iniciando venta touch');

    // Validar PDV antes de permitir operaciones
    this.validarPdvSucursal();

    this.selectedItemList = this.itemList;

    if (this.dialogData?.venta) {
      this.selectedVenta = this.dialogData?.venta;
      this.totalGs = this.selectedVenta?.totalGs;
      // Fuera de delivery selectedItemList tiene que ser el carrito activo (ver carritoActivo()).
      this.itemList = this.selectedVenta?.ventaItemList;
      this.selectedItemList = this.itemList;
    }

    this.cargandoService
      .dialogState$()
      .pipe(untilDestroyed(this))
      .subscribe((isOpen) => {
        this.isCargando = isOpen;
      });

    this.startSolicitudesProcesadasPolling();
  }

  /**
   * Valida que el pdvId configurado localmente corresponda a la sucursal actual del backend.
   * Si la validación es exitosa, procede a cargar la caja.
   * Si falla, muestra un diálogo bloqueante e impide operar.
   */
  private validarPdvSucursal(): void {
    const pdvId = this.configService.getConfig().pdvId;
    const sucursalActual = this.mainService.sucursalActual;

    if (pdvId == null) {
      this.dialogoService
        .confirm(
          'Error de Configuración',
          'No se ha configurado un ID de Punto de Venta (PDV).',
          'Por favor, configure el PDV en la Configuración del Sistema antes de operar.',
          null,
          false
        )
        .pipe(untilDestroyed(this))
        .subscribe(() => {
          this.cerrarPestanaPropia();
        });
      return;
    }

    if (sucursalActual == null) {
      this.dialogoService
        .confirm(
          'Error de Configuración',
          'No se pudo determinar la sucursal actual del servidor.',
          'Verifique la conexión con el servidor y que la configuración sea correcta.',
          null,
          false
        )
        .pipe(untilDestroyed(this))
        .subscribe(() => {
          this.cerrarPestanaPropia();
        });
      return;
    }

    this.puntoDeVentaService.onGetPuntoDeVentaPorId(pdvId, false)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (puntoDeVenta) => {
          // Una excepción acá no llega al `error:`: dejaría pdvValidado en false, sin aviso, y las
          // puertas de cobro bloqueadas en silencio.
          try {
            if (puntoDeVenta == null) {
              this.dialogoService
                .confirm(
                  'Error de Configuración',
                  `No se encontró el Punto de Venta con ID ${pdvId}.`,
                  'El pdvId no corresponde a la sucursal actual.',
                  ['Verifique la configuración del PDV en la Configuración del Sistema.'],
                  false
                )
                .pipe(untilDestroyed(this))
                .subscribe(() => {
                  this.cerrarPestanaPropia();
                });
              return;
            }

            const sucursalPdv = puntoDeVenta.sucursal;
            if (sucursalPdv == null || sucursalPdv.id != sucursalActual.id) {
              const sucursalPdvNombre = sucursalPdv?.nombre || 'Desconocida';
              const sucursalActualNombre = sucursalActual.nombre || 'Desconocida';
              this.dialogoService
                .confirm(
                  'Error de Configuración - PDV no corresponde',
                  `El Punto de Venta "${puntoDeVenta.nombre}" (ID: ${pdvId}) pertenece a la sucursal "${sucursalPdvNombre}" (ID: ${sucursalPdv?.id}).`,
                  `Sin embargo, este servidor está configurado como sucursal "${sucursalActualNombre}" (ID: ${sucursalActual.id}). No se puede operar con un PDV de otra sucursal.`,
                  null,
                  false
                )
                .pipe(untilDestroyed(this))
                .subscribe(() => {
                  this.cerrarPestanaPropia();
                });
              return;
            }

            this.pdvValidado = true;
          } catch (e) {
            this.avisarErrorDeValidacion(e);
            return;
          }

          // PDV válido - proceder con la carga de caja, ya con la moneda del PDV leída
          this.setPrecios();
          this.cargarMonedaDelPdv(() => {
            this.getFormaPagos();
            this.iniciarCargaDeCaja();
          });
        },
        // Llega por error de red, timeout de 20 s o error del servidor: depende del `propagate` del servicio.
        error: (err) => this.avisarErrorDeValidacion(err),
      });
  }

  private avisarErrorDeValidacion(err: any): void {
    console.error('Error al validar PDV:', err);
    // Un error GraphQL trae `errors` y su mensaje dice qué pasó; uno de red o de timeout, no.
    const detalle = err?.errors != null && err?.message
      ? `El servidor respondió: ${err.message}`
      : 'Verifique la conexión con el servidor e intente nuevamente.';
    this.dialogoService
      .confirm(
        'Error de Validación',
        'Ocurrió un error al validar el Punto de Venta.',
        detalle,
        null,
        false
      )
      .pipe(untilDestroyed(this))
      .subscribe(() => {
        this.cerrarPestanaPropia();
      });
  }

  /**
   * Cierra la pestaña de esta Venta, no la activa: la validación puede tardar hasta 20 s y el cajero
   * pudo pasar a otra pestaña en el medio. `data` es el Tab de esta pantalla (tab-content lo asigna).
   * Si ya no está (cerrada, o abierta como diálogo), no hace nada.
   */
  private cerrarPestanaPropia(): void {
    const index = this.tabService.tabs.indexOf(this.data);
    if (index !== -1) this.tabService.removeTab(index);
  }

  /**
   * Las puertas que operan sobre la caja del turno esperan a que el PDV esté validado. El spinner
   * de la validación ya bloquea la pantalla, pero su botón «Cerrar» (a los 10 s) la libera antes.
   * Avisa en vez de no hacer nada: un atajo mudo parece una tecla rota (ver openUtilitarios).
   */
  private pdvSinValidar(): boolean {
    if (this.pdvValidado) return false;
    this.notificacionSnackbar.openWarn("Validando el punto de venta, esperá un momento...");
    return true;
  }

  /**
   * Inicia la carga de caja después de que el PDV fue validado exitosamente.
   */
  private iniciarCargaDeCaja(): void {
    // Con modal y corte de mostrador. `null` es «no tiene caja abierta» y ahí se ofrece abrir una; si la
    // lectura falla NO se ofrece (podría tener una abierta) ni se sigue: las acciones de venta no miran si
    // hay caja (#390).
    this.cajaService
      .onGetAbiertaDelUsuario(this.mainService.usuarioActual.id, false, true)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (res) => {
          if (res != null) {
            this.cajaService.selectedCaja = res;

            if (
              this.cajaService.selectedCaja == null ||
              this.cajaService.selectedCaja?.conteoApertura == null
            ) {
              this.openSelectCajaDialog();
            }
          } else {
            this.cajaService.selectedCaja = null;
            this.openSelectCajaDialog();
          }
        },
        error: () => {
          // No se toca `selectedCaja` (es compartida con otra pestaña de venta): este diálogo solo deja
          // reintentar o salir, así que no se sigue vendiendo con la que hubiera.
          this.dialogoService
            .confirm(
              'No se pudo leer la caja',
              'No se pudo comprobar si tenés una caja abierta.',
              'Para no abrir otra por error no se continuó. Revisá la conexión con el servidor y reintentá.',
              null, true, 'Reintentar', 'Salir'
            )
            .pipe(untilDestroyed(this))
            .subscribe((reintentar) => {
              if (reintentar === true) this.iniciarCargaDeCaja();
              else this.cerrarPestanaPropia();
            });
        },
      });

    setTimeout(() => {
      this.buscadorFocusSub.next();
    }, 3000);
  }

  ngAfterViewInit(): void {
    this.tabService.tabSub.pipe(untilDestroyed(this)).subscribe((res) => {
      setTimeout(() => {
        if (this.tabService?.currentTab()?.title == "Venta") {
          this.buscadorFocusSub.next();
        }
      }, 500);
    });

    this.container.nativeElement.addEventListener("keydown", (e) => {
      if (!this.isDialogOpen && !this.isCargando && !this.guardandoVenta && !this.verificandoPrecios) {
        switch (e.key) {
          // Los guards miran el carrito activo (PDV 1, PDV 2 o delivery), igual que los botones.
          case "F12":
            if (this.selectedItemList?.length > 0) {
              this.onPagoClick();
            }
            break;
          case "F11":
            if (
              this.selectedItemList?.length > 0 &&
              !this.disableCobroRapido &&
              !this.isDelivery
            ) {
              this.onTicketClick(true);
            }
            break;
          case "F10":
            this.onDeliveryClick();
            break;
          case "F9":
            this.buscadorOpenSearch.next();
            break;
          case "F8":
            if (this.selectedItemList?.length > 0 && !this.isDelivery) {
              this.onTicketClick(false);
            }
            break;
          case "F7":
            break;
          case "F6":
            break;
          case "F5":
            break;
          case "F4":
            break;
          case "F3":
            break;
          case "F2":
            this.pdvAuxiliarClick();
            break;
          case "F1":
            this.openUtilitarios();
            break;
          case "Escape":
            if (this.selectedItemList.length > 0) this.removeItem({});
            break;
          default:
            break;
        }
      }
    });
  }

  getFormaPagos() {
    this.formaPagoService.onGetAllFormaPago(false).subscribe((res) => {
      if (res != null) {
        this.formaPagoList = res;
      }
    });
  }

  openSelectCajaDialog() {
    this.isDialogOpen = true;
    this.selectCajaDialog = this.matDialog.open(
      SeleccionarCajaDialogComponent,
      {
        data: { pdvCaja: this.cajaService?.selectedCaja },
        autoFocus: false,
        restoreFocus: true,
        disableClose: true,
      }
    );
    this.dialogReference = this.selectCajaDialog;
    this.selectCajaDialog
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        this.selectCajaDialog = null;
        this.isDialogOpen = false;
        let response: AdicionarCajaResponse = res;
        if (res == "salir") {
          this.tabService.removeTab(this.tabService.currentIndex);
        } else if (res == "consulta") {
          this.modoConsulta = true;
        } else {
          // Cada diálogo que se abre desde acá marca el flag; no se resetea al final del else
          // porque pisaría la selección de caja reabierta.
          if (this.cajaService.selectedCaja?.conteoApertura == null) {
            this.isDialogOpen = true;
            this.dialogoService
              .confirm(
                "Atención",
                "Esta caja no posee conteo inicial. Desea realizar el conteo inicial?"
              )
              .subscribe((dialogRes) => {
                this.isDialogOpen = false;
                if (dialogRes) {
                  this.openSelectCajaDialog();
                } else {
                  this.tabService.removeTab(this.tabService.currentIndex);
                }
              });
          }
          if (this.cajaService.selectedCaja?.conteoCierre != null) {
            this.cajaService.selectedCaja = null;
            this.openSelectCajaDialog();
          }
        }
      });
  }

  closeSelectCajaDialog() {
    if (this.selectCajaDialog != null) {
      this.selectCajaDialog.close();
    }
  }

  /** Lee de nuevo los precios en otra moneda (al abrir el PDV y al refrescar productos). Nunca falla: sin datos, todo en la moneda de la empresa. */
  private cargarPreciosEnOtraMoneda(): void {
    this.precioMonedaService
      .preciosEnOtraMoneda()
      .pipe(take(1), untilDestroyed(this))
      .subscribe((mapa) => (this.preciosEnOtraMoneda = mapa));
  }

  /**
   * Antes de cobrar (#709): relee la moneda de los precios en la filial y, si alguno del carrito cambió desde que se
   * agregó, no deja seguir. No recalcula el ítem: su valor de lista también puede haber cambiado (20.735 Gs → 5,85
   * USD); el cajero lo saca y lo vuelve a cargar, y el buscador trae valor y moneda vigentes. Si no se puede leer,
   * sigue como siempre cuando no hay precios en otra moneda conocidos, y bloquea cuando los hay.
   */
  private verificarMonedaDelCarrito(): Observable<boolean> {
    const items = [...(this.selectedItemList || [])];
    return this.precioMonedaService.preciosEnOtraMonedaVigente().pipe(
      take(1),
      map(({ leido, mapa }) => {
        if (!leido) {
          if (this.preciosEnOtraMoneda.size === 0) return true;
          console.warn("[#709] No se pudo releer la moneda de los precios antes de cobrar",
            items.map((i) => i.precioVenta?.id));
          this.notificacionSnackbar.openWarn("No se pudo verificar la moneda de los precios. Probá de nuevo.", 6);
          return false;
        }
        this.preciosEnOtraMoneda = mapa;
        const cambiados = itemsConMonedaDesactualizada(items, mapa);
        if (cambiados.length === 0) return true;
        const nombres = [...new Set(cambiados.map((i) => i.producto?.descripcion ?? "un producto"))].join(", ");
        this.notificacionSnackbar.openWarn(
          `Cambió la moneda del precio de: ${nombres}. Sacalos y volvé a cargarlos para cobrar el precio vigente.`, 10);
        return false;
      }),
      catchError(() => of(this.preciosEnOtraMoneda.size === 0)),
    );
  }

  /** Corre `seguir` solo si la moneda de los precios del carrito está vigente. Mientras verifica no se cobra ni se agrega. */
  private conPreciosVerificados(seguir: () => void): void {
    if (this.verificandoPrecios) return;
    if (this.cargandoCombo) {
      this.notificacionSnackbar.openWarn("Se está cargando un combo: espere a que termine.", 3);
      return;
    }
    this.verificandoPrecios = true;
    this.verificarMonedaDelCarrito()
      .pipe(finalize(() => (this.verificandoPrecios = false)), untilDestroyed(this))
      .subscribe((ok) => {
        this.verificandoPrecios = false;
        if (ok) seguir();
      });
  }

  /**
   * Cada minuto relee la moneda de los precios (#709) para que lo que se agregue entre con la vigente. Solo reemplaza
   * el mapa, nunca el carrito (eso lo verifica la guardia al cobrar), y no lo toca si la lectura falla ni mientras se
   * cobra o se verifica.
   */
  private iniciarRefrescoMonedaDePrecios(): void {
    interval(REFRESCO_MONEDA_PRECIOS_MS)
      .pipe(untilDestroyed(this))
      .subscribe(() => {
        if (this.isDialogOpen || this.guardandoVenta || this.verificandoPrecios) return;
        this.precioMonedaService
          .preciosEnOtraMonedaVigente()
          .pipe(take(1), untilDestroyed(this))
          .subscribe(({ leido, mapa }) => {
            if (leido && !this.verificandoPrecios) this.preciosEnOtraMoneda = mapa;
          });
      });
  }

  /** La moneda de la empresa (principal). */
  private monedaEmpresa(): Moneda | null {
    return this.monedaModulo.empresa$.value ?? elegirMonedaEmpresa(this.monedas);
  }

  /** La moneda en que se cobra: la del PDV (la de la empresa salvo que la sucursal tenga otra). */
  private monedaDeCobro(): Moneda | null {
    if (this.esOtraMoneda && this.monedaPdv != null) return this.monedaPdv;
    return this.monedaEmpresa();
  }

  /**
   * Lee la moneda del PDV de la filial (`monedaDelPdv`) y sigue con `continuar`. Una filial anterior no tiene la
   * operación, o puede no responder: en cualquier error se usa la moneda de la empresa, como siempre.
   */
  private cargarMonedaDelPdv(continuar: () => void): void {
    this.monedaService
      .onGetMonedaDelPdv()
      .pipe(take(1), catchError((err) => {
        console.warn("monedaDelPdv no disponible: se usa la moneda de la empresa", err?.message ?? err);
        return of(null);
      }), untilDestroyed(this))
      .subscribe({
        next: (moneda) => {
          this.monedaPdvLeida = moneda ?? null;
          this.actualizarMonedaPdv();
          continuar();
        },
        // catchError ya lo cubre; por las dudas el PDV no queda sin abrir.
        error: () => continuar(),
      });
  }

  /**
   * Arma `monedaPdv`, `esOtraMoneda` y lo que muestra el total. Se llama al leer la moneda del PDV y al
   * cargar las monedas (traen el cambio): lo que llegue último completa el cuadro.
   */
  private actualizarMonedaPdv(): void {
    const empresa = this.monedaEmpresa();
    const leida = this.monedaPdvLeida;
    const otra = leida != null && !this.monedaModulo.esMonedaEmpresa(leida);
    this.esOtraMoneda = otra;
    this.precioMonedaService.monedaEmpresaConPdvEnOtraMoneda = otra ? this.monedaEmpresa() : null;
    if (!otra) {
      this.monedaPdv = empresa;
      this.monedaPdvSinCotizacion = false;
      this.totalesSimbolo = "Gs.";
      this.totalesFormato = undefined;
      this.totalesBandera = "assets/flags/py/py64.png";
      this.factorRs = this.cambioRs;
      this.factorDs = this.cambioDs;
      this.factorArg = this.cambioArg;
      this.totalEquivalente = null;
      return;
    }
    // La de la lista trae el cambio del comercio; la leída de la filial, no.
    const completa = (this.monedas || []).find((m) => String(m?.id) === String(leida.id));
    this.monedaPdv = completa ?? leida;
    const listaCargada = (this.monedas || []).length > 0;
    this.monedaPdvSinCotizacion = listaCargada && cotizacionEmpresa(this.monedaPdv, empresa) == null;
    const dec = this.monedaPdv.decimales ?? 2;
    this.totalesSimbolo = this.monedaPdv.simbolo || this.monedaPdv.denominacion || "";
    this.totalesFormato = `1.${dec}-${dec}`;
    this.totalesBandera = this.banderaDe(this.monedaPdv);
    const porDenominacion = (d: string) => (this.monedas || []).find((m) => m.denominacion == d);
    this.factorRs = factorABase(porDenominacion("REAL"), this.monedaPdv, empresa);
    this.factorDs = factorABase(porDenominacion("DOLAR"), this.monedaPdv, empresa);
    this.factorArg = factorABase(porDenominacion("PESO ARG"), this.monedaPdv, empresa);
    const decEmp = empresa?.decimales ?? 0;
    this.totalEquivalenteSimbolo = empresa?.simbolo || "";
    this.totalEquivalenteFormato = `1.${decEmp}-${decEmp}`;
    if (this.monedaPdvSinCotizacion) {
      this.notificacionSnackbar.openWarn(
        `La moneda del PDV (${this.monedaPdv.denominacion}) no tiene cotización cargada: no se puede vender hasta cargarla.`,
        10
      );
    }
    this.calcularEquivalente();
  }

  private banderaDe(moneda: Moneda): string | null {
    const d = (moneda?.denominacion || "").toUpperCase();
    if (d.includes("GUARANI")) return "assets/flags/py/py64.png";
    if (d.includes("REAL")) return "assets/flags/br/br32.png";
    if (d.includes("DOLAR")) return "assets/flags/usa/usa32.png";
    return null;
  }

  /** El total del carrito en la moneda de la empresa, para mostrarlo bajo el total. Solo con otra moneda del PDV. */
  private calcularEquivalente(): void {
    if (!this.esOtraMoneda) {
      this.totalEquivalente = null;
      return;
    }
    const empresa = this.monedaEmpresa();
    const cot = cotizacionEmpresa(this.monedaPdv, empresa);
    this.totalEquivalente = cot == null ? null : equivalenteEmpresa(this.totalGs, cot, empresa?.decimales ?? 0);
  }

  /**
   * Antes de guardar, con otra moneda del PDV: lleva a la moneda de la empresa lo que ahí se guarda (`totalGs`,
   * `precio`, `valorDescuento`, `cobro.totalGs`) y deja la moneda del PDV en `monedaId` / `cotizacion` /
   * `totalMoneda` / `precioEnMoneda` / `totalMoneda` del cobro / `cotizacion` de cada línea. Con la moneda de la
   * empresa NO toca nada (las claves nuevas no viajan). false = no se pudo (sin cotización): no se guarda.
   */
  private aplicarMonedaDelPdv(venta: Venta, cobro: Cobro): boolean {
    if (!this.esOtraMoneda) return true;
    const empresa = this.monedaEmpresa();
    const cot = cotizacionEmpresa(this.monedaPdv, empresa);
    if (cot == null) {
      this.notificacionSnackbar.openWarn(
        `La moneda del PDV (${this.monedaPdv?.denominacion ?? ""}) no tiene cotización cargada: no se puede guardar la venta.`,
        8
      );
      return false;
    }
    const contexto: ContextoMonedaPdv = {
      monedaPdv: this.monedaPdv, empresa, cot, cambioRs: this.cambioRs, cambioDs: this.cambioDs,
    };
    aplicarMonedaALaVenta(venta, contexto);
    aplicarMonedaAlCobro(cobro, contexto);
    return true;
  }

  /**
   * Fija el precio del ítem según la moneda de su precio de lista. En la moneda de la empresa NO toca nada. En otra,
   * convierte con la cotización del comercio, deja el precio ya convertido en `item.precio` y el rastro para
   * `saveVenta`. Si no hay cotización, avisa y devuelve false: el ítem no se vende.
   */
  private aplicarMonedaDelPrecio(item: VentaItem): boolean {
    // El ítem puede traer el rastro de otro precio (la caja se arma copiando el ítem): se parte de cero.
    delete item.precioMonedaId;
    delete item.precioLista;
    delete item.precioCotizacion;
    delete item.precioListaTexto;
    // La moneda que el mapa da hoy para este precio: antes de cobrar se compara con el mapa vigente (#709).
    item.monedaPrecioVista = claveMonedaDePrecio(item.precioVenta?.id, this.preciosEnOtraMoneda);
    if (this.monedaPdvSinCotizacion) {
      this.notificacionSnackbar.openWarn(
        `La moneda del PDV (${this.monedaPdv?.denominacion ?? ""}) no tiene cotización cargada: no se puede vender.`, 6);
      return false;
    }
    const resolucion = resolverPrecioDeItem(
      item.precioVenta?.id, item.precioVenta?.precio, this.preciosEnOtraMoneda, this.monedas, this.monedaDeCobro(),
      this.esOtraMoneda ? this.monedaEmpresa() : null);
    if (resolucion.tipo === "empresa") return true;
    if (resolucion.tipo === "sinCotizacion") {
      const moneda = resolucion.moneda?.denominacion ?? "esa moneda";
      this.notificacionSnackbar.openWarn(
        `No hay cotización de ${moneda} para vender ${item.producto?.descripcion ?? "este producto"}.`, 6);
      return false;
    }
    item.precio = resolucion.rastro.precio;
    item.precioMonedaId = resolucion.rastro.precioMonedaId;
    item.precioLista = resolucion.rastro.precioLista;
    item.precioCotizacion = resolucion.rastro.precioCotizacion;
    item.precioListaTexto = resolucion.textoLista;
    return true;
  }

  setPrecios() {
    this.cargarPreciosEnOtraMoneda();
    this.monedaService
      .onGetAll(false)
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          this.monedas = res;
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
          this.actualizarMonedaPdv();
          return true;
        }
      });
  }

  buscarTiposPrecios() {
    this.tipoPrecioService
      .onGetAllTipoPrecios(false)
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res) {
          this.tiposPrecios = res;
          this.selectedTipoPrecio = this.tiposPrecios[0];
        } else {
          this.notificacionSnackbar.notification$.next({
            texto: "No fue posible cargar tipos de precios",
            color: NotificacionColor.warn,
            duracion: 3,
          });
        }
      });
  }

  /** Evita abrir dos selecciones si se toca dos veces mientras llega el grupo. */
  private cargandoGrupo = false;

  onGridCardClick(grupo: PdvGrupo) {
    this.mostrarPrecios = false;
    if (this.cargandoGrupo || this.isDialogOpen) return;
    // En modo web no hay filial local: la consulta iria al central, que no aplica precios especiales.
    if (!this.mainService.isLocal()) {
      this.abrirSeleccionProductos(grupo);
      return;
    }
    this.cargandoGrupo = true;
    this.cargarPreciosEnOtraMoneda();
    // Los favoritos se cargan al abrir el POS: se vuelven a pedir a la filial para que un precio
    // especial nuevo, cortado o vencido valga desde este toque. Si la consulta falla, se usa lo
    // que ya estaba cargado.
    this.pdvCategoriaService
      .onGetGrupoProductosPorGrupoId(grupo.id, false)
      .pipe(
        // Corte propio (3 s); el error que llegue se ignora acá: sin esto el grupo quedaria trabado.
        // Si la filial no responde en 3 s, se abre con los favoritos ya cargados.
        timeout(3000),
        catchError(() => of(null)),
        take(1),
        untilDestroyed(this)
      )
      .subscribe((res) => {
        if (res != null) grupo.pdvGruposProductos = res;
        this.cargandoGrupo = false;
        this.abrirSeleccionProductos(grupo);
      });
  }

  private abrirSeleccionProductos(grupo: PdvGrupo) {
    let descripcion = grupo.descripcion;
    let pdvGruposProductos = grupo.pdvGruposProductos;
    let productos: Producto[] = [];
    pdvGruposProductos.forEach((e) => {
      productos.push(e.producto);
    });
    // Pegado al open: si lo anterior lanza, el diálogo no abre y el flag no debe quedar en true.
    this.isDialogOpen = true;
    this.dialogReference = this.dialog
      .open(SelectProductosDialogComponent, {
        data: {
          productos,
          descripcion,
          cantidad: this.cantidadControl.value,
        },
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        this.isDialogOpen = false;
        let respuesta: SelectProductosResponseData = res;
        if (res != null) {
          let item: VentaItem = new VentaItem();
          item.presentacion = respuesta.data.presentacion;
          item.precioVenta = respuesta.data?.precio;
          item.precio = respuesta.data?.precio?.precio;
          item.producto = respuesta.producto;
          item.cantidad = respuesta.data.cantidad;
          item.precioCosto = respuesta?.producto?.costo?.costoMedio || respuesta?.producto?.costo?.ultimoPrecioCompra;
          this.agregarConLote(item);
        }
        this.dialogReference = undefined;
        this.clearBuscadorSub.next();
        this.buscadorFocusSub.next();
        this.clearBuscadorSub.next();
      });
  }

  calcularTotales() {
    this.totalGs = 0;
    this.descuentoGs = 0;
    this.selectedItemList.forEach((item) => {
      // Redondeo por los decimales de la moneda del PDV; con 0 decimales es el Math.round de siempre.
      this.totalGs += redondearEnMoneda(+item.cantidad * +item?.precio, this.monedaDeCobro());
      // valorDescuento es unitario (descuento_unitario en el filial), como lo cuenta el pago.
      this.descuentoGs += +item.cantidad * item.valorDescuento;
    });
    this.calcularEquivalente();
  }

  /**
   * Puerta de entrada al carrito para los productos elegidos por el cajero.
   *
   * Para el catálogo sin control de lote llama directo a addItem: cero cambio en el camino de
   * siempre. Para los que sí lo tienen, abre el selector antes de agregar, que es el momento en el
   * que el cajero todavía tiene el producto en la cabeza. Cancelar no agrega el ítem.
   *
   * Distingue `lote === false` (el producto no lleva control) de `lote` ausente (la query que trajo
   * el producto no pidió el campo). Tratarlos igual es lo que hacía que el acceso rápido vendiera
   * sin abrir el selector.
   *
   * `alTerminar` (opcional) se llama una vez, cuando el ítem quedó agregado o rechazado, incluidos los diálogos de
   * lote y de envase: el combo lo usa para cargar sus ítems de a uno.
   */
  agregarConLote(item: VentaItem, alTerminar?: () => void): void {
    // Antes del selector de lote: que el cajero no elija lote para enterarse después.
    if (item?.precioVenta != null && !tienePrecioVendible(item.precioVenta)) {
      this.avisarSinPrecioVendible(item);
      alTerminar?.();
      return;
    }
    const controlaLote = item?.producto?.lote;

    if (controlaLote === true) {
      this.abrirSelectorDeLote(item, alTerminar);
      return;
    }

    if (controlaLote === false || item?.producto?.id == null) {
      this.addItem(item, undefined, alTerminar);
      return;
    }

    // El flag no vino en el selection set de la query que trajo el producto. Asumir que no lleva
    // control de lote lo vendería sin trazabilidad y en silencio, así que se resuelve contra el
    // servidor filial antes de decidir. Con las queries al día este camino no se usa: es la red
    // que evita que una query nueva que olvide el campo vuelva a desactivar el control.
    this.productoService
      .onGetProductoPorId(item.producto.id, false, LECTURA_ESTRICTA, CONTEXTO_MOSTRADOR)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (producto) => {
          // El filial no devolvió el producto: tampoco se sabe si lleva lote.
          if (producto == null) {
            this.avisarLoteSinComprobar(item, alTerminar);
            return;
          }
          item.producto.lote = producto.lote === true;
          if (item.producto.lote) {
            this.abrirSelectorDeLote(item, alTerminar);
          } else {
            this.addItem(item, undefined, alTerminar);
          }
        },
        error: () => this.avisarLoteSinComprobar(item, alTerminar),
      });
  }

  /**
   * No se pudo saber si el producto lleva lote: se agrega igual y se avisa. Lotes flexibles (#429):
   * la venta nunca se traba por el lote; el servidor asigna por FEFO y lo que no cubre queda SIN LOTE.
   */
  private avisarLoteSinComprobar(item: VentaItem, alTerminar?: () => void): void {
    this.aplicarLotes(item, { lotes: null, info: null, etiqueta: null, etiquetaCompleta: null, automatico: false });
    this.addItem(item, undefined, alTerminar);
    this.notificacionSnackbar.openWarn(
      `No se pudo comprobar el lote de ${item.producto?.descripcion ?? 'el producto'}. Se agregó igual: el lote lo asigna el sistema.`,
      6
    );
    this.buscadorFocusSub.next();
  }

  /**
   * Lotes flexibles (#429): con un solo lote vendible el ítem se agrega directo con ese lote, sin
   * abrir el selector. Con varios, se abre el selector (con el más próximo a vencer marcado). Si
   * no hay stock por lote, se agrega y el servidor resuelve (FEFO / SIN LOTE). Si la consulta
   * falla, se abre el selector, que ya sabe manejar ese caso.
   */
  private abrirSelectorDeLote(item: VentaItem, alTerminar?: () => void): void {
    const unidades = (+item.cantidad || 0) * (item.presentacion?.cantidad > 0 ? item.presentacion.cantidad : 1);
    this.loteService
      .onGetStockPorLoteEnPresentacion(
        item.producto.id,
        this.mainService.sucursalActual?.id,
        item.presentacion?.id,
        null, 0, 500, false, true,
        TIMEOUT_CONSULTA_MOSTRADOR_MS
      )
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (res) => {
          const lotes: StockLotePresentacion[] = res?.getContent || [];
          const decision = loteUnicoParaAsignar(lotes, unidades);
          if (decision.tipo === 'selector') {
            this.abrirDialogoDeLote(item, alTerminar);
            return;
          }
          if (decision.tipo === 'unico') {
            const l = lotesVendibles(lotes)[0];
            const info = { [String(l.loteId)]: infoLote(l.numeroLote, l.fechaVencimiento, l.fechaRetiro) };
            this.aplicarLotes(item, lotesDeLineaConTextos([decision.lote], info, unidades, false));
          } else {
            this.aplicarLotes(item, { lotes: null, info: null, etiqueta: null, etiquetaCompleta: null, automatico: false });
          }
          this.addItem(item, undefined, alTerminar);
          this.buscadorFocusSub.next();
        },
        error: () => this.abrirDialogoDeLote(item, alTerminar),
      });
  }

  /** Abre el selector de lote. Cancelar agrega el ítem igual y el lote lo asigna el sistema (FEFO). */
  private abrirDialogoDeLote(item: VentaItem, alTerminar?: () => void): void {
    this.isDialogOpen = true;
    this.matDialog
      .open(SeleccionarLoteVentaDialogComponent, {
        data: {
          productoId: item.producto.id,
          productoDescripcion: item.producto.descripcion,
          presentacionId: item.presentacion?.id,
          sucursalId: this.mainService.sucursalActual?.id,
          cantidad: item.cantidad,
          // El selector trabaja en unidades: necesita el factor para expresar el ítem en esa unidad.
          unidadesPorPresentacion: item.presentacion?.cantidad,
        },
        disableClose: true,
        width: "700px",
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res: SeleccionarLoteVentaDialogResult) => {
        this.isDialogOpen = false;
        if (res == null) {
          // Lotes flexibles (#429): cancelar no frena la venta; el servidor asigna por FEFO.
          this.aplicarLotes(item, { lotes: null, info: null, etiqueta: ETIQUETA_AUTOMATICO, etiquetaCompleta: null, automatico: true });
          this.addItem(item, undefined, alTerminar);
          this.buscadorFocusSub.next();
          return;
        }
        this.aplicarLotes(
          item,
          // Confirmar sin ningún lote marcado es lo mismo que «Lote automático».
          lotesDeLineaConTextos(
            res.lotes?.length ? res.lotes : null, res.info || null,
            this.lotesDeLinea(item, item.cantidad).unidades, !res.lotes?.length
          )
        );
        this.addItem(item, undefined, alTerminar);
        this.buscadorFocusSub.next();
      });
  }

  /**
   * `alTerminar` (opcional) se llama una vez al salir: enseguida, o al cerrarse el diálogo de envase si se abre.
   * En delivery no espera al guardado del ítem (el combo no se carga en delivery).
   */
  addItem(item: VentaItem, index?, alTerminar?: () => void) {
    if (!this.agregarItem(item, index, alTerminar)) alTerminar?.();
  }

  /** Devuelve true si abrió el diálogo de envase: en ese caso `alTerminar` lo llama el diálogo al cerrarse. */
  private agregarItem(item: VentaItem, index?, alTerminar?: () => void): boolean {
    let esperaEnvase = false;
    if (this.verificandoPrecios) {
      // Se está verificando el carrito para cobrar (#709): un ítem que entre ahora no quedaría verificado.
      this.notificacionSnackbar.openWarn("Verificando precios: volvé a cargar el producto en un momento.", 4);
      return esperaEnvase;
    }
    if (this.pidiendoClienteParaFacturar) {
      // El escáner sigue leyendo aunque haya un diálogo: lo que entre ahora no estaría en la venta
      // que se va a reenviar y se perdería al limpiar el carrito (#473).
      this.notificacionSnackbar.openWarn("Cargue el cliente o cancele antes de agregar productos.", 4);
      return esperaEnvase;
    }
    item.precio = item?.precioVenta?.precio;
    let cantidad: number = +item.cantidad;
    if (item.producto.balanza != true) {
      if (!isInt(cantidad)) {
        cantidad = 1;
      }
    }
    let item2 = new VentaItem();
    if (item.presentacion == null) {
      item.presentacion = item.producto.presentaciones.find(
        (p) => p.principal == true && p.activo == true
      );
    }
    if (item.precioVenta == null) {
      if (this.filteredPrecios == null || this.modoPrecio == "NOT") {
        item.precioVenta = item.presentacion.precios?.find(
          (p) => p.principal == true && p.activo == true &&
            tienePrecioVendible(p) &&
            !esReservado(p)
        );
      } else if (
        this.modoPrecio?.includes("MIXTO") ||
        this.modoPrecio?.includes("ONLY")
      ) {
        item.precioVenta = item?.presentacion?.precios.find(
          (p) =>
            this.filteredPrecios.includes(p.tipoPrecio?.descripcion) &&
            p.activo == true &&
            tienePrecioVendible(p) &&
            !esReservado(p)
        );
      }
    }

    // Por acá entran todos los ítems (buscador, selector, lotes, envases): sin un precio mayor a
    // cero no hay venta. Un precio en cero no es un regalo, es un error del catálogo (#473).
    if (!tienePrecioVendible(item.precioVenta)) {
      this.avisarSinPrecioVendible(item);
      this.selectedTipoPrecio = this.tiposPrecios[0];
      this.cantidadControl.setValue(1);
      return esperaEnvase;
    }

    // Precio en otra moneda: se convierte acá (con la cotización del comercio de este momento) y queda el rastro.
    if (!this.aplicarMonedaDelPrecio(item)) {
      this.selectedTipoPrecio = this.tiposPrecios[0];
      this.cantidadControl.setValue(1);
      return esperaEnvase;
    }
    // Línea de un combo con precio propio: se cobra su parte del precio (el de lista queda en precioVenta). Solo si
    // no hubo conversión: el precio del combo está en guaraníes.
    if (item.precioCombo != null && item.precioMonedaId == null && !this.esOtraMoneda) {
      item.precio = item.precioCombo;
    }

    let presentacionCaja: Presentacion;
    // Una línea de combo no se parte en caja: el precio del combo se repartió sobre esta presentación.
    if (item.comboId == null) item.producto.presentaciones.forEach((p) => {
      if (
        p.cantidad <= cantidad * item.presentacion.cantidad &&
        p.cantidad > 1 &&
        p.id != item?.presentacion?.id &&
        p.cantidad > item?.presentacion.cantidad
      ) {
        presentacionCaja = p;
      }
    });

    if (presentacionCaja != null) {
      Object.assign(item2, item);
      item2.presentacion = presentacionCaja;
      // Los lotes de item2 (copiados de item) se reparten abajo, si la caja se lleva unidades.
      if (this.filteredPrecios == null || this.modoPrecio == "NOT") {
        item2.precioVenta = item2.presentacion?.precios?.find(
          (precio) => precio?.principal == true && precio.activo == true &&
            tienePrecioVendible(precio)
        );
      } else if (
        this.modoPrecio?.includes("MIXTO") ||
        this.modoPrecio?.includes("ONLY")
      ) {
        item2.precioVenta = item2.presentacion?.precios?.find(
          (p) =>
            this.filteredPrecios.includes(p.tipoPrecio?.descripcion) &&
            p.activo == true &&
            tienePrecioVendible(p) &&
            !esReservado(p)
        );
      }

      // Sin precio vendible en la caja las unidades se quedan en la presentación original: si no,
      // el rechazo de la caja se llevaría parte de la cantidad en silencio.
      if (tienePrecioVendible(item2.precioVenta)) {
        let factor = Math.floor(
          (cantidad * item.presentacion.cantidad) / item2.presentacion.cantidad
        );
        let cantAux = item2.presentacion.cantidad * factor;
        item2.cantidad = factor;
        // Los lotes están en unidades, así que valen para las dos presentaciones: la caja se lleva
        // las primeras unidades elegidas y las sueltas, el resto (#892).
        const partes = partirLotesDeLinea(this.lotesDeLinea(item, cantidad), cantAux);
        this.aplicarLotes(item2, partes.caja);
        this.aplicarLotes(item, partes.sueltas);
        cantidad -= cantAux / item.presentacion.cantidad;
        item.cantidad = cantidad;
        item.precio = item?.precioVenta?.precio;
        this.aplicarMonedaDelPrecio(item);

        this.addItem(item2);
      }
    }

    if (this.selectedItemList.length > 0 && index == null) {
      index = this.selectedItemList.findIndex(
        (i) =>
          i.presentacion?.id == item.presentacion?.id &&
          i.precioVenta?.precio == item.precioVenta?.precio &&
          i.precioMonedaId == item.precioMonedaId &&
          // Una línea de combo no absorbe un producto suelto (ni al revés): la venta guarda de qué combo salió.
          (i.comboId ?? null) == (item.comboId ?? null)
      );
    }
    if (index != -1 && index != null) {
      // Al juntar las dos cargas se juntan también sus lotes: antes se sumaba solo la cantidad y lo
      // elegido en la segunda carga se perdía (#892).
      const linea = this.selectedItemList[index];
      this.aplicarLotes(
        linea,
        juntarLotesDeLinea(this.lotesDeLinea(linea, +linea.cantidad), this.lotesDeLinea(item, cantidad))
      );
      linea.cantidad += cantidad;
      // Otro combo igual en la misma venta: la línea cuenta los dos (el reporte de combos vendidos lo lee).
      if (item.comboId != null && this.selectedItemList[index].comboId == item.comboId) {
        this.selectedItemList[index].comboCantidad =
          (this.selectedItemList[index].comboCantidad ?? 0) + (item.comboCantidad ?? 0);
      }
    } else {
      if (item.cantidad > 0) {
        if (item.producto?.envase != null) {
          esperaEnvase = true;
          this.isDialogOpen = true;
          this.dialogReference = this.dialog
            .open(SeleccionarEnvaseDialogComponent, {
              data: {
                envase: item.producto.envase,
                cantidad: item.cantidad * item.presentacion.cantidad,
              },
              disableClose: true,
            })
            .afterClosed()
            .pipe(untilDestroyed(this))
            .subscribe((envaseRes) => {
              this.isDialogOpen = false;
              this.dialogReference = undefined;
              if (envaseRes != null) {
                this.addItem(envaseRes);
              }
              alTerminar?.();
            });
        }
        if (this.isDelivery == true) {
          item.venta = this.selectedDelivery.venta;
          item.activo = true;
          // Con otra moneda del PDV el filial recibe el precio en la moneda de la empresa y el de la moneda del PDV aparte.
          let itemAGuardar: VentaItem = item;
          if (this.esOtraMoneda) {
            const contexto = this.contextoDelivery();
            if (contexto == null) return esperaEnvase;
            itemAGuardar = itemAEmpresa(item, contexto);
          }
          this.ventaService
            .onSaveVentaItem(itemAGuardar.toInput(), false)
            // El aviso lo da el genérico; sin error: el error quedaba sin manejar (#390).
            .subscribe({ error: () => {}, next: (ventaItemRes) => {
              if (ventaItemRes != null) {
                item.id = ventaItemRes.id;
                item.sucursalId = ventaItemRes.sucursalId;
                this.selectedItemList.push(item);
                this.calcularTotales();
                this.actualizarVentaDelivery();
              }
            } });
        } else {
          this.selectedItemList.push(item);
        }
      }
    }
    this.calcularTotales();
    item.cantidad = cantidad;
    if (item.cantidad > 0) this.ultimoAdicionado.push(item);
    this.selectedTipoPrecio = this.tiposPrecios[0];
    this.cantidadControl.setValue(1);
    return esperaEnvase;
  }

  /** Los lotes de un ítem, con su cantidad expresada en unidades (la unidad de los lotes). */
  private lotesDeLinea(item: VentaItem, cantidad: number): LotesDeLinea {
    const porPresentacion = item.presentacion?.cantidad > 0 ? item.presentacion.cantidad : 1;
    return {
      lotes: item.lotes,
      info: item.lotesInfo,
      etiqueta: item.lotesEtiqueta,
      automatico: item.loteAutomatico,
      unidades: (+cantidad || 0) * porPresentacion
    };
  }

  private aplicarLotes(item: VentaItem, res: LotesResultado): void {
    item.lotes = res.lotes;
    item.lotesInfo = res.info;
    item.lotesEtiqueta = res.etiqueta;
    item.lotesEtiquetaCompleta = res.etiquetaCompleta;
    item.loteAutomatico = res.automatico;
  }

  /**
   * Contexto para guardar en un delivery con otra moneda del PDV. Una venta tiene una sola cotización (la de cuando
   * se armó): un delivery ya guardado la conserva; uno nuevo toma la de ahora. null = no se puede (sin cotización).
   */
  private contextoDelivery(): ContextoMonedaPdv | null {
    const empresa = this.monedaEmpresa();
    const guardada = this.selectedDelivery?.venta?.cotizacion;
    const cot = guardada != null && guardada > 0 ? Number(guardada) : cotizacionEmpresa(this.monedaPdv, empresa);
    if (cot == null) {
      this.notificacionSnackbar.openWarn(
        `La moneda del PDV (${this.monedaPdv?.denominacion ?? ""}) no tiene cotización cargada: no se puede guardar el delivery.`,
        8
      );
      return null;
    }
    return { monedaPdv: this.monedaPdv, empresa, cot, cambioRs: this.cambioRs, cambioDs: this.cambioDs };
  }

  /** Guarda el total de la venta del delivery (saveVenta2) después de agregar o quitar ítems. */
  private actualizarVentaDelivery(): void {
    let venta = new Venta();
    Object.assign(venta, this.selectedDelivery.venta);
    venta.totalGs = this.totalGs;
    venta.totalRs = this.cambioRs ? this.totalGs / this.cambioRs : null;
    venta.totalDs = this.cambioDs ? this.totalGs / this.cambioDs : null;
    venta.delivery = this.selectedDelivery;
    if (this.esOtraMoneda) {
      // El total está en la moneda del PDV: se guarda su equivalente en la de la empresa y la moneda del PDV aparte.
      const contexto = this.contextoDelivery();
      if (contexto == null) return;
      aplicarMonedaALaVenta(venta, contexto);
    }
    this.ventaService.onSaveVenta2(venta.toInput(), false).subscribe();
  }

  removeItem(event: any) {
    this.mostrarPrecios = false;
    let item = event["item"];
    let index = event["i"];

    if (item == null && index == null) {
      this.dialogReference = this.confirmDialogService
        .confirm("Atención!!", "Realmente desea eliminar la lista de itens?")
        .pipe(untilDestroyed(this))
        .subscribe((res) => {
          if (res) {
            if (this.isDelivery) {
              // En delivery se borran los ítems del delivery (selectedItemList), no el carrito
              // del PDV, que se conserva para cuando se salga del delivery (#313).
              [...this.selectedItemList].forEach((itm) => {
                this.ventaService
                  .onDeleteVentaItem(itm.id, itm.sucursalId, false)
                  .subscribe((res) => {
                    if (res) {
                      const i = this.selectedItemList.indexOf(itm);
                      if (i != -1) this.selectedItemList.splice(i, 1);
                      this.calcularTotales();
                      this.actualizarVentaDelivery();
                    }
                  });
              });
            } else {
              if (this.isAuxiliar) {
                this.itemList2 = [];
              } else {
                this.itemList = [];
              }
              this.selectedItemList = this.carritoActivo();
              this.calcularTotales();
            }
          }
          this.dialogReference = undefined;
        });
    } else {
      if (item?.id != null && item?.sucursalId != null) {
        this.ventaService
          .onDeleteVentaItem(item.id, item.sucursalId, false)
          .subscribe((res) => {
            if (res) {
              this.selectedItemList.splice(index, 1);
              this.calcularTotales();
            }
          });
      } else {
        this.selectedItemList.splice(index, 1);
        this.calcularTotales();
      }
    }
  }

  editItem(event: any) {
    this.mostrarPrecios = false;
    this.notificacionSnackbar.openWarn(
      "El descuento debe aplicarse desde la pantalla de pago (F12)."
    );
  }

  crearItem(eventData: any, index?) {
    this.mostrarPrecios = false;
    if (this.avisarSiCargaCombo()) return;
    let producto = eventData["producto"];
    let texto = eventData["texto"];
    let cantidad = eventData["cantidad"];
    let item: VentaItem = new VentaItem();
    let selectedCodigo: Codigo;
    let selectedPresentacion = eventData["presentacion"];
    let precio = eventData["precio"];
    item.cantidad = cantidad;
    item.producto = producto;
    item.precioCosto = producto?.costo?.costoMedio || producto?.costo?.ultimoPrecioCompra;

    if (selectedPresentacion == null) {
      if (texto != null) {
        item.presentacion = producto?.presentaciones.find((p) => {
          p.codigos.find((c) => {
            if (c.codigo == texto) {
              selectedCodigo = c;
              selectedPresentacion = p;
            }
          });
        });
        item.presentacion = selectedPresentacion;
      } else {
        item.presentacion = producto?.presentaciones.find(
          (p) => p.principal == true && p.activo == true
        );
      }
    } else {
      item.presentacion = selectedPresentacion;
    }

    if (precio == null) {
      item.precioVenta = this.elegirPrecio(item.presentacion);
    } else {
      item.precioVenta = precio;
    }

    if (item.presentacion == null || item.precioVenta == null) {
      this.notificacionSnackbar.notification$.next({
        texto: "El producto no tiene precio",
        duracion: 2,
        color: NotificacionColor.warn,
      });
    } else if (!tienePrecioVendible(item.precioVenta)) {
      this.avisarSinPrecioVendible(item);
    } else {
      this.agregarConLote(item);
    }
    this.buscadorFocusSub.next();
    this.cantidadControl.setValue(1);
  }

  /**
   * El precio con que se vende una presentación escaneada: el principal, o con `modo` MIXTO/ONLY el primero de los
   * tipos de precio de esta caja y, si no hay, el principal. Nunca un precio en cero ni uno reservado a clientes.
   */
  private elegirPrecio(presentacion: Presentacion): PrecioPorSucursal {
    const vendible = (p: PrecioPorSucursal) => p.activo == true && tienePrecioVendible(p) && !esReservado(p);
    const principal = () => presentacion?.precios?.find((p) => p.principal == true && vendible(p));
    if (this.filteredPrecios == null || this.modoPrecio == "NOT") return principal();
    if (this.modoPrecio?.includes("MIXTO") || this.modoPrecio?.includes("ONLY")) {
      return presentacion?.precios?.find((p) => this.filteredPrecios.includes(p.tipoPrecio?.descripcion) && vendible(p))
        ?? principal();
    }
    return undefined;
  }

  /** Desde el buscador: un producto que llega mientras se carga un combo se rechaza con aviso. */
  agregarDesdeBuscador(item: VentaItem): void {
    if (this.avisarSiCargaCombo()) return;
    this.agregarConLote(item);
  }

  private avisarSiCargaCombo(): boolean {
    if (!this.cargandoCombo) return false;
    this.notificacionSnackbar.openWarn("Se está cargando un combo: vuelva a cargar el producto en un momento.", 3);
    return true;
  }

  /**
   * Un combo leído en el buscador (`3*00001` = 3 canastas). Todo o nada: si no se puede cargar entero no se carga
   * nada y se dice por qué. Los ítems entran de a uno, cada uno con su diálogo de lote o de envase si lo tiene.
   */
  onCombo(evento: { combo: Combo; cantidad: number }): void {
    const combo = evento?.combo;
    if (combo == null || this.avisarSiCargaCombo()) return;
    const nombre = `Combo ${combo.descripcion ?? combo.codigo}`;
    const cantidad = +evento.cantidad;
    let motivo: string = null;
    if (this.isDelivery) {
      // En delivery cada ítem se guarda en el servidor: un combo a medias quedaría guardado.
      motivo = "no se carga en un delivery; agregue los productos uno por uno.";
    } else if (this.verificandoPrecios) {
      motivo = "se están verificando los precios; vuelva a intentar en un momento.";
    } else if (this.pidiendoClienteParaFacturar) {
      motivo = "cargue el cliente o cancele antes de agregar productos.";
    } else if (this.isDialogOpen) {
      motivo = "cierre el diálogo abierto y vuelva a intentar.";
    } else if (!(cantidad > 0) || !isInt(cantidad)) {
      motivo = "la cantidad de combos tiene que ser un número entero.";
    }
    if (motivo != null) {
      this.notificacionSnackbar.openWarn(`${nombre}: ${motivo}`, 5);
      return;
    }
    const { items, sinPrecio, precioDelCombo } = armarItemsDeCombo(combo, cantidad, (p) => this.elegirPrecio(p),
      (p) => !this.esOtraMoneda && claveMonedaDePrecio(p?.id, this.preciosEnOtraMoneda) == null);
    if (sinPrecio.length > 0) {
      this.notificacionSnackbar.openWarn(
        `${nombre} no se cargó: sin precio válido en ${sinPrecio.join(", ")}. Avise al encargado.`, 8);
      return;
    }
    if (items.length === 0) {
      this.notificacionSnackbar.openWarn(`${nombre} no tiene productos.`, 5);
      return;
    }
    this.cargandoCombo = true;
    const siguiente = (i: number) => {
      if (i >= items.length) {
        this.cargandoCombo = false;
        if (precioDelCombo === "noRebaja") {
          this.notificacionSnackbar.openWarn(`${nombre}: la suma de hoy no supera su precio, se cobra la suma. Avise al encargado.`, 6);
        } else if (precioDelCombo === "otraMoneda") {
          this.notificacionSnackbar.openWarn(`${nombre}: el precio del combo es en guaraníes; en otra moneda se cobra la suma.`, 6);
        } else {
          this.notificacionSnackbar.openSucess(`${nombre}: ${items.length} ítems agregados`, 3);
        }
        this.buscadorFocusSub.next();
        return;
      }
      try {
        this.agregarConLote(items[i], () => siguiente(i + 1));
      } catch (e) {
        // Una excepción no puede dejar el PDV bloqueado: se suelta la bandera y se avisa.
        this.cargandoCombo = false;
        this.notificacionSnackbar.openWarn(`${nombre}: se cortó al agregar ${items[i].producto?.descripcion}. Revise el carrito.`, 8);
        console.error(e);
      }
    };
    siguiente(0);
  }

  private avisarSinPrecioVendible(item: VentaItem): void {
    const nombre = item?.producto?.descripcion ?? "El producto";
    this.notificacionSnackbar.openWarn(`${nombre} no tiene un precio válido. Avise al encargado.`, 5);
  }

  /**
   * Un ítem recuperado de una venta guardada o de un delivery abierto no pasó por `addItem`: si
   * está en cero no se cobra hasta quitarlo.
   */
  private carritoConPrecioEnCero(): boolean {
    const enCero = itemConPrecioEnCero(this.selectedItemList);
    if (enCero == null) return false;
    const nombre = enCero.producto?.descripcion ?? "Un producto";
    this.notificacionSnackbar.openWarn(`${nombre} está a precio cero: quítelo del carrito para cobrar.`, 6);
    return true;
  }

  cambiarTipoPrecio(tipo) {
    this.selectedTipoPrecio = this.tiposPrecios.find((tp) => tp.id == tipo);
  }

  private avisarErrorAlGuardar(err: any, texto: string): void {
    console.error("Error al guardar la venta:", err);
    this.notificacionSnackbar.notification$.next({
      color: NotificacionColor.danger,
      texto,
      duracion: 10,
    });
  }

  /**
   * El filial rechazó la venta porque lleva factura electrónica sin nombre y llega a 7.000.000: no guardó
   * nada. Se pide el cliente y se reenvía la misma venta con el mismo cobro, sin volver a cobrar (#473).
   */
  private pedirClienteYReintentar(
    venta: Venta,
    cobro,
    ticket,
    facturar,
    pedidos: number,
    sorteoCliente: SorteoClienteInput | null = null
  ): void {
    // Mientras se elige el cliente no se vende ni se toca el carrito: F8/F11 y el buscador miran esto.
    this.isDialogOpen = true;
    this.pidiendoClienteParaFacturar = true;
    this.dialog
      .open(ClienteParaFacturaDialogComponent, {
        data: { totalGs: cobro?.totalGs ?? venta.totalGs },
        autoFocus: true,
        restoreFocus: true,
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((cliente: Cliente) => {
        this.isDialogOpen = false;
        this.pidiendoClienteParaFacturar = false;
        if (cliente?.id == null) {
          this.avisarVentaSinGuardarPorCliente("La venta no se guardó: falta el cliente para facturar.");
          this.buscadorFocusSub.next();
          return;
        }
        venta.cliente = cliente;
        // El sorteo ya se decidió en el primer intento: no se vuelve a preguntar.
        this.onSaveVenta(venta, cobro, ticket, facturar, null, null, null, pedidos + 1, sorteoCliente)?.subscribe();
      });
  }

  /**
   * La venta quedó sin guardar por falta de cliente. Un cobro con tarjeta ya pasado por el POS se
   * descarta acá con aviso: si quedara pendiente se registraría contra la próxima venta que se guarde.
   */
  private avisarVentaSinGuardarPorCliente(texto: string): void {
    this.notificacionSnackbar.notification$.next({
      color: NotificacionColor.warn,
      texto,
      duracion: 6,
    });
    if (this._pendingTarjetaPagos?.length > 0) {
      this._pendingTarjetaPagos = [];
      this.isDialogOpen = true;
      this.dialogoService
        .confirm(
          "Atención!!",
          "Hay un cobro con tarjeta ya pasado y la venta no se guardó.",
          "Avise al encargado antes de volver a cobrar esta venta.",
          null,
          false
        )
        .pipe(untilDestroyed(this))
        .subscribe(() => {
          this.isDialogOpen = false;
          this.buscadorFocusSub.next();
        });
    }
  }

  /** Carrito del PDV activo. Fuera de delivery, selectedItemList siempre apunta a este array. */
  private carritoActivo(): VentaItem[] {
    return this.isAuxiliar ? this.itemList2 : this.itemList;
  }

  /**
   * Sale del modo delivery y vuelve a mostrar el carrito del PDV activo sin vaciarlo: si tenía ítems
   * eran de otra venta en curso. Cuando un delivery se arma desde el carrito, ese carrito ya se vació
   * al guardarlo (vaciarCarritoGuardadoEnDelivery) (#313).
   */
  private volverAlCarritoActivo(): void {
    this.isDelivery = false;
    this.selectedDelivery = null;
    this.selectedItemList = this.carritoActivo();
    this.selectedTipoPrecio = this.tiposPrecios[0];
    this.calcularTotales();
  }

  /**
   * El delivery nuevo se armó con el mismo array del carrito activo (onDeliveryClick) y ya se guardó
   * con esos ítems. Se vacía en el lugar, no reasignando, para que el carrito y data.delivery de la
   * lista queden vacíos a la vez y un segundo «Nuevo delivery» no reenvíe los ítems.
   */
  private vaciarCarritoGuardadoEnDelivery(): void {
    this.selectedDelivery?.venta?.ventaItemList?.splice(0);
    this.calcularTotales();
  }

  pdvAuxiliarClick() {
    if (this.isDelivery) {
      this.volverAlCarritoActivo();
    } else {
      if (!this.isAuxiliar) {
        this.isAuxiliar = true;
        this.selectedItemList = this.itemList2;
        this.calcularTotales();
      } else {
        this.isAuxiliar = false;
        this.selectedItemList = this.itemList;
        this.calcularTotales();
      }
    }
    this.buscadorFocusSub.next();
  }

  onPagoClick() {
    if (this.modoConsulta || this.guardandoVenta || this.verificandoPrecios) return;
    if (!(this.selectedItemList?.length > 0)) return;
    this.conPreciosVerificados(() => this.abrirPago());
  }

  /** El cobro de siempre (Pago F12), una vez verificada la moneda de los precios del carrito (#709). */
  private abrirPago() {
    if (this.modoConsulta || this.guardandoVenta) return;
    if (this.pdvSinValidar()) return;
    // Sin ítems no se abre el diálogo, y isDialogOpen solo se resetea al cerrarlo:
    // marcarlo igual dejaba todos los atajos de teclado muertos.
    if (!(this.selectedItemList?.length > 0)) return;
    if (this.carritoConPrecioEnCero()) return;
    if (this.selectedDelivery?.cobroIncierto) {
      // Reusaría los cobros en memoria, sin la línea sin confirmar: se podría cobrar dos veces (#390)
      this.notificacionSnackbar.openWarn("Un cobro de este delivery quedó sin confirmar: abrilo de nuevo desde la lista de deliverys.", 8);
      return;
    }
    this.isDialogOpen = true;
    this.mostrarPrecios = false;
    if (this.selectedItemList?.length > 0) {
      let descuento = 0;
      this.selectedItemList.forEach((vi) => {
        descuento += vi.cantidad * vi.valorDescuento;
      });
      this.dialogReference = this.dialog
        .open(PagoTouchComponent, {
          autoFocus: true,
          restoreFocus: true,
          data: {
            valor: this.totalGs,
            itemList: this.selectedItemList,
            descuento: descuento,
            delivery: this.selectedDelivery,
            // Con otra moneda del PDV el pago trabaja en ella (valor ya esta en esa moneda).
            monedaBase: this.esOtraMoneda ? this.monedaPdv : undefined,
          },
          width: "90vw",
          height: "80vh",
        })
        .afterClosed()
        .pipe(untilDestroyed(this))
        .subscribe((res) => {
          this.isDialogOpen = false;
          if (res != null) {
            let response: PagoResponseData = res;
            let venta = new Venta();
            venta.totalGs = this.totalGs;
            venta.totalRs = this.cambioRs ? this.totalGs / this.cambioRs : null;
            venta.totalDs = this.cambioDs ? this.totalGs / this.cambioDs : null;
            venta.ventaItemList = this.selectedItemList;
            venta.caja = this.cajaService?.selectedCaja;
            venta.cliente = response.cliente;
            let cobro = new Cobro();
            cobro.totalGs = this.totalGs;
            cobro.cobroDetalleList = [];
            // cobroDetalle.
            if (response.cobroDetalleList != null) {
              response.cobroDetalleList.forEach((cobroDetalle) => {
                if (cobroDetalle.descuento) {
                  cobro.totalGs -= cobroDetalle.valor;
                }
                if (cobroDetalle.aumento)
                  cobroDetalle.valor = cobroDetalle.valor * -1;
                cobro.cobroDetalleList.push(cobroDetalle);
              });
            }
            let ventaCredito: VentaCredito = res["ventaCredito"];
            let ventaCreditoCuotaInputList: VentaCreditoCuotaInput[] =
              res["itens"];
            if (ventaCredito != null) venta.cliente = ventaCredito.cliente;
            // Otra moneda del PDV: lo que se guarda en la moneda de la empresa se calcula acá. El delivery ya tiene
            // su venta guardada en esa moneda (saveVentaDelivery solo toma el id): solo sus líneas de cobro llevan
            // la cotización de su moneda.
            if (!this.isDelivery && !this.aplicarMonedaDelPdv(venta, cobro)) {
              if (response.facturaLegalId != null) {
                this.cerrarFacturaLigada(response.facturaLegalId, null, response.facturaImpresionPendiente);
              }
              this.buscadorFocusSub.next();
              return;
            }
            if (this.isDelivery && this.esOtraMoneda) {
              completarCotizacionDeLineas(cobro, this.monedaEmpresa());
            }
            if (this.isDelivery) {
              venta.id = this.selectedDelivery.venta.id;
              venta.ventaItemList = this.selectedDelivery.venta.ventaItemList;
              cobro.id = this.selectedDelivery.venta.cobro.id;
              venta.cobro = cobro;
              venta.delivery = this.selectedDelivery;

              // Los toInput() corren antes de que exista el observable: si lanzan, el finalize no
              // llega a conectarse y guardandoVenta quedaría en true para siempre (#316).
              let guardadoDelivery$: Observable<any>;
              this.guardandoVenta = true;
              try {
                guardadoDelivery$ = this.ventaService.onSaveVentaDelivery(
                  venta.toInput(),
                  this.selectedDelivery.toInput(),
                  cobro.toItemInputList(),
                  ventaCredito != null ? ventaCredito.toInput() : null,
                  ventaCredito != null ? ventaCreditoCuotaInputList : null,
                  false
                );
              } catch (err) {
                this.guardandoVenta = false;
                if (response?.facturaLegalId != null) {
                  this.cerrarFacturaLigada(response.facturaLegalId, null, response.facturaImpresionPendiente);
                }
                this.avisarErrorAlGuardar(err, "No se pudo guardar el delivery. Verifique antes de continuar.");
              }
              guardadoDelivery$
                ?.pipe(
                  untilDestroyed(this),
                  finalize(() => (this.guardandoVenta = false))
                )
                .subscribe({
                  next: (ventaDeliveryRes) => {
                    this.registrarPagosConTarjeta(response?.tarjetaPagos, venta.id);
                    // «Finalizar con factura» también se usa en delivery: la factura ligada se emitió antes y
                    // esta rama no la vinculaba (#501)
                    if (response?.facturaLegalId != null) {
                      this.cerrarFacturaLigada(response.facturaLegalId, venta.id, response.facturaImpresionPendiente);
                    }
                    this.volverAlCarritoActivo();
                  },
                  error: (err) => {
                    console.error("Error al guardar el delivery:", err);
                    // Siempre se sale del delivery: quedarse y volver a pagar abre el cobro sin las líneas ya guardadas
                    // y las duplica (visto en la prueba de runtime). Reabrirlo desde la lista las trae del filial (#501).
                    // La factura de «Finalizar con factura» ya se emitió y quedó sin venta: reintentar con factura emitiría otra
                    const conFactura = response?.facturaLegalId != null;
                    if (conFactura) this.cerrarFacturaLigada(response.facturaLegalId, null, response.facturaImpresionPendiente);
                    if (erroresDeRechazo(err) != null) {
                      // El genérico ya mostró el motivo y no se aplicó nada
                      if (conFactura) {
                        this.notificacionSnackbar.notification$.next({
                          color: NotificacionColor.danger,
                          texto: "El delivery no se cobró, pero la factura ya se emitió: no emitas otra. Avisá al encargado antes de reabrirlo.",
                          duracion: 10,
                        });
                      } else {
                        this.notificacionSnackbar.openWarn("El delivery no se cobró. Reabrilo desde la lista de deliverys para reintentar.", 6);
                      }
                    } else {
                      // Sin respuesta pudo haberse cobrado, y el filial no frena un segundo cobro (vuelve a crear el crédito).
                      // Si se aplicó, los cobros con tarjeta no quedaron registrados: registrarPagosConTarjeta va en el next.
                      let texto = "No se pudo confirmar si se cobró el delivery: no lo cobres de nuevo. Revisalo en la lista de deliverys antes de seguir.";
                      if (conFactura) texto += " La factura ya se emitió: no emitas otra y avisá al encargado.";
                      if (response?.tarjetaPagos?.length) texto += " Si se cobró, registrá a mano el cobro con tarjeta en el cierre de caja.";
                      this.notificacionSnackbar.notification$.next({
                        color: NotificacionColor.danger,
                        texto,
                        duracion: 12,
                      });
                    }
                    this.volverAlCarritoActivo();
                  },
                });

              // this.onSaveVenta(
              //   venta,
              //   cobro,
              //   response.ticket == true,
              //   !response?.facturado,
              //   ventaCredito?.toInput(),
              //   ventaCreditoCuotaInputList
              // ).subscribe((ventaRes) => {
              //   this.resetForm();
              //   this.calcularTotales();
              // });
            } else {
              this._pendingTarjetaPagos = response?.tarjetaPagos ?? [];
              this.onSaveVenta(
                venta,
                cobro,
                response.ticket == true,
                !response?.facturado,
                ventaCredito?.toInput(),
                ventaCreditoCuotaInputList,
                response?.facturaLegalId,
                0,
                undefined,
                response?.facturaImpresionPendiente
              ).subscribe((ventaRes) => { });
            }
            this.dialogReference = undefined;
          } else if (this.isDelivery) {
            this.volverAlCarritoActivo();
          }
          this.buscadorFocusSub.next();
        });
    }
  }

  /**
   * Cierra la factura de «Finalizar con factura», emitida antes de que la venta existiera: la vincula a la venta si
   * se guardó y, si se emitió sin imprimir (`imprimir`), la imprime recién ahora, con el cobro ya guardado (filial
   * #301: el ticket muestra cómo se pagó). Sale el papel aunque la venta o el vínculo fallen, como antes de #301:
   * sin respuesta la venta pudo haberse guardado y el cliente se iría sin comprobante.
   */
  private cerrarFacturaLigada(facturaLegalId: number, ventaId: number | null, imprimir: boolean): void {
    if (ventaId == null) {
      if (imprimir) this.imprimirFacturaLigada(facturaLegalId, null);
      return;
    }
    this.vincularFacturaManual(facturaLegalId, ventaId, (vinculada) => {
      if (imprimir) this.imprimirFacturaLigada(facturaLegalId, vinculada ? ventaId : null);
    });
  }

  /**
   * Vinculada, por la venta: `reimprimirVenta` del filial imprime su factura y existe en todas las versiones. Sin
   * venta, por el id de la factura (`reimprimirFacturaLegal`, filial #301 en adelante).
   */
  private imprimirFacturaLigada(facturaLegalId: number, ventaId: number | null): void {
    if (ventaId == null) {
      this.facturaLegalService.onImprimirFacturaLigada(facturaLegalId, this.mainService.sucursalActual?.id);
      return;
    }
    this.ventaService.onReimprimirVenta(ventaId, false).subscribe({
      error: (err) => {
        console.error("Error al imprimir la factura de la venta:", err);
        this.notificacionSnackbar.notification$.next({
          color: NotificacionColor.warn,
          texto: "La venta y la factura se guardaron, pero no se pudo confirmar la impresión: si no salió, reimprimila desde la lista.",
          duracion: 8,
        });
      },
    });
  }

  /**
   * Vincula a la venta la factura emitida a mano antes de que la venta existiera («Finalizar con factura»). Si falla,
   * la factura queda sin venta: antes solo quedaba en la consola (#501).
   */
  private vincularFacturaManual(facturaLegalId: number, ventaId: number, alTerminar: (vinculada: boolean) => void): void {
    let vinculada = false;
    // Sin untilDestroyed: si se cierra la pestaña del PDV antes de la respuesta, la factura igual tiene que salir
    this.facturaLegalService
      .onVincularFacturaAVenta(facturaLegalId, ventaId, false)
      .pipe(finalize(() => alTerminar(vinculada)))
      .subscribe({
        next: (res) => (vinculada = res != null && res !== false),
        error: (err) => {
          console.error("Error al vincular factura a la venta:", err);
          this.notificacionSnackbar.notification$.next({
            color: NotificacionColor.warn,
            // En un rechazo el genérico ya dio el motivo; sin respuesta pudo haberse vinculado
            texto: erroresDeRechazo(err) != null
              ? "La venta se guardó, pero la factura no quedó vinculada. Avisá al encargado."
              : "La venta se guardó, pero no se pudo confirmar si se vinculó la factura. Avisá al encargado.",
            duracion: 10,
          });
        },
      });
  }

  /**
   * Crea el registro PENDIENTE de cada tarjeta cobrada y, si ya había un cupón leído en
   * pago-touch (antes de que la venta existiera), lo completa al toque con una segunda
   * mutation — sin diálogos ni polling. Compartido entre venta normal y delivery: antes de
   * hoy, delivery nunca invocaba este bloque (llama a onSaveVentaDelivery, un camino de
   * guardado separado que no pasaba por acá), así que una venta delivery cobrada con tarjeta
   * jamás generaba el registro venta_tarjeta — el pago se guardaba bien, pero el reemplazo del
   * OCR quedaba sin efecto en silencio. Bug preexistente, no introducido por el rediseño de
   * hoy; se corrige acá enganchando el mismo bloque desde los dos lugares.
   */
  private registrarPagosConTarjeta(tarjetaPagos: TarjetaPago[], ventaId: number): void {
    if (!tarjetaPagos?.length || !ventaId) return;

    const sucursalIdQr = this.cajaService.selectedCaja?.sucursalId || this.mainService.sucursalActual?.id;
    const cajaIdQr = this.cajaService.selectedCaja?.id;
    const usuarioId = this.mainService.usuarioActual?.id;

    // Cada pago con su propio resultado: con un forkJoin plano, si fallaba uno se perdían los que sí se crearon
    // (sin completar ni seña), y el aviso decía «no se registró» aunque sin respuesta pudo haberse creado (#501).
    forkJoin(tarjetaPagos.map(pago =>
      this.ventaTarjetaService.onSavePendiente({
        sucursalId: sucursalIdQr,
        ventaId,
        cajaId: cajaIdQr,
        monto: pago.monto,
        estado: 'PENDIENTE',
        terminalPosId: pago.terminalPosId || undefined,
          monedaId: pago.monedaId ?? undefined,
        usuarioId
      }).pipe(
        map(vt => ({ vt, err: null })),
        catchError(err => of({ vt: null, err }))
      )
    )).pipe(untilDestroyed(this)).subscribe({
      next: (resultados) => {
        resultados.forEach(({ vt, err }, index) => {
          if (err != null) {
            this.avisarPagoConTarjetaSinRegistrar(err, tarjetaPagos[index]);
            return;
          }
          if (!vt?.id) return;
          const pago = tarjetaPagos[index];
          const datos = pago.datosCupon;
          if (!datos) {
            // Pospuesto: queda PENDIENTE y el cierre de caja lo va a reclamar. La sena es lo que
            // hace que ese reclamo sea resoluble: sin papel, dos cobros del mismo monto a la misma
            // hora son indistinguibles en la pantalla de conciliacion.
            this.imprimirSenaCupon(vt.id, pago, ventaId, sucursalIdQr, cajaIdQr);
            return;
          }

          this.ventaTarjetaService.onCompletar({
            id: vt.id,
            sucursalId: sucursalIdQr,
            codigoAutorizacion: datos.codigoAutorizacion,
            numeroBoleta: datos.numeroBoleta,
            montoEscaneado: datos.monto,
            monedaId: datos.monedaId,
            identificadorTransaccion: datos.identificadorTransaccion,
            qrCrudo: datos.qrCrudo,
            // De donde salieron los datos. Sin esto la columna queda nula y no hay forma de saber
            // que revisar: un codigo leido por OCR puede tener un caracter mal, uno del lector no.
            origen: datos.origen || (datos.qrCrudo ? 'QR' : undefined),
            // Ata la foto del cupon a la venta. Es lo que impide que la purga de imagenes borre la
            // evidencia de un cobro.
            capturaToken: datos.capturaToken,
            // Los campos propios del proveedor, que no tienen columna: un segundo monto en otra
            // moneda, un STONEID. Sin esto la columna datos_extra quedaba vacia para siempre.
            datosExtra: datos.datosExtra,
          }).pipe(untilDestroyed(this)).subscribe({
            next: () => {
              this.notificacionSnackbar.notification$.next({
                color: NotificacionColor.success,
                texto: `Venta con tarjeta registrada${pago.terminalDescripcion ? ' (' + pago.terminalDescripcion + ')' : ''}.`,
                duracion: 3,
              });
            },
            error: (err) => {
              // El cupón ya se leyó bien en pago-touch; si esto falla es un problema del
              // lado del servidor (por ejemplo, alguien más ya la completó). El registro
              // queda PENDIENTE — no se pierde el cobro, solo el registro.
              // Termina igual de pendiente que el pospuesto, asi que necesita el mismo papel: es
              // el caso donde MENOS lo espera el cajero, que ya vio el cupon leido en pantalla.
              this.imprimirSenaCupon(vt.id, pago, ventaId, sucursalIdQr, cajaIdQr);
              this.notificacionSnackbar.notification$.next({
                color: NotificacionColor.warn,
                texto: `No se pudo registrar la venta con tarjeta${pago.terminalDescripcion ? ' de ' + pago.terminalDescripcion : ''}: ${mensajeDeError(err, 'error desconocido')}.`,
                duracion: 6,
              });
            },
          });
        });
      },
    });
  }

  /**
   * Un pago con tarjeta cuyo registro PENDIENTE no se pudo crear. En un rechazo no hay fila, así que no hay
   * `ventaTarjetaId` ni seña posible y el cierre de caja no lo va a reclamar: hay que registrarlo a mano. Sin
   * respuesta la fila pudo haberse creado: se revisa en el cierre antes de cargarla (#501).
   */
  private avisarPagoConTarjetaSinRegistrar(err: any, pago: TarjetaPago): void {
    console.error('[VentaTarjeta] Error al crear el registro pendiente:', err);
    const terminal = pago?.terminalDescripcion ? ` (${pago.terminalDescripcion})` : '';
    this.notificacionSnackbar.notification$.next({
      color: NotificacionColor.danger,
      texto: erroresDeRechazo(err) != null
        ? `La venta se guardó, pero NO se registró el cobro con tarjeta${terminal}. Anotá el cupón y registralo a mano desde el cierre de caja.`
        : `La venta se guardó, pero no se pudo confirmar si se registró el cobro con tarjeta${terminal}. Revisalo en el cierre de caja; si no aparece, registralo a mano.`,
      duracion: 12,
    });
  }

  /**
   * Imprime la seña de un cobro con tarjeta que quedó sin cupón.
   *
   * Nunca bloquea ni interrumpe: la venta ya se guardó y el cobro ya se cobró. Si el papel no sale,
   * lo único que cambia es que ese cobro hay que buscarlo a mano al conciliar, y eso se avisa.
   */
  private imprimirSenaCupon(
    ventaTarjetaId: number,
    pago: TarjetaPago,
    ventaId: number,
    sucursalId: number,
    cajaId: number,
  ): void {
    this.ventaTarjetaService.onImprimirSena({
      ventaId,
      ventaTarjetaId,
      sucursalId,
      cajaId,
      cajero: this.mainService.usuarioActual?.nickname,
      terminal: pago.terminalDescripcion,
      monto: pago.monto,
      monedaSimbolo: pago.monedaSimbolo,
      decimales: pago.monedaDecimales,
    }).pipe(untilDestroyed(this)).subscribe({
      next: (impreso) => {
        if (impreso) return;
        this.notificacionSnackbar.notification$.next({
          color: NotificacionColor.warn,
          texto: 'No se pudo imprimir el comprobante del cobro con tarjeta (venta ' + ventaId
            + ', cobro ' + ventaTarjetaId + '). Anotá esos números en el cupón.',
          duracion: 10,
        });
      },
      error: (err) => {
        // El motivo va en el aviso: el caso más común no es que la impresora falle sino que esta
        // caja no tenga ninguna configurada, y "no se pudo imprimir" no lleva a nadie a
        // Configuración.
        this.notificacionSnackbar.notification$.next({
          color: NotificacionColor.warn,
          texto: mensajeDeError(err, 'No se pudo imprimir el comprobante del cobro con tarjeta.')
            + ' Anotá venta ' + ventaId + ' y cobro ' + ventaTarjetaId + ' en el cupón.',
          duracion: 10,
        });
      },
    });
  }

  resetForm() {
    if (!this.isAuxiliar) {
      this.itemList = [];
      this.selectedItemList = this.itemList;
    } else {
      this.itemList2 = [];
      this.selectedItemList = this.itemList2;
    }
    this.selectedTipoPrecio = this.tiposPrecios[0];
    this.totalGs = 0;
    this.descuentoGs = 0;
    this.calcularEquivalente();
  }

  onTicketClick(ticket?: boolean) {
    if (this.modoConsulta || this.guardandoVenta || this.verificandoPrecios || this.disableCobroRapido) return;
    // Sin ítems o en delivery no hay nada que verificar: el cuerpo de siempre decide (devuelve el foco).
    if (!(this.selectedItemList?.length > 0) || this.isDelivery) {
      this.cobrarTicket(ticket);
      return;
    }
    this.conPreciosVerificados(() => this.cobrarTicket(ticket));
  }

  /** El cobro rápido de siempre (F8 / F11), una vez verificada la moneda de los precios del carrito (#709). */
  private cobrarTicket(ticket?: boolean) {
    if (this.modoConsulta || this.guardandoVenta) return;
    if (this.pdvSinValidar()) return;
    // Sin ítems el filial guarda igual una venta CONCLUIDA en 0 (y puede entrar en la
    // facturación silenciosa); en delivery se cobra con onPagoClick, no por acá (#312).
    if (!(this.selectedItemList?.length > 0) || this.isDelivery) {
      this.buscadorFocusSub.next();
      return;
    }
    if (this.carritoConPrecioEnCero()) return;
    // Evita reentradas mientras se procesa un cobro rápido en curso.
    if (this.disableCobroRapido) return;
    this.disableCobroRapido = true;
    // try/finally: pase lo que pase (ej. monedas no cargadas), el flag se
    // resetea siempre y los botones NUNCA quedan bloqueados.
    try {
      // Guarda: la moneda base del cobro (la del PDV; el guaraní salvo Fase 4) debe estar cargada para armar el
      // cobro. Si las monedas no se cargaron (query al filial falló), avisar
      // y salir; el finally destraba los botones para reintentar.
      const idBase = this.monedaDeCobro()?.id;
      const monedaGuarani = this.esOtraMoneda
        ? this.monedas?.find((m) => idBase != null && String(m.id) === String(idBase))
        : this.monedas?.find((m) => m.denominacion == "GUARANI");
      if (monedaGuarani == null) {
        this.notificacionSnackbar.notification$.next({
          texto:
            "No se pudieron cargar las monedas. Reintente en unos segundos.",
          color: NotificacionColor.warn,
          duracion: 3,
        });
        return;
      }
      // Cambio de la moneda base: 1 si es el guaraní. Fallback defensivo.
      const cambioGuarani =
        monedaGuarani.cambio != null ? monedaGuarani.cambio : 1;

      //guardar la compra, si la compra se guardo con exito, imprimir ticket y resetForm()
      let venta = new Venta();
      venta.formaPago = this.formaPagoService.formaPagoList.find(
        (f) => f.descripcion == "EFECTIVO"
      );
      let descuento = 0;
      venta.totalGs = this.totalGs;
      // Conversión a moneda extranjera solo si hay cotización válida; si no,
      // dejar null (desconocido) en vez de un 1:1 engañoso. No frena la venta.
      venta.totalRs = this.cambioRs ? this.totalGs / this.cambioRs : null;
      venta.totalDs = this.cambioDs ? this.totalGs / this.cambioDs : null;
      venta.ventaItemList = this.selectedItemList;
      venta.caja = this.cajaService?.selectedCaja;
      // valorDescuento es unitario (descuento_unitario en el filial), como lo cuentan el pago y calcularTotales.
      this.selectedItemList.forEach((vi) => {
        // || 0: un descuento indefinido no puede dejar el pago en NaN.
        descuento += +vi.cantidad * (+vi.valorDescuento || 0);
      });
      // Como el Pago (F12): el cobro y la línea de efectivo van netos del descuento; la venta queda en el bruto.
      let cobro = new Cobro();
      cobro.totalGs = this.totalGs - descuento;
      let cobroDetalle = new CobroDetalle();
      cobroDetalle.moneda = monedaGuarani;
      cobroDetalle.cambio = cambioGuarani;
      cobroDetalle.formaPago = this.formaPagoList.find(
        (f) => f.descripcion == "EFECTIVO"
      );
      cobroDetalle.descuento = false;
      cobroDetalle.aumento = false;
      cobroDetalle.vuelto = false;
      cobroDetalle.pago = true;
      cobroDetalle.valor = this.totalGs - descuento;
      cobro.cobroDetalleList = [cobroDetalle];
      if (descuento > 0) {
        let cobroDetalleDesc = new CobroDetalle();
        cobroDetalleDesc.moneda = monedaGuarani;
        cobroDetalleDesc.cambio = cambioGuarani;
        cobroDetalleDesc.formaPago = this.formaPagoList.find(
          (f) => f.descripcion == "EFECTIVO"
        );
        cobroDetalleDesc.descuento = true;
        cobroDetalleDesc.aumento = false;
        cobroDetalleDesc.vuelto = false;
        cobroDetalleDesc.pago = false;
        cobroDetalleDesc.valor = descuento;
        cobro.cobroDetalleList.push(cobroDetalleDesc);
      }
      // cobroDetalle.
      if (!this.aplicarMonedaDelPdv(venta, cobro)) return;
      this.onSaveVenta(venta, cobro, ticket).subscribe().unsubscribe();
    } finally {
      this.disableCobroRapido = false;
      this.buscadorFocusSub.next();
    }
  }

  onSaveVenta(
    venta: Venta,
    cobro,
    ticket,
    facturar?,
    ventaCreditoInput?,
    ventaCreditoCuotaInputList?,
    facturaLegalId?: number,
    pedidosCliente = 0,
    sorteoPrevio?: SorteoClienteInput | null,
    imprimirFacturaLigada = false
  ): Observable<Venta> {
    if (facturar == null) {
      // Solo el Cobro Rapido + Ticket (F11) pide factura explicita. Para el Cobro
      // Rapido a secas (F8) hay que mandar null, NO false: el filial interpreta
      // facturar=false como "el frontend ya emitio una factura manual" y saltea la
      // facturacion silenciosa, dejando la venta sin comprobante. Con null cae en la
      // rama de facturaCountDown y factura como corresponde.
      facturar = ticket == true ? true : null;
    }
    if (this.isDelivery) venta.delivery = this.selectedDelivery;
    if (this.modoConsulta) return;
    // Precio reservado para clientes: el cobro rápido (F8/F11) no pasa por el diálogo de cobro. Misma regla que la
    // filial (cliente del convenio o, si no, el de la venta); null = no se guardó, como los demás rechazos.
    const reservados = itemsBloqueados(venta?.ventaItemList, ventaCreditoInput?.clienteId ?? venta?.cliente?.id);
    if (reservados.length > 0) {
      this.notificacionSnackbar.openWarn(mensajeBloqueo(reservados), 8);
      if (facturaLegalId != null) this.cerrarFacturaLigada(facturaLegalId, null, imprimirFacturaLigada);
      return of(null);
    }
    // Foto de los ítems: la lista es la del carrito vivo, y si el filial pide el cliente la venta se
    // reenvía con el total y el cobro de este intento (#473).
    if (venta.ventaItemList != null) venta.ventaItemList = [...venta.ventaItemList];
    return new Observable((obs) => {
      // Se levanta acá, dentro del observable y después del chequeo de modoConsulta, y se baja en el
      // finalize del pipe interno: onTicketClick hace .subscribe().unsubscribe() sobre este observable
      // y un finalize externo lo bajaría en el mismo tick (#316).
      this.guardandoVenta = true;
      // El cuerpo de siempre, con el participante del sorteo (null = no participa).
      const guardar = (sorteoCliente: SorteoClienteInput | null) => {
        let guardado$: Observable<any>;
        try {
          // VentaService.onSaveVenta arma los toInput() antes de devolver el observable.
          guardado$ = this.ventaTouchServive.onSaveVenta(
            venta,
            cobro,
            ticket || ventaCreditoInput != null,
            ventaCreditoInput,
            ventaCreditoCuotaInputList,
            facturar,
            false,
            sorteoCliente
          );
        } catch (err) {
          this.guardandoVenta = false;
          if (facturaLegalId != null) this.cerrarFacturaLigada(facturaLegalId, null, imprimirFacturaLigada);
          this.avisarErrorAlGuardar(
            err,
            facturaLegalId != null
              ? "No se pudo guardar la venta y la factura ya fue emitida. Avise al encargado antes de continuar."
              : "No se pudo guardar la venta. Verifique antes de continuar."
          );
          obs.next(null);
          return;
        }
        guardado$
          .pipe(
            untilDestroyed(this),
            finalize(() => (this.guardandoVenta = false))
          )
          .subscribe({
            next: (res) => {
              if (res?.id != null) {
                this.notificacionSnackbar.notification$.next({
                  color: NotificacionColor.success,
                  texto: "Venta guardada con éxito",
                  duracion: 2,
                });
                // La venta ya está guardada: nada de lo que sigue puede impedir que se limpie el
                // carrito, o se podría cobrar dos veces (#316).
                try {
                  if (facturaLegalId != null) {
                    // La factura se generó manualmente antes de que la venta existiera
                    // (flujo "Finalizar con Factura"): se vincula ahora que ya tenemos el id.
                    this.cerrarFacturaLigada(facturaLegalId, res.id, imprimirFacturaLigada);
                  }
                  if (ventaCreditoInput != null && ventaCreditoInput.clienteId != null) {
                    const sucursalId = ventaCreditoInput.sucursalId || this.mainService.sucursalActual?.id;
                    const personaId = venta.cliente?.persona?.id;
    
                    if (personaId && sucursalId) {
                      this.notificationHttpService.sendCompraCreditoNotification(
                        res.id,
                        sucursalId,
                        personaId,
                        ventaCreditoInput.valorTotal,
                        this.mainService.sucursalActual?.nombre
                      ).subscribe({
                        next: () => console.log('Notificación de compra a crédito enviada exitosamente'),
                        error: (err) => console.error('Error al enviar notificación de compra a crédito:', err)
                      });
                    }
                  }
                  if (cobro?.cobroDetalleList?.length > 0) {
                    const pagoTransferencia = cobro.cobroDetalleList.find(
                      (cd) => cd.formaPago?.descripcion === 'TRANSFERENCIA'
                    );
    
                    if (pagoTransferencia) {
                      const sucursalId = this.cajaService.selectedCaja?.sucursalId || this.mainService.sucursalActual?.id;
    
                      const totalTransferencia = cobro.cobroDetalleList
                        .filter(cd => cd.formaPago?.descripcion === 'TRANSFERENCIA')
                        .reduce((acc, curr) => acc + curr.valor, 0);
    
                      if (sucursalId && totalTransferencia > 0) {
                        this.notificationHttpService.sendVentaTransferenciaNotification(
                          res.id,
                          sucursalId,
                          totalTransferencia,
                          this.mainService.usuarioActual?.persona?.nombre,
                          this.mainService.sucursalActual?.nombre
                        ).subscribe({
                          next: () => console.log('Notificación de Transferencia enviada exitosamente'),
                          error: (err) => console.error('Error al enviar notificación de transferencia:', err)
                        });
                      }
                    }
                  }
    
                  const sucursalId =
                    this.cajaService.selectedCaja?.sucursalId ||
                    this.mainService.sucursalActual?.id;
                  if (res.id && sucursalId) {
                    this.getStockCriticoItems$(sucursalId)
                      .pipe(untilDestroyed(this))
                      .subscribe((stockCriticoItems) => {
                        if (stockCriticoItems.length === 0) {
                          return;
                        }
                        this.notificationHttpService
                          .sendVentaStockCriticoNotification({
                            ventaId: res.id,
                            sucursalId,
                            usuarioNombre:
                              this.mainService.usuarioActual?.persona?.nombre,
                            sucursalNombre: this.mainService.sucursalActual?.nombre,
                            items: stockCriticoItems,
                          })
                          .subscribe({
                            next: () =>
                              console.log(
                                "Notificación de stock crítico enviada exitosamente"
                              ),
                            error: (err) =>
                              console.error(
                                "Error al enviar notificación de stock crítico:",
                                err
                              ),
                          });
                      });
                  }
    
                  const tarjetaPagos = this._pendingTarjetaPagos;
                  this._pendingTarjetaPagos = [];
                  this.registrarPagosConTarjeta(tarjetaPagos, res.id);

                  // Sorteos: la filial imprimió los tickets con el comprobante; el cajero tiene que saberlo.
                  const sorteoTickets = res?.sorteoTickets;
                  if (sorteoTickets?.length > 0) {
                    sorteoTickets.forEach((t) => {
                      if (t == null) return;
                      this.notificacionSnackbar.notification$.next({
                        color: NotificacionColor.info,
                        texto: textoTicketsImpresos(t.nombreSorteo, t.cantidad),
                        duracion: 8,
                      });
                    });
                  }
                } catch (err) {
                  console.error("Error después de guardar la venta:", err);
                }

                this.resetForm();
                obs.next(res);
              } else {
                this.notificacionSnackbar.notification$.next({
                  color: NotificacionColor.danger,
                  texto: "Ups! Ocurrió un problema al guardar",
                  duracion: 3,
                });
                if (facturaLegalId != null) this.cerrarFacturaLigada(facturaLegalId, null, imprimirFacturaLigada);
                obs.next(null);
              }
            },
            // Sin este handler el error quedaba sin manejar: la venta no se
            // guardaba y el cajero no se enteraba. Cuando ya se emitió la
            // factura eso deja una factura legal sin venta asociada, con el
            // número de timbrado ya consumido y el stock sin descontar.
            error: (err) => {
              console.error("Error al guardar la venta:", err);
              if (facturaLegalId != null) this.cerrarFacturaLigada(facturaLegalId, null, imprimirFacturaLigada);
              // El aviso genérico es para el estado DESCONOCIDO: red caída o timeout, donde la
              // venta pudo haberse aplicado igual y por eso hay que verificar antes de seguir.
              // Un rechazo del servidor no es ese caso: respondió, explicó por qué, y no escribió
              // nada — GenericCrudService ya mostró su mensaje. Sumarle "verifique antes de
              // continuar" durante 10 s manda a revisar algo que no pasó, y gasta el mismo aviso
              // que necesita el caso caro de abajo.
              // El discriminador es esRechazoDelServidor: un array de errores GraphQL si el servidor rechazó.
              // La respuesta vacía también llega como array pero es un «sin respuesta» (la venta pudo
              // haberse guardado): cae del lado del aviso, igual que el error crudo de transporte.
              // Con la factura ya emitida se avisa siempre: ahí sí quedó una factura legal sin
              // venta asociada, con el timbrado consumido y el stock sin descontar.
              if (debePedirClienteParaFacturar({
                error: err,
                tieneCliente: venta.cliente?.id != null,
                facturaManualEmitida: facturaLegalId != null,
                esCredito: ventaCreditoInput != null,
                esDelivery: this.isDelivery,
                pedidos: pedidosCliente,
              })) {
                this.pedirClienteYReintentar(venta, cobro, ticket, facturar, pedidosCliente, sorteoCliente);
                obs.next(null);
                return;
              }
              if (pedidosCliente > 0 && esRechazoPorFacturaSinNombre(err)) {
                this.avisarVentaSinGuardarPorCliente(
                  "El servidor volvió a rechazar la factura con ese cliente. La venta no se guardó: cobre con el botón de factura."
                );
                obs.next(null);
                return;
              }
              const rechazoDelServidor = esRechazoDelServidor(err);
              if (!rechazoDelServidor || facturaLegalId != null) {
                this.notificacionSnackbar.notification$.next({
                  color: NotificacionColor.danger,
                  texto: facturaLegalId != null
                    ? "No se pudo guardar la venta y la factura ya fue emitida. Avise al encargado antes de continuar."
                    : "No se pudo guardar la venta. Verifique antes de continuar.",
                  duracion: 10,
                });
              }
              obs.next(null);
            },
          });
      };

      // Sorteos: antes de guardar se averigua si la venta participa y quién es el cliente (puede abrir un
      // diálogo). Esta suscripción, como la del guardado, vive acá adentro y no en la del llamador: el
      // .subscribe().unsubscribe() de onTicketClick no la corta. resolverParticipante nunca falla y emite
      // una sola vez; ante cualquier problema da null y la venta sigue como siempre.
      // En el reintento por cliente de factura (#473) no se vuelve a preguntar: se respeta la decisión
      // del primer intento y, si participaba, va el cliente elegido.
      // Se arma después de `guardar` porque puede emitir en el acto (delivery, reintento).
      let participante$: Observable<SorteoClienteInput | null>;
      try {
        if (pedidosCliente > 0 && sorteoPrevio !== undefined) {
          participante$ = of(
            sorteoPrevio == null ? null : this.sorteoPos.participanteDeVenta(venta, null) ?? sorteoPrevio
          );
        } else {
          participante$ = this.sorteoPos.resolverParticipante(venta, cobro, ventaCreditoInput, (abierto) => {
            this.isDialogOpen = abierto;
            if (!abierto) this.buscadorFocusSub.next();
          });
        }
      } catch (err) {
        console.error("Sorteos: no se pudo resolver el participante; la venta sigue sin sorteo", err);
        participante$ = of(null);
      }
      participante$
        .pipe(
          take(1),
          catchError(() => of(null)),
          // Si completara sin emitir, la venta no se guardaría y guardandoVenta quedaría en true.
          defaultIfEmpty(null),
          untilDestroyed(this)
        )
        .subscribe({
          next: (sorteoCliente) => guardar(sorteoCliente ?? null),
          // No debería pasar (catchError): por las dudas, no dejar el PDV trabado.
          error: () => guardar(null),
        });
    });
  }

  onDeliveryClick() {
    if (this.modoConsulta || this.verificandoPrecios) return;
    // Un delivery nuevo se arma con el carrito y lo guarda: antes, la moneda de esos precios tiene que estar vigente
    // (#709). Abrir la lista o un delivery ya guardado no fija precios: esos se verifican al cobrarlo (onPagoClick).
    if (this.selectedDelivery == null && this.selectedItemList?.length > 0) {
      this.conPreciosVerificados(() => this.abrirDelivery());
      return;
    }
    this.abrirDelivery();
  }

  /** El F10 de siempre: arma el delivery nuevo con el carrito o abre la lista de deliverys. */
  private abrirDelivery() {
    if (this.modoConsulta) return;
    if (this.pdvSinValidar()) return;
    if (this.esOtraMoneda && this.monedaPdvSinCotizacion) {
      this.notificacionSnackbar.openWarn(
        `La moneda del PDV (${this.monedaPdv?.denominacion ?? ""}) no tiene cotización cargada: no se puede armar un delivery.`, 6);
      return;
    }
    this.isDialogOpen = true;
    if (this.selectedDelivery == null) {
      this.selectedDelivery = new Delivery();
      let venta = new Venta();
      venta.caja = this.cajaService?.selectedCaja;
      venta.estado = VentaEstado.ABIERTA;
      venta.totalGs = this.totalGs;
      venta.totalRs = this.cambioRs ? this.totalGs / this.cambioRs : null;
      venta.totalDs = this.cambioDs ? this.totalGs / this.cambioDs : null;
      venta.valorDescuento = this.descuentoGs;
      venta.ventaItemList = this.selectedItemList;
      venta.isDelivery = true;
      this.selectedDelivery.venta = venta;
      this.selectedDelivery.estado = DeliveryEstado.ABIERTO;
    }
    let data: ListDeliveryData = {
      delivery: this.selectedDelivery,
      // Con otra moneda del PDV, los factores son unidades de la moneda del PDV por R$ / US$.
      cambioRs: this.esOtraMoneda ? this.factorRs : this.cambioRs,
      cambioDs: this.esOtraMoneda ? this.factorDs : this.cambioDs,
      monedaList: this.monedas,
      formaPagoList: this.formaPagoList,
      onCarritoGuardadoEnDelivery: () => this.vaciarCarritoGuardadoEnDelivery(),
      // Solo con otra moneda del PDV; sin ellas los diálogos del delivery trabajan como siempre.
      monedaPdv: this.esOtraMoneda ? this.monedaPdv : undefined,
      monedaEmpresa: this.esOtraMoneda ? this.monedaEmpresa() : undefined,
    };
    this.matDialog
      .open(ListDeliveryComponent, {
        width: "100vw",
        maxWidth: "99vw",
        height: "80vh",
        data: data,
        autoFocus: false,
      })
      .afterClosed()
      .subscribe((res) => {
        // Al inicio y no al final: "finalizar" abre el pago, que vuelve a marcar el diálogo
        // como abierto y lo resetea al cerrarse (#314).
        this.isDialogOpen = false;
        if (res != null) {
          if (res["delivery"] != null) {
            this.selectedDelivery = new Delivery();
            Object.assign(this.selectedDelivery, res["delivery"]);
            this.isDelivery = true;
          }
          switch (res["role"]) {
            case "para-entrega":
              this.volverAlCarritoActivo();
              break;
            case "edit":
              if (this.selectedDelivery != null) {
                this.isDelivery = true;
                this.selectedItemList = [];
                if (this.selectedDelivery.venta != null) {
                  this.ventaService
                    .onGetPorId(this.selectedDelivery.venta.id, null, null, false)
                    .subscribe({
                      next: (ventaRes) => {
                        if (ventaRes != null) {
                          this.selectedDelivery.venta = ventaRes;
                          if (this.esOtraMoneda) {
                            // La venta llega en la moneda de la empresa: se lleva a la del PDV antes de mostrarla.
                            this.deliveryMonedaService.convertirABase(this.selectedDelivery, this.monedaPdv).subscribe({
                              next: () => {
                                this.selectedItemList = this.selectedDelivery.venta.ventaItemList;
                                this.calcularTotales();
                              },
                              error: (err) => {
                                this.volverAlCarritoActivo();
                                this.notificacionSnackbar.openWarn(
                                  err?.name === "DeliveryMonedaError"
                                    ? err.message
                                    : "No se pudo leer la moneda del delivery: volvé a abrirlo desde la lista.", 8);
                              },
                            });
                            return;
                          }
                          this.selectedItemList =
                            this.selectedDelivery.venta.ventaItemList;
                          this.calcularTotales();
                        }
                      },
                      // La pantalla ya había pasado a modo delivery con el carrito vacío: se vuelve al
                      // carrito de antes, sin el delivery, en vez de quedar a medias y sin aviso (#390).
                      error: () => {
                        this.volverAlCarritoActivo();
                        this.notificacionSnackbar.openWarn('No se pudo leer la venta del delivery: volvé a abrirlo desde la lista.', 8);
                      },
                    });
                }
              }
              break;
            case "finalizar":
              this.selectedItemList = this.selectedDelivery.venta.ventaItemList;
              this.calcularTotales();
              this.onPagoClick();
              break;
            default:
              this.volverAlCarritoActivo();
              break;
          }
        } else {
          this.volverAlCarritoActivo();
        }
      });
  }

  ngOnDestroy(): void {
    // Las tarjetas de precio vuelven a la moneda de la empresa fuera del PDV.
    this.precioMonedaService.monedaEmpresaConPdvEnOtraMoneda = null;
  }

  get tieneSolicitudesProcesadas(): boolean {
    return this.solicitudesProcesadasTotal > 0;
  }

  openUtilitarios() {
    // En modo consulta no hay caja del turno, y TODO lo que ofrece Utilitarios trabaja sobre una:
    // cerrar caja, retiro, gasto, cancelacion, reimpresion, garantia y la conciliacion de cupones.
    //
    // Antes esto era un `return` pelado: F1 dejaba de hacer nada, sin una sola palabra. Un atajo
    // que a veces responde y a veces no le ensena al cajero que la tecla esta rota, no que la
    // pantalla no aplica. Medido el 2026-09-21 probando el gate de caja cerrada (E5a): al cerrar
    // la caja y elegir "consulta", F1 quedaba mudo.
    if (this.modoConsulta) {
      this.notificacionSnackbar.openWarn(
        "Estás en modo consulta, sin una caja abierta. Utilitarios trabaja sobre la caja del turno: elegí o abrí una para usarlo."
      );
      return;
    }
    if (this.pdvSinValidar()) return;
    this.isDialogOpen = true;
    this.dialogReference = this.dialog
      .open(UtilitariosDialogComponent, {
        data: {
          caja: this.cajaService?.selectedCaja,
        },
        width: "95%",
        disableClose: false,
        restoreFocus: true,
        autoFocus: true,
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        this.isDialogOpen = false;
        if (this.cajaService?.selectedCaja != null) {
          if (this.cajaService?.selectedCaja.conteoApertura == null) {
            this.openSelectCajaDialog();
          } else if (this.cajaService?.selectedCaja.conteoCierre != null) {
            this.cajaService.selectedCaja = null;
            this.openSelectCajaDialog();
          }
        }
        this.dialogReference = undefined;
        this.buscadorFocusSub.next();
      });
  }

  updateCantidad(cantidad: number) {
    this.cantidadControl.setValue(cantidad);
  }

  private buildStockCriticoAggregate(): Record<
    string,
    { productoId: number; descripcion: string; vendido: number }
  > {
    const aggregate: Record<
      string,
      { productoId: number; descripcion: string; vendido: number }
    > = {};

    this.selectedItemList.forEach((item) => {
      const productoId = item?.producto?.id;
      const cantidad = Number(item?.cantidad);
      const factorPresentacion = Number(item?.presentacion?.cantidad || 1);

      if (!productoId || Number.isNaN(cantidad)) {
        return;
      }

      const vendido = cantidad * factorPresentacion;
      const key = String(productoId);

      if (!aggregate[key]) {
        aggregate[key] = {
          productoId,
          descripcion: item?.producto?.descripcion || `Producto ${productoId}`,
          vendido: 0,
        };
      }

      aggregate[key].vendido += vendido;
    });

    return aggregate;
  }

  private getStockCriticoItems$(
    sucursalId: number
  ): Observable<VentaStockCriticoItemPayload[]> {
    const entries = Object.values(this.buildStockCriticoAggregate());
    if (entries.length === 0) {
      return of([]);
    }

    return forkJoin(
      entries.map((entry) =>
        this.movimientoStockService
          // Chequeo de fondo después de la venta: sin respuesta se descarta (catchError → null) en
          // vez de dejar el forkJoin abierto (#390).
          .onGetStockPorProducto(entry.productoId, sucursalId, false, PROPAGAR_ERROR_DE_RED, {
            timeoutMs: TIMEOUT_CONSULTA_MOSTRADOR_MS,
            silenciarAvisoTimeout: true,
          })
          .pipe(
            catchError(() => of(null)),
            map((stock) => ({ entry, stock }))
          )
      )
    ).pipe(
      map((results) =>
        results
          .filter(
            (r) => r.stock != null && !Number.isNaN(Number(r.stock))
          )
          .map(({ entry, stock }) => {
            const stockActual = Number(stock);
            const stockResultante = stockActual - entry.vendido;
            return {
              productoId: entry.productoId,
              productoDescripcion: entry.descripcion,
              stockActual,
              cantidadVendida: entry.vendido,
              stockResultante,
            };
          })
          .filter((it) => it.stockResultante <= 0)
      )
    );
  }

  private startSolicitudesProcesadasPolling(): void {
    const POLL_INTERVAL_MS = 3 * 60 * 1000;
    interval(POLL_INTERVAL_MS)
      .pipe(
        startWith(0),
        switchMap(() => {
          const cajaId = this.cajaService?.selectedCaja?.id;
          if (cajaId == null) {
            // Sin caja no hay solicitudes: página vacía, distinta del null de una consulta que falló.
            return of({ getContent: [] } as any);
          }
          return this.gastoService
            .preGastoFilter(
              undefined,
              cajaId,
              undefined,
              undefined,
              undefined,
              0,
              200,
              ["AUTORIZADO", "RECHAZADO"],
              true,
              null,
              // Trae hasta 200 solicitudes: un minuto, no los 20 s de un sondeo corto.
              { ...CONTEXTO_SONDEO, timeoutMs: 60000 }
            )
            .pipe(catchError(() => of(null)));
        }),
        untilDestroyed(this)
      )
      .subscribe((res) => {
        // La consulta falló (corte o rechazo): los contadores conservan su valor hasta el próximo
        // sondeo, en vez de ir a 0 y esconder una solicitud ya autorizada (#390).
        if (res == null) {
          return;
        }
        const sucursalActualId =
          this.cajaService?.selectedCaja?.sucursalId ??
          this.cajaService?.selectedCaja?.sucursal?.id ??
          this.mainService?.sucursalActual?.id;

        const solicitudes = (res?.getContent ?? []).filter((s) => {
          if (!sucursalActualId) {
            return true;
          }
          const solicitudSucursalId = Number(s?.sucursalCaja?.id ?? s?.sucursalId);
          return solicitudSucursalId === Number(sucursalActualId);
        });

        this.solicitudesAutorizadas = solicitudes.filter(
          (s) => s?.estado === "AUTORIZADO"
        ).length;
        this.solicitudesRechazadas = solicitudes.filter(
          (s) => s?.estado === "RECHAZADO"
        ).length;
        this.solicitudesProcesadasTotal =
          this.solicitudesAutorizadas + this.solicitudesRechazadas;
      });
  }

  // @HostListener("document:keydown", ["$event"]) onKeydownHandler(
  //   event: KeyboardEvent
  // ) {
  //   if (this.tabService.currentTab().title == 'Venta') {
  //     if (!this.isDialogOpen) {
  //       switch (event.key) {
  //         case "F12":
  //           if (this.itemList.length > 0) {
  //             this.onPagoClick()
  //           }
  //           break;
  //         case "F11":
  //           if (this.itemList.length > 0 && !this.disableCobroRapido) {
  //             this.onTicketClick(true)
  //           }
  //           break;
  //         case "F10":
  //           this.onDeliveryClick()
  //           break;
  //         case "F9":
  //           this.buscadorOpenSearch.next()
  //           break;
  //         case "F8":
  //           this.onTicketClick(false);
  //           break;
  //         case "F7":
  //           break;
  //         case "F6":
  //           break;
  //         case "F5":
  //           break;
  //         case "F4":
  //           break;
  //         case "F3":
  //           break;
  //         case "F2":
  //           this.pdvAuxiliarClick()
  //           break;
  //         case "F1":
  //           this.openUtilitarios()
  //           break;
  //         case "Escape":
  //           if (this.selectedItemList.length > 0) this.removeItem({})
  //           break;
  //         default:
  //           break;
  //       }
  //     }
  //   }
  // }

  // onKeyDown(event) {
  //   {
  //     console.log(event.key);

  //     if (!this.isDialogOpen) {
  //       switch (event.key) {
  //         case "F12":
  //           if (this.itemList.length > 0) {
  //             this.onPagoClick()
  //           }
  //           break;
  //         case "F11":
  //           if (this.itemList.length > 0 && !this.disableCobroRapido) {
  //             this.onTicketClick(true)
  //           }
  //           break;
  //         case "F10":
  //           this.onDeliveryClick()
  //           break;
  //         case "F9":
  //           this.buscadorOpenSearch.next()
  //           break;
  //         case "F8":
  //           this.onTicketClick(false);
  //           break;
  //         case "F7":
  //           break;
  //         case "F6":
  //           break;
  //         case "F5":
  //           break;
  //         case "F4":
  //           break;
  //         case "F3":
  //           console.log('log on venta');
  //           break;
  //         case "F2":
  //           this.pdvAuxiliarClick()
  //           break;
  //         case "F1":
  //           this.openUtilitarios()
  //           break;
  //         case "Escape":
  //           if (this.selectedItemList.length > 0) this.removeItem({})
  //           break;
  //         default:
  //           break;
  //       }
  //     }

  //   }
  // }
}

/*
- quitar papas rusticas
- burger especiales son: Sr. Miyagi, Tentation, Chicken (ya tenes todos los precios vd)
- quesadilla 4 quesos: 30.000 gs
- Nembo fit: Cammbiar bife ancho por Bife nomas, precio 20.000 gs
- Quitar los adicionales para milanesa napolitana y bife a caballo

*/
