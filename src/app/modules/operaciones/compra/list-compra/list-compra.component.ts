import {
  animate,
  state,
  style,
  transition,
  trigger,
} from "@angular/animations";
import { Component, OnDestroy, OnInit } from "@angular/core";
import { FormControl, FormGroup } from "@angular/forms";
import { MatTableDataSource } from "@angular/material/table";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { PageInfo } from "../../../../app.component";
import { dateToString } from "../../../../commons/core/utils/dateUtils";
import { updateDataSource } from "../../../../commons/core/utils/numbersUtils";
import { Tab } from "../../../../layouts/tab/tab.model";
import { TabData, TabService } from "../../../../layouts/tab/tab.service";
import { MainService } from "../../../../main.service";
import { CargandoDialogService } from "../../../../shared/components/cargando-dialog/cargando-dialog.service";
import { Sucursal } from "../../../empresarial/sucursal/sucursal.model";
import { SucursalService } from "../../../empresarial/sucursal/sucursal.service";
import { Proveedor } from "../../../personas/proveedor/proveedor.model";
import { ProveedorService } from "../../../personas/proveedor/proveedor.service";
import { Producto } from "../../../productos/producto/producto.model";
import { PedidoService } from "../pedido.service";
import { Pedido } from "../gestion-compras/pedido.model";
import { ProcesoEtapaTipo, ProcesoEtapaEstado } from "../gestion-compras/proceso-etapa.model";
import { GestionComprasComponent } from "../gestion-compras/gestion-compras.component";
import {
  NotificacionColor,
  NotificacionSnackbarService,
} from "../../../../notificacion-snackbar.service";
import {
  ComprasSearchProductoDialogComponent,
  ComprasSearchProductoResponse,
} from "../gestion-compras/dialogs/compras-search-producto-dialog/compras-search-producto-dialog.component";
import { MatDialog } from "@angular/material/dialog";
import { interval, Observable, of } from "rxjs";
import { catchError, map } from "rxjs/operators";
import { PaginaCentral, PaginacionLista } from "../../../../shared/components/paginacion/paginacion-lista";
import { SucursalRecepcionFisica } from "../gestion-compras/graphql/getPedidoRecepcionFisicaResumen";
import {
  ImprimirPedidoDialogComponent,
  ImprimirPedidoDialogData,
  ImprimirPedidoDialogResult,
} from "../gestion-compras/dialogs/imprimir-pedido-dialog/imprimir-pedido-dialog.component";
import { ReporteService } from "../../../reportes/reporte.service";
import { ReportesComponent } from "../../../reportes/reportes/reportes.component";
import { ConfiguracionService } from "../../../../shared/services/configuracion.service";
import { PROPAGAR_ERROR_DE_RED } from "../../../../generics/generic-crud.service";
import { esTimeoutDeLink, TIMEOUT_POR_DEFECTO_MS } from "../../../../shared/services/timeout-link";
import { erroresDeRechazo, RECARGA_TRAS_CORTE_MS } from "../../../../commons/core/utils/graphqlErrorUtils";

@UntilDestroy({ checkProperties: true })
@Component({
  selector: "app-list-compra",
  templateUrl: "./list-compra.component.html",
  styleUrls: ["./list-compra.component.scss"],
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
export class ListCompraComponent implements OnInit, OnDestroy {

  private recargasTrasCorte = new Set<any>();
  private destruido = false;

  titulo = "Lista de Compras";

  dataSource = new MatTableDataSource<Pedido>([]);

  selectedPedido: Pedido;
  expandedPedido: Pedido;
  sucursalesRecepcionadasMap: { [pedidoId: number]: SucursalRecepcionFisica[] } = {};
  loadingSucursalesRecepcionadasMap: { [pedidoId: number]: boolean } = {};
  /** Si falló, no se escribe el mapa: al volver a abrir la fila se reintenta (#390). */
  fallaSucursalesRecepcionadasMap: { [pedidoId: number]: boolean } = {};

  idControl = new FormControl();
  sucursalControl = new FormControl();
  productoControl = new FormControl();
  proveedorControl = new FormControl();
  estadoControl = new FormControl();
  fechaInicioControl = new FormControl();
  fechaFinControl = new FormControl();
  fechaFormGroup: FormGroup;
  
  sucursalList: Sucursal[] = [];
  selectedProveedor: Proveedor;
  selectedProducto: Producto;
  estadoList = Object.values(ProcesoEtapaTipo);
  today = new Date();

  displayedColumns = [
    "id",
    "proveedor",
    "sucursal",
    "vendedor",
    "responsable",
    "montoTotal",
    "formaPago",
    "fecha",
    "etapa",
    "acciones",
  ];

  /**
   * Pedidos paginados en el central (#772): gana la última consulta (filtro, página o el refresco de 5 min). Si falla
   * una página o el refresco, queda lo que se veía (#390); si falla un filtro nuevo, la lista queda vacía.
   */
  pag: PaginacionLista<Pedido> = new PaginacionLista<Pedido>({
    cargar: (page, size) => this.consultar(page, size).pipe(
      catchError(() => {
        this.avisarListaSinRespuesta();
        return of(null);
      })
    ),
    pageSize: 25,
    alCargar: (res) => (this.dataSource.data = res.getContent),
    alFallar: (filtroNuevo) => filtroNuevo && (this.dataSource.data = []),
  });

  constructor(
    private pedidoService: PedidoService,
    private cargandoService: CargandoDialogService,
    private tabService: TabService,
    public mainService: MainService,
    private sucursalService: SucursalService,
    private proveedorService: ProveedorService,
    private matDialog: MatDialog,
    private notificacionService: NotificacionSnackbarService,
    private reporteService: ReporteService,
    private configService: ConfiguracionService
  ) {}

  ngOnDestroy(): void {
    this.destruido = true;
    this.recargasTrasCorte.forEach(timeout => clearTimeout(timeout));
    this.recargasTrasCorte.clear();
  }

  ngOnInit(): void {
    this.fechaFormGroup = new FormGroup({
      inicio: this.fechaInicioControl,
      fin: this.fechaFinControl,
    });

    this.onGetPedidos();
    this.loadSucursales();
    this.loadProveedores();

    interval(300000).pipe(untilDestroyed(this)).subscribe(() => {
      this.buscar();
    });
  }

  onGetPedidos() {
    let unaSemanaAtras = new Date();
    unaSemanaAtras.setDate(this.today.getDate() - 7);
    this.fechaInicioControl.setValue(unaSemanaAtras);
    this.fechaFinControl.setValue(this.today);
    this.pag.filtrar();
  }

  loadSucursales() {
    this.sucursalService.onGetAllSucursales(true, PROPAGAR_ERROR_DE_RED,
      { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true }).subscribe({
      next: (res) => {
        this.sucursalList = (res ?? []).filter((s) => s.id != 0);
      },
      error: () => this.notificacionService.openWarn("No se pudieron cargar las sucursales del filtro: el servidor no responde.", 5),
    });
  }

  /** La lista queda con lo que mostraba: se avisa en vez de dejarla como si no hubiera pedidos (#390). */
  private avisarListaSinRespuesta(): void {
    this.notificacionService.openWarn("No se pudo cargar la lista de compras: el servidor no responde. Intentá de nuevo.", 5);
  }

  loadProveedores() {
    // Proveedores se cargan mediante búsqueda cuando el usuario lo necesita
  }

  // Un filtro nuevo arranca en la página 1: la página actual puede no existir en el resultado filtrado.
  onFilter() {
    this.pag.filtrar();
  }

  /** Repite la página a la vista (refresco de 5 min, tras cancelar o guardar). */
  buscar() {
    this.pag.recargar();
  }

  /** Una página de pedidos; con id, solo ese pedido. */
  private consultar(page: number, size: number): Observable<PaginaCentral<Pedido> | null> {
    if (this.fechaFinControl.value == null)
      this.fechaFinControl.setValue(this.today);
    let unaSemanaAtras = new Date();
    unaSemanaAtras.setDate(this.fechaFinControl.value.getDate() - 7);
    if (this.fechaInicioControl.value == null)
      this.fechaInicioControl.setValue(unaSemanaAtras);

    if (this.idControl.value != null) {
      return this.pedidoService.onGetPedidoById(this.idControl.value).pipe(
        map((res) => {
          if (res == null) return null;
          this.enriquecerPedido(res);
          return { getContent: [res], getTotalElements: 1 };
        })
      );
    }
    let fechaInicio: Date = this.fechaInicioControl.value;
    let fechaFin: Date = this.fechaFinControl.value;
    fechaInicio.setHours(0, 0, 0);
    fechaFin.setHours(23, 59, 59);
    return this.pedidoService
      .onGetPedidosWithFilters(
        this.sucursalControl.value?.id || null,
        this.selectedProducto?.id,
        this.selectedProveedor?.id,
        this.estadoControl.value || null,
        dateToString(fechaInicio),
        dateToString(fechaFin),
        page,
        size
      )
      .pipe(
        map((res: PageInfo<Pedido>) => {
          res?.getContent?.forEach(pedido => this.enriquecerPedido(pedido));
          return res;
        })
      );
  }

  onResetFiltro() {
    this.idControl.setValue(null);
    this.sucursalControl.setValue(null);
    this.onClearProducto();
    this.onClearProveedor();
    this.estadoControl.setValue(null);
    let unaSemanaAtras = new Date();
    unaSemanaAtras.setDate(this.today.getDate() - 7);
    this.fechaInicioControl.setValue(unaSemanaAtras);
    this.fechaFinControl.setValue(this.today);
    this.onFilter();
  }

  onRowClick(pedido: Pedido, index) {
    if (pedido && this.expandedPedido !== pedido) {
      this.loadSucursalesRecepcionadas(pedido);
    }
  }

  onView(pedido: Pedido, index) {
    this.tabService.addTab(
      new Tab(
        GestionComprasComponent,
        "Pedido " + pedido.id,
        new TabData(pedido.id),
        ListCompraComponent
      )
    );
  }

  onEdit(pedido: Pedido, index) {
    this.tabService.addTab(
      new Tab(
        GestionComprasComponent,
        "Pedido " + pedido.id,
        new TabData(pedido.id),
        ListCompraComponent
      )
    );
  }

  onImprimir(pedido: Pedido) {
    const dialogData: ImprimirPedidoDialogData = {
      pedidoId: pedido.id,
      pedidoNro: pedido.id,
    };

    const dialogRef = this.matDialog.open(ImprimirPedidoDialogComponent, {
      data: dialogData,
      width: "420px",
    });

    dialogRef.afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((result: ImprimirPedidoDialogResult | undefined) => {
        if (!result) return;

        switch (result.accion) {
          case "ticket":
            const printerName = this.configService?.getConfig()?.printers?.ticket;
            this.pedidoService.onImprimirPedidoTicket(pedido.id, printerName)
              .pipe(untilDestroyed(this))
              .subscribe({
                next: (ok) => {
                  // El central hoy siempre devuelve true; si cambia, que no diga «enviado» (#501)
                  if (ok === false) {
                    this.notificacionService.openWarn("No se pudo enviar el ticket a la impresora.");
                    return;
                  }
                  this.notificacionService.notification$.next({
                    texto: "Ticket enviado a impresora",
                    color: NotificacionColor.success,
                    duracion: 3
                  });
                },
                error: (error) => this.avisarSinRespuesta(error, "Error al imprimir ticket")
              });
            break;
          case "pdf-inapp":
            this.pedidoService.onImprimirPedidoPDF(pedido.id)
              .pipe(untilDestroyed(this))
              .subscribe({
                next: (pdfBase64) => {
                  if (pdfBase64) {
                    this.reporteService.onAdd(`Pedido ${pedido.id}`, pdfBase64);
                    this.tabService.addTab(new Tab(ReportesComponent, "Reportes", null, null));
                    this.notificacionService.notification$.next({
                      texto: "Reporte generado exitosamente",
                      color: NotificacionColor.success,
                      duracion: 3
                    });
                  } else {
                    // Antes un PDF vacío no avisaba nada (#501)
                    this.notificacionService.openWarn("El servidor devolvió un PDF vacío: no se generó el reporte.");
                  }
                },
                error: (error) => this.avisarSinRespuesta(error, "Error al generar PDF")
              });
            break;
          case "pdf-guardar":
            this.pedidoService.onImprimirPedidoPDF(pedido.id)
              .pipe(untilDestroyed(this))
              .subscribe({
                next: (pdfBase64) => {
                  if (pdfBase64) {
                    const byteCharacters = atob(pdfBase64);
                    const byteNumbers = new Array(byteCharacters.length);
                    for (let i = 0; i < byteCharacters.length; i++) {
                      byteNumbers[i] = byteCharacters.charCodeAt(i);
                    }
                    const byteArray = new Uint8Array(byteNumbers);
                    const blob = new Blob([byteArray], { type: "application/pdf" });
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `pedido-${pedido.id}.pdf`;
                    a.click();
                    window.URL.revokeObjectURL(url);
                    this.notificacionService.notification$.next({
                      texto: "PDF guardado exitosamente",
                      color: NotificacionColor.success,
                      duracion: 3
                    });
                  } else {
                    this.notificacionService.openWarn("El servidor devolvió un PDF vacío: no se generó el reporte.");
                  }
                },
                error: (error) => this.avisarSinRespuesta(error, "Error al guardar PDF")
              });
            break;
        }
      });
  }

  onCancelar(pedido: Pedido, index) {
    this.pedidoService.onCancelarPedido(pedido.id).subscribe({
      next: (res) => {
        if (res) {
          this.dataSource.data = updateDataSource(
            this.dataSource.data,
            null,
            index
          );
          // El verde «Pedido cancelado correctamente» lo muestra onDelete: antes salían dos (#501)
          this.buscar(); // Refresh list
        } else if (res === null) {
          // onDelete ya avisó (rechazo o sin respuesta) y no emite error: el pedido pudo cancelarse igual,
          // así que se recarga la lista a los 5 s (#488)
          this.recargarTrasFallo();
        }
      },
    });
  }

  /** En un rechazo el genérico ya mostró el motivo y en un corte por tiempo avisó el link; si no, se avisa. */
  private avisarSinRespuesta(error: any, queFallo: string): void {
    if (erroresDeRechazo(error) != null || esTimeoutDeLink(error)) {
      return;
    }
    this.notificacionService.notification$.next({
      texto: `${queFallo}: el servidor no respondió.`,
      color: NotificacionColor.warn,
      duracion: 6
    });
  }

  private recargarTrasFallo(): void {
    if (this.destruido) {
      return;
    }
    const timeout = setTimeout(() => {
      this.recargasTrasCorte.delete(timeout);
      if (!this.destruido) {
        this.buscar();
      }
    }, RECARGA_TRAS_CORTE_MS);
    this.recargasTrasCorte.add(timeout);
  }

  onAdd() {
    this.tabService.addTab(
      new Tab(
        GestionComprasComponent,
        "Nuevo Pedido",
        null,
        ListCompraComponent
      )
    );
  }

  onSearchProducto() {
    if (this.selectedProducto) {
      return; // No abrir diálogo si ya hay un producto seleccionado
    }
    
    // Obtener el texto del campo si existe
    const searchText = this.productoControl.value?.trim() || "";
    
    const dialogRef = this.matDialog.open(ComprasSearchProductoDialogComponent, {
      width: "80%",
      height: "80%",
      data: {
        texto: searchText,
        mostrarStock: false,
      },
    });

    dialogRef.afterClosed().subscribe((result: ComprasSearchProductoResponse) => {
      if (result && result.producto) {
        this.selectedProducto = result.producto;
        this.productoControl.setValue(`${result.producto.id} - ${result.producto.descripcion}`);
        this.productoControl.disable();
      } else {
        // Si no se seleccionó nada, limpiar el campo
        this.productoControl.setValue(null);
      }
    });
  }

  onProductoKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !this.selectedProducto) {
      event.preventDefault();
      this.onSearchProducto();
    }
  }

  onClearProducto() {
    this.selectedProducto = null;
    this.productoControl.setValue(null);
    this.productoControl.enable();
  }

  onSearchProveedor() {
    if (this.selectedProveedor) {
      return; // No abrir diálogo si ya hay un proveedor seleccionado
    }
    
    // Obtener el texto del campo si existe
    const searchText = this.proveedorControl.value?.trim() || null;
    
    this.proveedorService.onSearchProveedorPorTexto(searchText).subscribe({
      next: (result: Proveedor) => {
        if (result) {
          this.selectedProveedor = result;
          this.proveedorControl.setValue(`${result.id} - ${result.persona?.nombre}`);
          this.proveedorControl.disable();
        } else {
          // Si no se seleccionó nada, limpiar el campo
          this.proveedorControl.setValue(null);
        }
      },
      error: (error) => {
        console.error("Error buscando proveedor:", error);
        // Limpiar el campo en caso de error
        this.proveedorControl.setValue(null);
      }
    });
  }

  onProveedorKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !this.selectedProveedor) {
      event.preventDefault();
      this.onSearchProveedor();
    }
  }

  onClearProveedor() {
    this.selectedProveedor = null;
    this.proveedorControl.setValue(null);
    this.proveedorControl.enable();
  }

  /**
   * Agrega al pedido los campos derivados que consume la grilla. Se calculan acá y no
   * en el template para no llamar funciones desde el HTML en cada change detection.
   */
  private enriquecerPedido(pedido: Pedido): void {
    (pedido as any).etapaActualComputed = this.computeEtapaActual(pedido);
    (pedido as any).formaPagoComputed = this.computeFormaPago(pedido);
    const nombres = (pedido?.sucursalEntregaList ?? [])
      .map((e) => e?.sucursal?.nombre?.toUpperCase())
      .filter((n) => !!n);
    // Con «todas» el central guarda cada depósito: más de 3 se resume y la lista va al tooltip
    (pedido as any).sucursalEntregaComputed =
      nombres.length === 0 ? "-" : nombres.length > 3 ? `${nombres.length} SUCURSALES` : nombres.join(", ");
    (pedido as any).sucursalEntregaTooltip = nombres.length > 3 ? nombres.join(", ") : null;
  }

  /**
   * Texto de la columna Forma de Pago: la descripción de la forma de pago y, si el
   * pedido tiene plazo, los días de crédito (ej. "CREDITO · 30 DÍAS").
   */
  private computeFormaPago(pedido: Pedido): string {
    const descripcion = pedido?.formaPago?.descripcion?.toUpperCase();
    if (!descripcion) {
      return "-";
    }

    const plazo = pedido?.plazoCredito;
    if (plazo == null || plazo <= 0) {
      return descripcion;
    }

    return `${descripcion} · ${plazo} ${plazo === 1 ? "DÍA" : "DÍAS"}`;
  }

  private computeEtapaActual(pedido: Pedido): string {
    if (!pedido?.procesoEtapas || pedido.procesoEtapas.length === 0) {
      return "CREACION";
    }

    const pedidoCancelado = pedido.procesoEtapas.every(
      (e) => e.estadoEtapa === ProcesoEtapaEstado.CANCELADA
    );
    if (pedidoCancelado) {
      return "CANCELADA";
  }
    
    // Buscar etapa en proceso
    const etapaEnProceso = pedido.procesoEtapas.find(
      (e) => e.estadoEtapa === ProcesoEtapaEstado.EN_PROCESO
    );
    if (etapaEnProceso) {
      return etapaEnProceso.tipoEtapa;
    }
    
    // Buscar primera etapa pendiente
    const etapaPendiente = pedido.procesoEtapas.find(
      (e) => e.estadoEtapa === ProcesoEtapaEstado.PENDIENTE
    );
    if (etapaPendiente) {
      return etapaPendiente.tipoEtapa;
    }
    
    return "CREACION";
  }

  private loadSucursalesRecepcionadas(pedido: Pedido): void {
    const pedidoId = pedido?.id;
    if (pedidoId == null) {
      return;
    }

    if (this.sucursalesRecepcionadasMap[pedidoId] != null) {
      return;
    }

    this.loadingSucursalesRecepcionadasMap[pedidoId] = true;
    this.fallaSucursalesRecepcionadasMap[pedidoId] = false;
    this.pedidoService
      .onGetPedidoRecepcionFisicaResumen(pedidoId)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (res) => {
          if (res) {
            this.sucursalesRecepcionadasMap[pedidoId] = res.sucursalesRecepcionFisica || [];
          } else {
            this.fallaSucursalesRecepcionadasMap[pedidoId] = true;
          }
          this.loadingSucursalesRecepcionadasMap[pedidoId] = false;
        },
        error: () => {
          this.fallaSucursalesRecepcionadasMap[pedidoId] = true;
          this.loadingSucursalesRecepcionadasMap[pedidoId] = false;
        },
      });
  }
}
