import { Venta } from "../venta.model";
import { ErrorCancelacionVenta, VentaService } from "../venta.service";
import { PROPAGAR_ERROR_DE_RED, TIMEOUT_CONSULTA_DE_FONDO_MS } from "../../../../generics/generic-crud.service";
import { MatSort } from "@angular/material/sort";
import { MatDialog } from "@angular/material/dialog";
import { FormControl, FormGroup } from "@angular/forms";
import { Tab } from "../../../../layouts/tab/tab.model";
import { VentaEstado } from "../enums/venta-estado.enums";
import { MatTableDataSource } from "@angular/material/table";
import { Moneda } from "../../../financiero/moneda/moneda.model";
import { PdvCaja } from "../../../financiero/pdv/caja/caja.model";
import { Cliente } from "../../../personas/clientes/cliente.model";
import { AfterViewInit, Component, ElementRef, Input, OnInit, ViewChild } from "@angular/core";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { of } from "rxjs";
import { catchError } from "rxjs/operators";
import { PaginacionLista } from "../../../../shared/components/paginacion/paginacion-lista";
import { Sucursal } from "../../../empresarial/sucursal/sucursal.model";
import { CajaService } from "../../../financiero/pdv/caja/caja.service";
import { MonedaService } from "../../../financiero/moneda/moneda.service";
import { FormaPago } from "../../../financiero/forma-pago/forma-pago.model";
import { updateDataSource } from "../../../../commons/core/utils/numbersUtils";
import { SucursalService } from "../../../empresarial/sucursal/sucursal.service";
import { animate, state, style, transition, trigger } from "@angular/animations";
import { VentaObservacion } from "../../venta-observacion/venta-observacion.model";
import { FormaPagoService } from "../../../financiero/forma-pago/forma-pago.service";
import { NotificacionSnackbarService } from "../../../../notificacion-snackbar.service";
import { DialogosService } from "../../../../shared/components/dialogos/dialogos.service";
import { VentaObservacionService } from "../../venta-observacion/venta-observacion.service";
import { VentaTarjetaService } from "../../../financiero/venta-tarjeta/venta-tarjeta.service";
import { MainService } from "../../../../main.service";
import { erroresDeRechazo, motivoDelRechazo } from "../../../../commons/core/utils/graphqlErrorUtils";
import { ROLES } from "../../../personas/roles/roles.enum";
import { LoteService } from "../../lote/lote.service";
import { LoteVentaItem } from "../../lote/lote.model";
import { agruparLotesPorItem, puedeVerLotesDeVenta, textoLotesDeItem } from "../../lote/lotes-de-venta.util";
import { ClientesSearchConFiltrosGQL } from "../../../personas/clientes/graphql/clienteWithFilters";
import { VentaObservacionDashboardComponent } from "../../venta-observacion/venta-observacion-dashboard/venta-observacion-dashboard.component";
import { SearchListDialogComponent, SearchListtDialogData, TableData } from "../../../../shared/components/search-list-dialog/search-list-dialog.component";
import { dateToString } from "../../../../commons/core/utils/dateUtils";
import { monedasDeSalida } from "../../../../shared/utils/moneda-salida-reporte";

@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-generic-list-venta',
  templateUrl: './generic-list-venta.component.html',
  styleUrls: ['./generic-list-venta.component.scss'],
    animations: [
      trigger("detailExpand", [
        state("collapsed", style({ height: "0px", minHeight: "0" })),
        state("expanded", style({ height: "*" })),
        transition(
          "expanded <=> collapsed",
          animate("225ms cubic-bezier(0.4, 0.0, 0.2, 1)")
        ),
      ]),
    ],
})
export class GenericListVentaComponent implements OnInit, AfterViewInit {
  @ViewChild(MatSort) sort: MatSort;
  @ViewChild("idVentaInput") idVentaInput: ElementRef<HTMLInputElement>;

  @Input() data: Tab;
  @Input() isGenerarReporteDisabled: boolean = true;

  today = new Date();
  selectedCliente: Cliente;
  selectedCaja: PdvCaja;
  ventaDataSource = new MatTableDataSource<Venta>([]);
  ventaDisplayedColumns = [
    "id",
    "cliente",
    "sucursal",
    "fecha",
    "formaPago",
    "estado",
    "total",
    "modo",
    "acciones"
  ];

  form: FormGroup;
  modoControl = new FormControl();
  estadoControl = new FormControl();
  conObsControl = new FormControl();
  monedaControl = new FormControl();
  /** Moneda en que sale el PDF (#745): null = Gs. No filtra la lista. */
  monedaSalidaControl = new FormControl<Moneda | null>(null);
  idVentaControl = new FormControl();
  clienteControl = new FormControl();
  fechaFinControl = new FormControl();
  sucursalControl = new FormControl();
  formaPagoControl = new FormControl();
  conAumentoControl = new FormControl();
  fechaInicioControl = new FormControl();
  conDescuentoControl = new FormControl();

  expandedVenta: Venta;
  sucursalIdList: number[];
  monedaList: Moneda[] = [];
  monedasSalida: Moneda[] = [];
  sucursalList: Sucursal[] = [];
  formaPagoList: FormaPago[] = [];
  ventaObservacionList: VentaObservacion[];
  ventaEstadoList = Object.keys(VentaEstado)

  totalFinal = 0;
  totalAumento = 0;
  totalRecibido = 0;
  isLoading = false;
  totalDescuento = 0;
  totalRecibidoRs = 0;
  totalRecibidoDs = 0;
  totalRecibidoGs = 0;

  /** Ventas paginadas en el central (#772): cada página se pide con los filtros a la vista. */
  pag: PaginacionLista<Venta> = new PaginacionLista<Venta>({
    cargar: (page, size) => this.consultar(page, size),
    pageSize: 15,
    alCargar: (res) => {
      this.ventaDataSource.data = res.getContent ?? [];
      this.onObservado(this.ventaDataSource.data);
      this.ventaDataSource.data = [...this.ventaDataSource.data];
      this.isGenerarReporteDisabled = !res.getContent || res.getContent.length === 0;
    },
    // Filtro nuevo sin respuesta: sin filas ni reporte del filtro anterior como si fueran del nuevo (#390).
    alFallar: (filtroNuevo) => {
      if (filtroNuevo) {
        this.ventaDataSource.data = [];
        this.isGenerarReporteDisabled = true;
      }
    },
  });

  /** Cancelar o reactivar exige CANCELACION DE VENTA (o ADMIN) también en el central (#340): sin el rol no se ofrece. */
  puedeCancelarVenta = false;

  /** Ver de qué lote salió cada ítem (#429 fase 2): VER PRODUCTOS y análisis de caja o de venta. */
  puedeVerLotes = false;
  /** Lotes por ítem de la venta abierta, cargados aparte; vacío si el central es viejo o falla. */
  lotesPorItem: { [ventaItemId: string]: LoteVentaItem[] } = {};
  private lotesCargadosDe: string = null;

  constructor(
    private loteService: LoteService,
    private matDialog: MatDialog,
    private cajaService: CajaService,
    private ventaService: VentaService,
    private monedaService: MonedaService,
    private dialogoService: DialogosService,
    private sucursalService: SucursalService,
    private formaPagoService: FormaPagoService,
    private clienteSearch: ClientesSearchConFiltrosGQL,
    private ventaObservacionService: VentaObservacionService,
    private notificacionService: NotificacionSnackbarService,
    private ventaTarjetaService: VentaTarjetaService,
    private mainService: MainService
  ) { }

  ngOnInit(): void {
    this.puedeCancelarVenta = this.mainService.tieneAlgunRol([ROLES.CANCELACION_DE_VENTA]);
    this.puedeVerLotes = puedeVerLotesDeVenta(this.mainService.usuarioActual?.roles);
    
    let hoy = new Date();
    let aux = new Date();
    aux.setDate(hoy.getDate() - 7);
    
    this.form = new FormGroup({
      modo: this.modoControl,
      id: this.idVentaControl,
      estado: this.estadoControl,
      moneda: this.monedaControl,
      cliente: this.clienteControl,
      fechaFin: this.fechaFinControl,
      sucursal: this.sucursalControl,
      formaPago: this.formaPagoControl,
      conObservacion: this.conObsControl,
      conAumento: this.conAumentoControl,
      fechaInicio: this.fechaInicioControl,
      conDescuento: this.conDescuentoControl
    });

    this.formaPagoService.onGetAllFormaPago().subscribe((res) => {
      this.formaPagoList = res;
    });
    
    this.monedaService.onGetAll().subscribe((res) => {
      this.monedaList = res;
    });
    monedasDeSalida(this.monedaService).pipe(untilDestroyed(this))
      .subscribe((monedas) => (this.monedasSalida = monedas));

    this.sucursalList = [];
    this.sucursalIdList = [];

    this.sucursalService.onGetAllSucursalesByActive(true, true)
      .subscribe((res) => {
        this.sucursalList = res.filter((s) => {
          if (s.id != 0 && s.id != 999) {
            this.sucursalIdList.push(s.id);
            return s;
          }
      });
    })

    this.ventaObservacionService.ventaObservacionBS
      .pipe(untilDestroyed(this))
      .subscribe((observaciones: VentaObservacion[]) => {
        this.ventaObservacionList = observaciones;
        this.onObservado(this.ventaDataSource.data);
        this.ventaDataSource.data = [...this.ventaDataSource.data];
      })

    this.aplicarFiltroInicial();
  }

  ngAfterViewInit(): void {
    // Al abrir la solapa se busca por número: el cursor arranca ahí. Retardo como list-producto (solapa recién creada).
    setTimeout(() => this.idVentaInput?.nativeElement.focus(), 500);
  }

  /**
   * Cuando otra pantalla abre esta solapa apuntando a una venta puntual, deja los filtros puestos
   * y busca sola. Sin esto la pantalla abre vacía y el operador tiene que retipear el número que
   * acaba de clickear.
   *
   * Van el número Y la sucursal porque la clave de venta es el par (id, sucursalId): filtrar solo
   * por número traería la venta homónima de cada sucursal.
   *
   * Abierta desde el menú no llega tabData y todo sigue como antes: sin filtro y sin buscar.
   */
  private aplicarFiltroInicial(): void {
    const filtro = this.data?.tabData?.data;
    const ventaId = filtro?.ventaId ?? this.data?.tabData?.id;
    if (ventaId == null) {
      return;
    }
    this.idVentaControl.setValue(ventaId);
    if (filtro?.sucursalId != null) {
      this.sucursalControl.setValue(filtro.sucursalId);
    }
    this.onFiltrar();
  }


  /**
   * Fecha del rango sin hora ("2025-01-31"), en horario local: el central toma la de fin como el
   * día completo (#744). toISOString pasaba a UTC y podía correr el día.
   */
  private fechaDelRango(fecha: Date): string {
    return fecha != null ? dateToString(fecha, 'yyyy-MM-dd') : null;
  }

  // Acepta el nro. de venta con o sin separadores de miles (ej: 734.498 -> 734498)
  toVentaId(value: any): number {
    if (value == null || value === '') {
      return null;
    }
    let soloDigitos = String(value).replace(/\D/g, '');
    return soloDigitos.length > 0 ? parseInt(soloDigitos, 10) : null;
  }

  // Deja solo dígitos mientras se tipea o se pega (734.498 -> 734498). No se usa numericOnly porque bloquea Ctrl+V
  onIdVentaInput(event: Event) {
    let input = event.target as HTMLInputElement;
    let soloDigitos = input.value.replace(/\D/g, '');
    if (soloDigitos !== input.value) {
      this.idVentaControl.setValue(soloDigitos);
    }
  }

  onFiltrarConReset() {
    this.onFiltrar();
  }

  /** Filtrar o Enter: vuelve a la página 1. */
  onFiltrar() {
    this.pag.filtrar();
  }

  private consultar(page: number, size: number) {
    let fechaInicio = this.fechaDelRango(this.fechaInicioControl.value);
    let fechaFin = this.fechaDelRango(this.fechaFinControl.value);

    return this.ventaService
      .onVentasFilter(
        this.toVentaId(this.idVentaControl.value),
        null, // cajaId
        page,
        size,
        false, // asc (descending by default)
        this.sucursalControl.value,
        this.formaPagoControl.value,
        this.estadoControl.value,
        this.modoControl.value,
        this.monedaControl.value?.id,
        this.conDescuentoControl.value,
        this.conAumentoControl.value,
        this.conObsControl.value,
        this.selectedCliente?.id,
        fechaInicio,
        fechaFin
      )
      .pipe(catchError(() => {
        this.notificacionService.openWarn('No se pudo cargar la lista de ventas: el servidor no responde. Intentá de nuevo.', 5);
        return of(null); // error GraphQL: el servicio ya avisó y devuelve null
      }));
  }

  /**
   * Carga aparte, sin bloquear el detalle, de qué lote salió cada ítem. Si el central todavía no
   * tiene la consulta o falla, no se muestra nada y el detalle sigue igual.
   */
  cargarLotesDeVenta(venta: Venta) {
    const sucursalId = venta?.sucursalId;
    if (!this.puedeVerLotes || venta?.id == null || sucursalId == null) return;
    const clave = venta.id + '-' + sucursalId;
    if (this.lotesCargadosDe === clave) return;
    this.lotesCargadosDe = clave;
    this.lotesPorItem = {};
    this.loteService.onLotesDeVenta(venta.id, sucursalId)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (filas) => {
          if (this.lotesCargadosDe === clave) this.lotesPorItem = agruparLotesPorItem(filas);
        },
        error: () => {
          if (this.lotesCargadosDe === clave) this.lotesPorItem = {};
        }
      });
  }

  /** «Lote X · Vto dd/mm/aa» de un ítem; con varios lotes, cada uno con sus unidades. */
  textoLotes(ventaItemId: number, cajero?: string): string {
    return textoLotesDeItem(this.lotesPorItem[String(ventaItemId)], cajero);
  }

  /**
   * Quién canceló la venta (consulta aparte al central). Solo con la fila abierta y la venta cancelada; se relee al
   * abrirla y después de cancelar o habilitar. Si no se pudo leer, no se muestra nada.
   */
  private cargarCancelacion(venta: Venta): void {
    venta.canceladoPor = undefined;
    venta.canceladoEn = undefined;
    if (venta.estado != VentaEstado.CANCELADA || this.expandedVenta !== venta) return;
    this.ventaService.onGetCancelacion(venta.id, venta.sucursalId).pipe(untilDestroyed(this)).subscribe((c) => {
      // La respuesta puede llegar con la fila ya cerrada o la venta habilitada
      if (c === undefined || venta.estado != VentaEstado.CANCELADA || this.expandedVenta !== venta) return;
      venta.canceladoPor = c?.usuario?.nickname ?? "sin registro";
      venta.canceladoEn = c?.creadoEn;
    });
  }

  onClickRow(venta: Venta, index) {
    this.cargarCancelacion(venta);
    this.cargarLotesDeVenta(venta);
    if (venta.ventaItemList == null) {
      this.isLoading = true;
      this.ventaService
        .onGetPorId(venta.id, venta?.sucursalId, true, true, PROPAGAR_ERROR_DE_RED,
          { timeoutMs: TIMEOUT_CONSULTA_DE_FONDO_MS, silenciarAvisoTimeout: true })
        .pipe(untilDestroyed(this))
        .subscribe({ error: () => {
          this.isLoading = false;
          this.notificacionService.openWarn('No se pudo cargar el detalle de la venta: el servidor no responde.', 5);
        }, next: (res) => {
          this.isLoading = false;
          if (res != null) {
            let selectedVenta = this.ventaDataSource.data[index];
            selectedVenta.cobro = res.cobro;
            selectedVenta.isDelivery = res.isDelivery;
            selectedVenta.delivery = res.delivery;
            selectedVenta.ventaItemList = res.ventaItemList;
            this.ventaDataSource.data = updateDataSource(
              this.ventaDataSource.data,
              venta,
              index
            );
            this.getTotales(venta);
          }
        } });
    } else {
      this.getTotales(venta);
    }
    // this.loadObservaciones();
  }
  
  onResetFiltro() {
    this.selectedCliente = null;
    this.pag.limpiar();
    this.ventaDataSource.data = [];
    this.modoControl.setValue(null);
    this.estadoControl.setValue(null);
    this.monedaControl.setValue(null);
    this.monedaSalidaControl.setValue(null);
    this.idVentaControl.setValue(null);
    this.clienteControl.setValue(null);
    this.conObsControl.setValue(false);
    this.sucursalControl.setValue(null);
    this.fechaFinControl.setValue(null);
    this.formaPagoControl.setValue(null);
    this.conAumentoControl.setValue(false);
    this.fechaInicioControl.setValue(null);
    this.conDescuentoControl.setValue(false);
    this.isGenerarReporteDisabled = true;
  }

  getTotales(venta: Venta) {
    this.totalRecibidoGs = 0;
    this.totalRecibidoRs = 0;
    this.totalRecibidoDs = 0;
    this.totalAumento = 0;
    this.totalDescuento = 0;
    // El pago ya incluye el aumento: el total final es el de la venta, como la columna «Total» (#553)
    this.totalFinal = (venta?.totalGs ?? 0) + (venta?.delivery?.precio?.valor ?? 0);
    this.totalRecibido = 0;

    // Hasta 2024-10 el aumento se guardaba en negativo: se toma en valor absoluto, como el balance (#553)
    venta?.cobro?.cobroDetalleList.forEach((res) => {
      if (res.moneda.denominacion == "GUARANI") {
        if (res.pago || res.vuelto) {
          this.totalRecibidoGs += res.valor;
          this.totalRecibido += res.valor;
        } else if (res.aumento) {
          this.totalAumento += Math.abs(res.valor);
        } else if (res.descuento) this.totalDescuento += res.valor;
      } else if (res.moneda.denominacion == "REAL") {
        if (res.pago || res.vuelto) {
          this.totalRecibidoRs += res.valor;
          this.totalRecibido += res.valor * res.cambio;
        } else if (res.aumento) {
          this.totalAumento += Math.abs(res.valor * res.cambio);
        } else if (res.descuento) {
          this.totalDescuento += res.valor * res.cambio;
        }
      } else if (res.moneda.denominacion == "DOLAR") {
        if (res.pago || res.vuelto) {
          this.totalRecibidoDs += res.valor;
          this.totalRecibido += res.valor * res.cambio;
        } else if (res.aumento) {
          this.totalAumento += Math.abs(res.valor * res.cambio);
        } else if (res.descuento) {
          this.totalDescuento += res.valor * res.cambio;
        }
      }
    });
  }

  onGetBalance() {
    if (this.selectedCaja?.id == null) {
      return;
    }
    this.isLoading = true;
    this.cajaService
      .onCajaBalancePorIdAndSucursalId(
        this.selectedCaja.id,
        this.selectedCaja?.sucursal?.id,
        true,
        PROPAGAR_ERROR_DE_RED,
        { timeoutMs: TIMEOUT_CONSULTA_DE_FONDO_MS, silenciarAvisoTimeout: true }
      )
      .subscribe({ error: () => {
        // Sin balance leído no queda el total anterior (p. ej. el de antes de una cancelación) (#390)
        this.isLoading = false;
        if (this.selectedCaja) this.selectedCaja.balance = null;
        this.balanceNoDisponible = true;
        this.notificacionService.openWarn('No se pudo actualizar el balance de la caja: el servidor no responde.', 5);
      }, next: (res) => {
        this.isLoading = false;
        // null = error GraphQL (el servicio ya avisó): tampoco queda el total anterior
        this.selectedCaja.balance = res ?? null;
        this.balanceNoDisponible = res == null;
      } });
  }

  onClearCliente() {
    this.clienteControl.setValue(null);
    this.selectedCliente = null;
  }

  onSearchCliente() {
    let tableData: TableData[] = [
      {
        id: "id",
        nombre: "Id",
        width: "10%"
      },
      {
        id: "persona.nombre",
        nombre: "Persona",
      },
      {
        id: "persona.documento",
        nombre: "Documento",
      },
    ];
    let data: SearchListtDialogData = {
      titulo: 'Buscar Cliente',
      query: this.clienteSearch,
      tableData: tableData,
      search: true,
      queryData: { texto: this.clienteControl.value},
      inicialSearch: false,
      paginator: true,
    };

    this.matDialog
      .open(SearchListDialogComponent, {
        data: data,
        width: '60%',
        height: '70%',
        
      })
      .afterClosed()
      .subscribe((res: Cliente | any) => {
        if (res != null) {
          this.selectedCliente = res;
          this.clienteControl.setValue(res.persona.nombre);
        }
      });
  }

  onToggleConObs(selected: boolean) {
    this.conObsControl.setValue(selected);
  }

  onToggleConDescuento(selected: boolean) {
    this.conDescuentoControl.setValue(selected);
  }

  onToggleConAumento(selected: boolean) {
    this.conAumentoControl.setValue(selected);
  }

  onObservado(ventas: Venta[]): Venta[] {
    ventas.forEach((venta) => {
      venta['hasObservation'] = venta.ventaObservacionList && venta.ventaObservacionList.length > 0;
    });

    if (this.conObsControl.value) {
      ventas = ventas.filter((sale) => sale['hasObservation']);
    }

    return ventas;
  }
  
  onListObservaciones(venta: Venta) {
    const dialogRef = this.matDialog
      .open(VentaObservacionDashboardComponent, {
        width: "1950px",
        height: "550px",
        data: { venta: venta }
      })
    dialogRef.afterClosed()
      .subscribe(() => {
        this.ventaObservacionService.onGetVentasObservaciones().subscribe();
      })
  }

  /** El balance de la caja no se pudo leer: se muestra «—», no el total anterior (#390). */
  balanceNoDisponible = false;

  /** Ventas cuya cancelación o reactivación quedó sin confirmar: bloqueadas hasta releerlas del central (#390). */
  private ventasSinConfirmar = new Set<string>();

  /**
   * El central ALTERNA el estado (una venta cancelada se reactiva). Antes se mandaba según el estado de la fila,
   * sin `error:`: con la fila vieja o un intento anterior aplicado sin respuesta, se hacía lo contrario de lo
   * confirmado. Ahora se relee del central y solo se manda si el estado no cambió (#390).
   */
  onCancelarVenta(venta: Venta, index: number) {
    const clave = `${venta.id}-${venta.sucursalId}`;
    if (this.ventasSinConfirmar.has(clave)) {
      this.releerVentaSinConfirmar(venta, index, clave);
      return;
    }
    const estabaCancelada = venta.estado == VentaEstado.CANCELADA;
    const accion = estabaCancelada ? "reactivar" : "cancelar";
    this.dialogoService
      .confirm("Atención!!", `Realmente desea ${accion} esta venta?`)
      .subscribe((res) => {
        if (!res) return;
        this.ventaService
          .onCancelarVentaVerificando(venta.id, venta.sucursalId, { estadoEsperado: venta.estado })
          .subscribe({
            next: (resultado) => {
              if (resultado.tipo === "cambio") {
                // Otro usuario (o un intento anterior) ya la cambió: no se mandó nada
                venta.estado = resultado.estadoActual;
                this.ventaDataSource.data = updateDataSource(this.ventaDataSource.data, venta, index);
                this.cargarCancelacion(venta);
                this.notificacionService.openWarn(
                  `La venta ya estaba ${resultado.estadoActual} en el servidor: no se envió nada. Revisá antes de volver a intentar.`, 8);
                this.onGetBalance();
                return;
              }
              if (resultado.tipo === "rechazada") {
                this.notificacionService.openAlgoSalioMal(`Ups! No se pudo ${accion} la venta. `);
                return;
              }
              this.notificacionService.openSucess(
                estabaCancelada ? "Venta reactivada con éxito" : "Venta cancelada con éxito"
              );
              if (estabaCancelada) {
                venta.estado = VentaEstado.CONCLUIDA;
              } else {
                venta.estado = VentaEstado.CANCELADA;
                this.ventaTarjetaService.onCancelarPorVentaId(venta.id, venta.sucursalId).subscribe({
                  next: (ok) => { if (!ok) console.warn('[VentaTarjeta] cancelar retornó false — sin registro asociado a ventaId', venta.id); },
                  error: (err) => {
                    console.error('[VentaTarjeta] error al cancelar registro de tarjeta:', err);
                    this.avisarCancelacionTarjetaRechazada(err);
                  }
                });
              }
              this.ventaDataSource.data = updateDataSource(this.ventaDataSource.data, venta, index);
              this.cargarCancelacion(venta);
              this.onGetBalance();
            },
            error: (e: ErrorCancelacionVenta) => {
              if (e?.fase === "lectura") {
                this.notificacionService.openWarn(
                  "No se pudo verificar el estado de la venta en el servidor: no se envió nada. Intentá de nuevo.", 6);
                return;
              }
              // El central respondió que no (por ejemplo, falta el rol): no se aplicó nada y el genérico ya mostró el
              // motivo (#488)
              if (erroresDeRechazo(e?.error) != null) {
                return;
              }
              // La mutación no respondió: pudo haberse aplicado. Se bloquea la fila y se relee.
              this.ventasSinConfirmar.add(clave);
              this.notificacionService.openWarn(
                `No se pudo confirmar si la venta se llegó a ${accion}: se vuelve a leer del servidor antes de permitir otro intento.`, 8);
              this.releerVentaSinConfirmar(venta, index, clave);
            },
          });
      });
  }

  private releerVentaSinConfirmar(venta: Venta, index: number, clave: string): void {
    this.ventaService.onLeerEstadoEnCentral(venta.id, venta.sucursalId).subscribe({
      next: (estado) => {
        venta.estado = estado;
        this.ventasSinConfirmar.delete(clave);
        if (estado == VentaEstado.CANCELADA) {
          // La cancelación sí se había aplicado: se cancela también su registro de tarjeta (escribe CANCELADO:
          // repetirlo no cambia nada), igual que en el camino confirmado
          this.ventaTarjetaService.onCancelarPorVentaId(venta.id, venta.sucursalId).subscribe({
            error: (err) => {
              console.error('[VentaTarjeta] error al cancelar registro de tarjeta:', err);
              this.avisarCancelacionTarjetaRechazada(err);
            }
          });
        }
        this.ventaDataSource.data = updateDataSource(this.ventaDataSource.data, venta, index);
        this.cargarCancelacion(venta);
        this.notificacionService.openWarn(`La venta ${venta.id} está ${estado} en el servidor.`, 6);
        this.onGetBalance();
      },
      error: () => this.notificacionService.openWarn(
        `No se pudo leer la venta ${venta.id}: la acción queda bloqueada hasta confirmar su estado. Intentá de nuevo en unos segundos.`, 8),
    });
  }

  onGenerarReporte() {
    let fechaInicio = this.fechaDelRango(this.fechaInicioControl.value);
    let fechaFin = this.fechaDelRango(this.fechaFinControl.value);

    this.ventaService.onReporteGenericVentas(
      this.toVentaId(this.idVentaControl.value),
      null,
      this.sucursalControl.value,
      this.formaPagoControl.value,
      this.estadoControl.value,
      this.modoControl.value,
      this.monedaControl.value?.id,
      this.conDescuentoControl.value,
      this.conAumentoControl.value,
      this.conObsControl.value,
      this.selectedCliente?.id,
      fechaInicio,
      fechaFin,
      true,
      this.monedaSalidaControl.value?.id
    );
  }

  onGenerarReporteDetallado() {
    let fechaInicio = this.fechaDelRango(this.fechaInicioControl.value);
    let fechaFin = this.fechaDelRango(this.fechaFinControl.value);

    this.ventaService.onReporteGenericVentasDetallado(
      this.toVentaId(this.idVentaControl.value),
      null,
      this.sucursalControl.value,
      this.formaPagoControl.value,
      this.estadoControl.value,
      this.modoControl.value,
      this.monedaControl.value?.id,
      this.conDescuentoControl.value,
      this.conAumentoControl.value,
      this.conObsControl.value,
      this.selectedCliente?.id,
      fechaInicio,
      fechaFin,
      true,
      this.monedaSalidaControl.value?.id
    );
  }

  /**
   * La cancelación del cobro con tarjeta en la sucursal es un respaldo: el central ya lo cancela con la venta. Un corte no
   * se avisa (en un desktop sin filial saltaría siempre); un rechazo sí, con su motivo, porque es silenciosa (#488).
   */
  private avisarCancelacionTarjetaRechazada(err: any): void {
    if (erroresDeRechazo(err) == null) {
      console.warn('[VentaTarjeta] sin respuesta de la sucursal al cancelar el cobro con tarjeta: lo cancela el central', err);
      return;
    }
    this.notificacionService.openWarn(
      `La venta se canceló, pero la sucursal rechazó cancelar su cobro con tarjeta: ${motivoDelRechazo(err) ?? 'sin detalle'}.`, 8);
  }
}
