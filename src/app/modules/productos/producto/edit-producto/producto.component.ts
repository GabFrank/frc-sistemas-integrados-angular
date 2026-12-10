import { PrecioClienteDialogComponent, PrecioClienteDialogData } from '../../precio-cliente/precio-cliente-dialog/precio-cliente-dialog.component';
import {
  animate,
  state,
  style,
  transition,
  trigger,
} from "@angular/animations";
import { Clipboard } from "@angular/cdk/clipboard";
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  Inject,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewChildren,
} from "@angular/core";
import { FormControl, FormGroup, Validators } from "@angular/forms";
import {
  MatDialog,
  MatDialogRef,
  MAT_DIALOG_DATA,
} from "@angular/material/dialog";
import { MatStepper } from "@angular/material/stepper";
import { MatTable, MatTableDataSource } from "@angular/material/table";
import { DomSanitizer } from "@angular/platform-browser";
import { NgxImageCompressService } from "ngx-image-compress";
import { Subscription } from "rxjs";
import { ContextoConsulta, QueryError } from "../../../../generics/generic-crud.service";
import { PROPAGAR_ERROR_DE_RED, TIMEOUT_CONSULTA_DE_FONDO_MS } from "../../../../generics/generic-crud.constantes";
import { esTimeoutDeLink } from "../../../../shared/services/timeout-link";

/** Carga del producto a editar: error de red y de servidor llegan a la pantalla, que avisa y bloquea el guardado. */
const LECTURA_PRODUCTO: QueryError = {
  networkError: { propagate: true, show: false },
  graphError: { propagate: true, show: false },
};
const CONSULTA_PRODUCTO: ContextoConsulta = { timeoutMs: TIMEOUT_CONSULTA_DE_FONDO_MS, silenciarAvisoTimeout: true };
import {
  CurrencyMask,
  updateDataSource,
} from "../../../../commons/core/utils/numbersUtils";
import { Tab } from "../../../../layouts/tab/tab.model";
import { TabService } from "../../../../layouts/tab/tab.service";
import { MainService } from "../../../../main.service";
import {
  NotificacionColor,
  NotificacionSnackbarService,
} from "../../../../notificacion-snackbar.service";
import { CargandoDialogService } from "../../../../shared/components/cargando-dialog/cargando-dialog.service";
import { DialogosService } from "../../../../shared/components/dialogos/dialogos.service";
import { CortarImagenDialogComponent } from "../../../../shared/cortar-imagen-dialog/cortar-imagen-dialog.component";
import {
  VizualizarImagenData,
  VizualizarImagenDialogComponent,
} from "../../../../shared/images/vizualizar-imagen-dialog/vizualizar-imagen-dialog.component";
import { QrCodeComponent } from "../../../../shared/qr-code/qr-code.component";
import { ListCompraComponent } from "../../../operaciones/compra/list-compra/list-compra.component";
import {
  AdicionarCodigoData,
  AdicionarCodigoDialogComponent,
} from "../../codigo/adicionar-codigo-dialog/adicionar-codigo-dialog.component";
import { Codigo } from "../../codigo/codigo.model";
import { CodigoService } from "../../codigo/codigo.service";
import { BuscadorService } from "../../../../shared/services/buscador.service";
import { AddFamiliaDialogComponent } from "../../familia/add-familia-dialog/add-familia-dialog.component";
import { Familia } from "../../familia/familia.model";
import { FamiliaService } from "../../familia/familia.service";
import {
  AdicionarPrecioDialogComponent,
  AdicionarPrecioPorSucursalData,
} from "../../precio-por-sucursal/adicionar-precio-dialog/adicionar-precio-dialog.component";
import { PrecioPorSucursal } from "../../precio-por-sucursal/precio-por-sucursal.model";
import { PrecioPorSucursalService } from "../../precio-por-sucursal/precio-por-sucursal.service";
import { PrecioMonedaService, precioPrincipalDePresentacion } from "../../precio-por-sucursal/precio-moneda.service";

/** Precio principal listo para mostrar: `simbolo` null = moneda de la empresa. */
interface PrecioPrincipalVista {
  precio: number;
  simbolo: string | null;
  formato: string;
}
import { MonedaModuloService } from "../../../../shared/services/moneda-modulo.service";
import {
  PrecioEspecialDialogComponent,
  PrecioEspecialDialogData,
} from "../../precio-especial/precio-especial-dialog/precio-especial-dialog.component";
import { ROLES } from "../../../personas/roles/roles.enum";
import {
  AdicionarPresentacionComponent,
  AdicionarPresentacionData,
} from "../../presentacion/adicionar-presentacion/adicionar-presentacion.component";
import { Presentacion } from "../../presentacion/presentacion.model";
import { PresentacionService } from "../../presentacion/presentacion.service";
import {
  SugerenciasImagenPanelComponent,
  SugerenciasImagenPanelData,
  SUGERENCIAS_IMAGEN_PANEL_CONFIG,
} from "../../presentacion/sugerencias-imagen-panel/sugerencias-imagen-panel.component";
import { AddSubfamiliaDialogComponent } from "../../sub-familia/add-subfamilia-dialog/add-subfamilia-dialog.component";
import { Subfamilia } from "../../sub-familia/sub-familia.model";
import { SubFamiliaService } from "../../sub-familia/sub-familia.service";
import { TipoPrecio } from "../../tipo-precio/tipo-precio.model";
import { ProductoInput } from "../producto-input.model";
import { Producto } from "../producto.model";
import { ProductoService } from "../producto.service";
import { TipoConservacion } from "./producto-enums";
import { ThermalPrinterService } from "../../../configuracion/thermal-printer/thermal-printer.service";
import { ConfiguracionService } from "../../../../shared/services/configuracion.service";

export class ProductoDialogData {
  producto: Producto;
  isDialog = true;
}

import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { PageInfo } from "../../../../app.component";
import { PaginacionLista } from "../../../../shared/components/paginacion/paginacion-lista";
import { dateToString } from "../../../../commons/core/utils/dateUtils";
import { ProductoDuplicadoDialogComponent } from "../producto-duplicado-dialog.component";
import { FamiliasSearchGQL } from "../../familia/graphql/familiasSearch";
import { SubfamiliasSearchGQL } from "../../sub-familia/graphql/subfamiliasSearch";
import { SearchListDialogComponent, SearchListtDialogData, TableData } from "../../../../shared/components/search-list-dialog/search-list-dialog.component";
import { avisoTrasMutacion, erroresDeRechazo, esRechazoDelServidor } from '../../../../commons/core/utils/graphqlErrorUtils';

@UntilDestroy({ checkProperties: true })
@Component({
  selector: "app-producto",
  templateUrl: "./producto.component.html",
  styleUrls: ["./producto.component.css"],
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
export class ProductoComponent implements OnInit, OnDestroy {
  @Input() data;
  @ViewChild("filtroFamiliaInput") filtroFamiliaInput: ElementRef;
  @ViewChild("filtroSubfamiliaInput") filtroSubfamiliaInput: ElementRef;
  @ViewChildren("fileInput") fileInputList: any;
  @ViewChild("stepper", { static: false }) stepper: MatStepper;
  @ViewChild("codigoInput", { static: false }) codigoInput: ElementRef;
  @ViewChild("nombreInput", { static: false }) nombreInput: ElementRef;
  @ViewChild("valorInput", { static: false }) valorInput: ElementRef;
  @ViewChild("codigoCantidad", { static: false })
  codigoCantidadInput: ElementRef;
  @ViewChild("tipoPrecioInput", { static: false }) tipoPrecioInput: ElementRef;

  isLinear = false;
  tipoProductoControl: FormGroup;
  categoriaControl: FormGroup;
  datosGeneralesControl: FormGroup;
  imagenesControl: FormGroup;
  codigosControl: FormGroup;
  preciosControl: FormGroup;
  presentacionControl: FormGroup;
  selectedProducto: Producto;
  // familia
  familiasList: Familia[] = [];
  subfamiliasList: Subfamilia[] = [];
  selectedFamilia: Familia = null;
  selectedSubfamilia: Subfamilia = null;
  filteredFamilias = [];
  familiaDataSource = new MatTableDataSource<Familia>([]);
  subfamiliaDataSource = new MatTableDataSource<Subfamilia>([]);
  familiaColumnsToDisplay = ["id", "nombre", "activo", "accion"];
  subfamiliaColumnsToDisplay = ["id", "nombre", "activo", "accion"];
  filtroFamiliaOpen = false;
  filtroFamiliaControl = new FormControl("");
  filtroSubfamiliaOpen = false;
  filtroSubfamiliaControl = new FormControl("");
  expandedElementFamilia: Familia;
  expandedElementSubfamilia: Subfamilia;
  /** Familias paginadas en el central (#772): gana la última página pedida; la tabla sigue en familiaDataSource. */
  familiaPag = new PaginacionLista<Familia>({
    cargar: (page, size) => this.familiaService.onSearchFamilia(this.filtroFamiliaControl.value, page, size),
    pageSize: 15,
    alCargar: (res) => this.mostrarFamilias(res.getContent ?? []),
    // Falló un filtro nuevo: las filas a la vista son de otro filtro.
    alFallar: (filtroNuevo) => { if (filtroNuevo) this.familiaDataSource.data = []; },
  });
  /** Subfamilias de la familia elegida, paginadas en el central (#772). */
  subfamiliaPag = new PaginacionLista<Subfamilia>({
    cargar: (page, size) => {
      this.familiaDeLaCargaSubfamilia = this.selectedFamilia?.id;
      return this.subfamiliaService.onSearchSubfamilia(this.familiaDeLaCargaSubfamilia, this.filtroSubfamiliaControl.value, page, size);
    },
    pageSize: 15,
    alCargar: (res) => this.mostrarSubfamilias(res.getContent ?? []),
    // Falló un filtro nuevo (u otra familia): las filas a la vista son de otro filtro.
    alFallar: (filtroNuevo) => { if (filtroNuevo) this.subfamiliaDataSource.data = []; },
  });
  private familiaDeLaCargaSubfamilia: number;
  familiaControl = new FormControl(null, [Validators.required]);
  subfamiliaControl = new FormControl(null, [Validators.required]);

  //presentaciones
  presentacionesList: Presentacion[];
  presentacionesDataSource = new MatTableDataSource<Presentacion>(null);
  presentacionColumnsToDisplay = [
    "id",
    "descripcion",
    "cantidad",
    "codigoPrincipal",
    "precioPrincipal",
    "tipoPresentacion",
    "principal",
    "activo",
    "accion",
  ];
  codigoColumnsToDisplay = ["id", "codigo", "principal", "activo", "eliminar"];
  precioColumnsToDisplay = [
    "id",
    "tipoPrecio",
    "precio",
    "principal",
    "especial",
    "clientes",
    "eliminar",
  ];
  puedeGestionarPrecios = false;
  /** Mismo criterio que el central para mandar el costo (#730). */
  puedeVerCostos = false;

  precioCostoColumnsToDisplay = [
    "id",
    "costoMedio",
    "ultimoCostoCompra",
    "eliminar",
  ];
  selectedPresentacionCodigoDataSource = new MatTableDataSource(null);
  selectedPresentacionPrecioDataSource = new MatTableDataSource(null);
  //datos generales
  selectedTipoConservacion: TipoConservacion;
  //datos generales

  //codigo
  isEditingCodigo = false;
  codigoDataSource = new MatTableDataSource<Codigo>([]);
  codigosList: Codigo[] = [];
  selectedCodigo: Codigo;
  isPrincipal = false;
  isCaja = false;
  isCodigoEnUso = false;
  tipoPrecioList: TipoPrecio[] = [];
  filteredTipoPrecioList: TipoPrecio[] = [];
  selectedTipoPrecio: TipoPrecio;
  selectedCodigoPrecio: Codigo;
  currency = new CurrencyMask();
  isEditingPrecio = false;
  precioList: PrecioPorSucursal[];
  precioDataSource = new MatTableDataSource<PrecioPorSucursal>([]);
  codigoImagenQr = "";
  isCropping = false;
  isCodigoPrincipal = false;
  isCodigoCaja = false;
  precio1 = null;
  precio2 = null;
  precio3 = null;
  tipoConservacionList: string[] = [];
  isDialog = false;

  //estados de pantalla precio
  precioFormEnable = true;
  btnAdicionarPrecio = true;
  btnCancelarPrecio = true;
  activarPrecioTable = true;
  selectedPrecio: PrecioPorSucursal = null;
  btnEditarPrecio = false;
  btnGuardarPrecio = false;
  btnNuevoPrecio = false;
  /** La miniatura, para el circulo de 100 px. */
  imagenPrincipal = null;
  /** La mediana, para lo que se ve grande: la previsualizacion y el recuadro de 350 px. */
  imagenPrincipalGrande = null;
  selectedEnvase: Producto;
  isEnvaseSub: Subscription;

  constructor(
    @Inject(MAT_DIALOG_DATA) public dialogData: ProductoDialogData,
    private matDialogRef: MatDialogRef<ProductoComponent>,
    private buscador: BuscadorService,
    public mainService: MainService,
    private notifiActionBar: NotificacionSnackbarService,
    private dialogo: DialogosService,
    private matDialog: MatDialog,
    private sanitizer: DomSanitizer,
    private imageCompress: NgxImageCompressService,
    private familiaService: FamiliaService,
    private subfamiliaService: SubFamiliaService,
    private productoService: ProductoService,
    private codigoService: CodigoService,
    private precioPorSucursalService: PrecioPorSucursalService,
    private tabService: TabService,
    private copyToClipService: Clipboard,
    private presentacionService: PresentacionService,
    private changeDetectorRefs: ChangeDetectorRef,
    private cargandoDialog: CargandoDialogService,
    private familiasSearchGQL: FamiliasSearchGQL,
    private subfamiliasSearchGQL: SubfamiliasSearchGQL,
    private notificacionService: NotificacionSnackbarService,
    private thermalPrinterService: ThermalPrinterService,
    private configuracionService: ConfiguracionService,
    private precioMonedaService: PrecioMonedaService,
    private monedaModulo: MonedaModuloService
  ) {
    if (dialogData != null) {
      this.isDialog = dialogData.isDialog;
    }
  }

  ngOnInit() {
    // ADMIN (por rol o por nickname) pasa siempre: lo resuelve tieneAlgunRol.
    this.puedeGestionarPrecios = this.mainService.tieneAlgunRol([ROLES.CREAR_PRECIOS, ROLES.EDITAR_PRECIOS]);
    this.puedeVerCostos = this.mainService.tieneAlgunRol([ROLES.EDITAR_PRODUCTOS, ROLES.VER_PRECIO_COSTO]);
    // Sin rol de precios el central rechaza guardar y borrar precios: no se ofrecen.
    if (!this.puedeGestionarPrecios) this.precioColumnsToDisplay = this.precioColumnsToDisplay.filter(c => c !== "eliminar");

    // inicializar arrays
    this.codigosList = [];
    this.precioList = [];
    this.presentacionesList = [];

    this.createForm();
    this.cargarTipoConservacion();

    setTimeout(() => {
      if (this.data?.tabData?.data.id != null) {
        console.log('log 1');
        this.cargarProducto(this.data.tabData.data.id);
      } else if (this.dialogData?.producto != null) {
        console.log('log 2')
        this.cargarProducto(this.dialogData.producto.id);
      } else {
        console.log('log 3');
        this.onSearchFamilia();
      }
    }, 200);

    this.isEnvaseSub = this.datosGeneralesControl.controls.isEnvase.valueChanges
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res == true) {
          this.datosGeneralesControl.controls.balanza.setValue(false);
          this.datosGeneralesControl.controls.garantia.setValue(false);
          this.datosGeneralesControl.controls.ingrediente.setValue(false);
          this.datosGeneralesControl.controls.esAlcoholico.setValue(false);
          this.datosGeneralesControl.controls.promocion.setValue(false);
          this.datosGeneralesControl.controls.vencimiento.setValue(false);
          this.datosGeneralesControl.controls.lote.setValue(false);
        }
      });
  }

  /** Repite la página de familias a la vista. */
  onSearchFamilia() {
    this.familiaPag.recargar();
  }

  private mostrarFamilias(familias: Familia[]): void {
    this.familiaDataSource.data = familias;
    if (familias.length == 1) {
      this.onFamiliaSelect(familias[0]);
    } else if (this.selectedFamilia) {
      // La elegida sobrevive a filtrar o paginar; la fila resalta por referencia, así que se re-apunta por id.
      this.expandedElementFamilia = familias.find((f) => f.id == this.selectedFamilia.id) ?? null;
    }
  }

  /** Repite la página de subfamilias a la vista. */
  onSearchSubfamilia() {
    if (this.prepararBusquedaSubfamilia()) this.subfamiliaPag.recargar();
  }

  /** Sin familia elegida no hay qué buscar; la subfamilia elegida sobrevive a filtrar o paginar, salvo que sea de otra familia. */
  private prepararBusquedaSubfamilia(): boolean {
    if (!this.selectedFamilia) {
      this.onSubfamiliaSelect(null);
      this.subfamiliaPag.limpiar();
      this.subfamiliaDataSource.data = [];
      return false;
    }
    if (this.selectedSubfamilia?.familia?.id != this.selectedFamilia.id) this.onSubfamiliaSelect(null);
    return true;
  }

  private mostrarSubfamilias(subfamilias: Subfamilia[]): void {
    // Una respuesta que llega después de cambiar de familia no puede dejar elegida una subfamilia ajena.
    if (this.familiaDeLaCargaSubfamilia != this.selectedFamilia?.id) return;
    this.subfamiliaDataSource.data = subfamilias;
    if (subfamilias.length == 1) {
      this.onSubfamiliaSelect(subfamilias[0]);
    }
  }

  reintentarCargaProducto(): void {
    if (this.productoIdACargar != null) this.cargarProducto(this.productoIdACargar);
  }

  private marcarProductoSinCargar(texto: string): void {
    this.productoCargaFallo = true;
    this.notificacionService.openWarn(texto, 6);
  }

  cargarProducto(id) {
    this.productoIdACargar = id;
    this.productoSinCargar = true;
    this.productoCargaFallo = false;
    this.productoService
      .getProducto(id, true, LECTURA_PRODUCTO, CONSULTA_PRODUCTO)
      .pipe(untilDestroyed(this))
      .subscribe({ error: () => this.marcarProductoSinCargar('No se pudo cargar el producto: usá «Reintentar». No se puede guardar hasta cargarlo.'),
      next: (res) => {
        if (res == null) {
          this.marcarProductoSinCargar('No se encontró el producto.');
          return;
        }
        this.productoSinCargar = false;
        this.selectedProducto = res;
        if (this.selectedProducto.subfamilia != null) {
          console.log('log 4');
          this.selectedSubfamilia = this.selectedProducto?.subfamilia;
          this.selectedFamilia = this.selectedSubfamilia?.familia;
          this.familiaDataSource.data = [this.selectedFamilia];
          this.subfamiliaDataSource.data = [this.selectedSubfamilia];
          this.onFamiliaSelect(this.selectedFamilia);
          this.onSubfamiliaSelect(this.selectedSubfamilia);
        }
        this.datosGeneralesControl.controls.descripcion.setValue(
          this.selectedProducto?.descripcion
        );
        this.datosGeneralesControl.controls.descripcionFactura.setValue(
          this.selectedProducto?.descripcionFactura
        );
        this.datosGeneralesControl.controls.iva.setValue(
          `${this.selectedProducto.iva}`
        );
        this.datosGeneralesControl.controls.balanza.setValue(
          this.selectedProducto.balanza
        );
        this.datosGeneralesControl.controls.garantia.setValue(
          this.selectedProducto.garantia
        );
        this.datosGeneralesControl.controls.tiempoGarantia.setValue(
          this.selectedProducto.tiempoGarantia
        );
        this.datosGeneralesControl.controls.vencimiento.setValue(
          this.selectedProducto.vencimiento
        );
        this.datosGeneralesControl.controls.ingrediente.setValue(
          this.selectedProducto.ingrediente
        );
        this.datosGeneralesControl.controls.stock.setValue(
          this.selectedProducto.stock
        );
        this.datosGeneralesControl.controls.cambiable.setValue(
          this.selectedProducto.cambiable
        );
        this.datosGeneralesControl.controls.tipoConservacion.setValue(
          this.selectedProducto.tipoConservacion
        );
        this.datosGeneralesControl.controls.diasVencimiento.setValue(
          this.selectedProducto.diasVencimiento
        );
        this.datosGeneralesControl.controls.lote.setValue(
          this.selectedProducto.lote
        );
        this.datosGeneralesControl.controls.activo.setValue(
          this.selectedProducto.activo
        );
        if (this.selectedProducto?.envase != null) {
          this.onSelectEnvase(this.selectedProducto.envase);
        }

        this.getPresentacionPorProductoId(res.id);

        this.loadImagenPrincipal();
        // Todos los avances en el mismo turno: repartidos en dos timers, las animaciones de los pasos se
        // pisaban y Presentaciones quedaba activa pero corrida fuera de la vista.
        const conSubfamilia = this.selectedProducto.subfamilia != null;
        setTimeout(() => {
          this.stepper.next();
          if (conSubfamilia) {
            this.stepper.next();
            this.stepper.next();
          }
        }, 500);
      } });
  }

  createForm() {
    this.tipoProductoControl = new FormGroup({ familia: this.familiaControl });
    this.categoriaControl = new FormGroup({
      subfamilia: this.subfamiliaControl,
    });
    this.datosGeneralesControl = new FormGroup({
      descripcion: new FormControl(null, Validators.required),
      descripcionFactura: new FormControl(null),
      iva: new FormControl("10"),
      balanza: new FormControl(null),
      garantia: new FormControl(null),
      tiempoGarantia: new FormControl(null, [
        Validators.min(1),
        Validators.max(60),
      ]), //en dias
      ingrediente: new FormControl(null),
      combo: new FormControl(null),
      stock: new FormControl(true),
      cambiable: new FormControl(null),
      esAlcoholico: new FormControl(null),
      promocion: new FormControl(null),
      vencimiento: new FormControl(null),
      diasVencimiento: new FormControl(null),
      lote: new FormControl(false),
      subfamilia: new FormControl(null),
      tipoConservacion: new FormControl(null),
      ingredientesList: new FormControl(null),
      existenciaTotal: new FormControl(null),
      observacion: new FormControl(null),
      sucursales: new FormControl(null),
      productoUltimasCompras: new FormControl(null),
      precio1: new FormControl(null),
      precio2: new FormControl(null),
      precio3: new FormControl(null),
      isEnvase: new FormControl(null),
      poseeEnvase: new FormControl(null),
      envase: new FormControl(null),
      activo: new FormControl(true)
    });
    this.datosGeneralesControl.controls.envase.disable();

    this.imagenesControl = new FormGroup({
      imagenPrincipal: new FormControl(null),
    });
    this.codigosControl = new FormGroup({
      codigo: new FormControl(null, Validators.required),
      tipoCodigo: new FormControl(null),
      codigoActivo: new FormControl(null),
    });
    this.presentacionControl = new FormGroup({
      descripcion: new FormControl(null),
      buscarPresentacion: new FormControl(null),
      activo: new FormControl(null),
      principal: new FormControl(null),
      codigoPrecio: new FormControl(null),
      tipoPresentacion: new FormControl(null),
      cantidad: new FormControl(null),
    });
    this.preciosControl = new FormGroup({
      codigoPrecio: new FormControl(null),
      precio: new FormControl(null, [Validators.min(1)]),
      sucursalPrecio: new FormControl(null),
    });

    //inicializacion

    //listeners para los forms
  }
  // funciones datos generales
  onDescripcionFacturaOut() {
    if (
      this.datosGeneralesControl.controls.descripcionFactura.value == null ||
      this.datosGeneralesControl.controls.descripcionFactura.value == ""
    ) {
      this.datosGeneralesControl.controls.descripcionFactura.setValue(
        this.datosGeneralesControl.controls?.descripcion.value
      );
    }
  }

  onSelectEnvase(envase: Producto) {
    this.datosGeneralesControl.controls.envase.setValue(envase.descripcion);
    this.selectedEnvase = envase;
    this.datosGeneralesControl.controls.poseeEnvase.setValue(true);
  }

  onProductoSave() {
    if (this.productoSinCargar) {
      // Se abrió para editar y el producto no cargó: guardar así crearía uno nuevo
      this.notificacionService.openWarn('El producto no se pudo cargar: usá «Reintentar» antes de guardar.', 5);
      return;
    }
    let subfamiliaCambiada = false;
    if (this.selectedProducto?.subfamilia?.id != this.selectedSubfamilia?.id) {
      subfamiliaCambiada = true;
    }
    
    if (this.selectedProducto != null && !this.datosGeneralesControl.dirty && !subfamiliaCambiada) {
      //nada
    } else {
      const {
        id,
        descripcion,
        descripcionFactura,
        iva,
        unidadPorCaja,
        unidadPorCajaSecundaria,
        balanza,
        stock,
        garantia,
        tiempoGarantia,
        cambiable,
        ingredientes,
        combo,
        promocion,
        vencimiento,
        diasVencimiento,
        lote,
        tipoConservacion,
        subfamiliaId,
        isEnvase,
        envaseId,
        activo,
        creadoEn
      } = this.datosGeneralesControl.value;
      let productoInput = new ProductoInput();
      productoInput = {
        id,
        descripcion,
        descripcionFactura,
        iva,
        unidadPorCaja,
        unidadPorCajaSecundaria,
        balanza,
        stock,
        garantia,
        tiempoGarantia,
        cambiable,
        ingredientes,
        combo,
        promocion,
        vencimiento,
        diasVencimiento,
        lote,
        tipoConservacion,
        subfamiliaId,
        isEnvase,
        envaseId,
        activo,
        creadoEn
      };
      if (this.selectedProducto != null) {
        productoInput.id = this.selectedProducto.id;
        productoInput.creadoEn = dateToString(this.selectedProducto.creadoEn)
      }
      productoInput.descripcion = productoInput?.descripcion.toUpperCase();
      if (productoInput?.descripcionFactura == null)
        productoInput.descripcionFactura = productoInput.descripcion;
      productoInput.descripcionFactura =
        productoInput?.descripcionFactura.toUpperCase();
      productoInput.subfamiliaId = this.selectedSubfamilia.id;
      productoInput.envaseId = this.selectedEnvase?.id;
      this.productoService
        .onSaveProducto(productoInput)
        .pipe(untilDestroyed(this))
        .subscribe({ error: (error) => {
          // Un rechazo del servidor ya lo avisa el servicio; sin respuesta (también la respuesta vacía, que llega
          // como arreglo y el servicio solo nombra) pudo haberse guardado
          if (!esRechazoDelServidor(error) && !esTimeoutDeLink(error)) {
            this.notificacionService.openWarn(
              'No se pudo confirmar el guardado del producto: pudo haberse guardado. Revisalo en la lista antes de reintentar.', 10);
          }
        }, next: (res) => {
          if (res != null) {
            this.selectedProducto = res;
            this.stepper.next();
            this.notificacionService.openSucess("Producto guardado correctamente", 4);
          } else {
            this.stepper.previous();
            setTimeout(() => {
              this.nombreInput.nativeElement.focus();
            }, 100);
          }
        } });
    }
  }

  onDatosGeneralesNext() {
    const controlDescripcion = this.datosGeneralesControl.controls.descripcion;
    const descripcion: string = controlDescripcion.value;

    if (!descripcion || !this.datosGeneralesControl.valid) {
      return;
    }
    if (this.productoSinCargar) {
      this.notificacionService.openWarn('El producto no se pudo cargar: usá «Reintentar» antes de guardar.', 5);
      return;
    }

    const descripcionUpper = descripcion.toUpperCase();

    if (
      this.selectedProducto &&
      this.selectedProducto.descripcion === descripcionUpper
    ) {
      this.onProductoSave();
      return;
    }

    this.productoService
      .onProductoDescripcionExists(descripcionUpper)
      .pipe(untilDestroyed(this))
      .subscribe(
        (exists: boolean) => {
          if (exists == null) {
            // Sin respuesta útil no se sabe si el nombre está repetido: no se guarda
            this.notifiActionBar.openWarn("No se pudo validar el nombre del producto", 4);
            return;
          }
          if (exists === true) {
            this.matDialog.open(ProductoDuplicadoDialogComponent, {
              data: { descripcion: descripcionUpper },
            }).afterClosed().pipe(untilDestroyed(this)).subscribe(() => {
              setTimeout(() => {
                this.nombreInput.nativeElement.focus();
              }, 150);
            });
          } else {
            this.onProductoSave();
          }
        },
        () => {
          this.notifiActionBar.notification$.next({
            texto: "No se pudo validar el nombre del producto",
            color: NotificacionColor.warn,
            duracion: 4,
          });
        }
      );
  }
  // funciones datos generales

  //funciones de codigos

  nextFamilia() {
    this.familiaControl.setValue(this.selectedFamilia);
    this.onFilterSubfamilia();
    setTimeout(() => {
      this.stepper.next();
    }, 500);
  }

  onCambiarFamilia() {
    const tableData: TableData[] = [
      { id: 'id', nombre: 'ID' },
      { id: 'nombre', nombre: 'Nombre' },
    ];
    const dialogData: SearchListtDialogData = {
      query: this.familiasSearchGQL,
      tableData,
      titulo: 'Cambiar Familia',
      search: true,
      inicialSearch: true,
      paginator: true,
      searchFieldName: 'texto',
      queryData: {
        texto: '',
        page: 0,
        size: 15,
      },
    };
    this.matDialog
      .open(SearchListDialogComponent, {
        data: dialogData,
        width: '60%',
        height: '80%',
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res: Familia) => {
        if (res != null && res.id != null) {
          this.onFamiliaSelect(res);
          this.familiaDataSource.data = [res];
          this.selectedSubfamilia = null;
          this.subfamiliaDataSource.data = [];
          this.nextFamilia();
        }
      });
  }

  onCambiarSubfamilia() {
    const tableData: TableData[] = [
      { id: 'id', nombre: 'ID' },
      { id: 'nombre', nombre: 'Nombre' },
    ];
    const dialogData: SearchListtDialogData = {
      query: this.subfamiliasSearchGQL,
      tableData,
      titulo: 'Cambiar Subfamilia',
      search: true,
      inicialSearch: true,
      paginator: true,
      searchFieldName: 'texto',
      queryData: {
        familiaId: this.selectedFamilia?.id,
        texto: '',
        page: 0,
        size: 15,
      },
    };
    this.matDialog
      .open(SearchListDialogComponent, {
        data: dialogData,
        width: '60%',
        height: '80%',
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res: Subfamilia) => {
        if (res != null && res.id != null) {
          this.onSubfamiliaSelect(res);
          this.subfamiliaDataSource.data = [res];
        }
      });
  }

  onEditarFamilia() {
    if(this.stepper){
      this.stepper.selectedIndex = 0;
    }
  }

  seleccionarSubfamilia(tipo) {
    const { requestId } = this.cargandoDialog.openDialog();
    this.selectedSubfamilia = tipo;
    if (this.selectedFamilia?.nombre == "BEBIDAS") {
      this.datosGeneralesControl.controls.esAlcoholico.setValue(true);
      this.datosGeneralesControl.controls.stock.setValue(true);
      this.datosGeneralesControl.controls.vencimiento.setValue(true);
      this.datosGeneralesControl.controls.tipoConservacion.setValue(
        TipoConservacion.ENFRIABLE
      );
    }

    setTimeout(() => {
      this.nombreInput.nativeElement.focus();
    }, 100);

    setTimeout(() => {
      this.stepper.next();
      this.cargandoDialog.closeDialog(requestId);
    }, 500);
  }

  filtrarFamilias() {
    this.filteredFamilias = this.familiasList?.filter(
      (c) => c.id == this.selectedFamilia?.id
    );
  }

  cargarTipoConservacion() {
    for (let key in TipoConservacion) {
      let tipo: string = TipoConservacion[key];
      this.tipoConservacionList.push(tipo);
    }
  }

  onQrCode() {
    let nombre = this.datosGeneralesControl.controls.descripcion.value;
    this.codigoImagenQr = Date.now().toString();
    this.matDialog
      .open(QrCodeComponent, {
        data: {
          nombre,
          codigo: this.codigoImagenQr,
        },
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        let objectUrl = URL.createObjectURL(res);
        this.imagenPrincipal = this.sanitizer.bypassSecurityTrustUrl(objectUrl);
        this.imagenPrincipalGrande = this.imagenPrincipal;
        var reader = new FileReader();
        reader.readAsDataURL(res);
        reader.onloadend = () => {
          let base64data = reader.result;
          this.presentacionService.onImageSave(
            base64data.toString(),
            `${this.selectedProducto.id}.jpg`
          );
        };
      });
  }

  // familia

  addFamilia() {
    this.matDialog
      .open(AddFamiliaDialogComponent, {
        width: "500px",
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          setTimeout(() => {
            this.familiaDataSource.data = updateDataSource(
              this.familiaDataSource.data,
              res
            );
            this.selectedFamilia = res;
          }, 500);
        }
      });
  }

  addSubfamilia() {
    this.matDialog
      .open(AddSubfamiliaDialogComponent, {
        width: "500px",
        data: {
          familiaId: this.selectedFamilia.id,
        },
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res?.sinConfirmar) {
          // El alta quedó sin confirmar (pudo haberse guardado): se recarga la lista para que se vea si está
          this.onSearchSubfamilia();
          return;
        }
        if (res != null) {
          setTimeout(() => {
            this.selectedSubfamilia = res;
            // this.seleccionarSubfamilia(res)
          }, 500);
        }
      });
  }

  onFamiliaRightClick(item, event) {
    event.preventDefault();
    this.matDialog
      .open(AddFamiliaDialogComponent, {
        data: {
          familia: item,
        },
        width: "500px",
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
        }
      });
  }

  //familia

  onFinalizar() {
    if (this.isDialog) {
      this.matDialogRef.close(this.selectedProducto);
    } else {
      this.tabService.removeTab(this.data.id - 1);
      this.tabService.addTab(
        new Tab(ProductoComponent, "Nuevo Producto", null, ListCompraComponent)
      );
    }
  }

  //carga de imagen
  img: any;

  onFileInput(e: any) {
    let file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      this.img = reader.result as string;
      this.matDialog
        .open(CortarImagenDialogComponent, {
          data: {
            imagen: e,
          },
          width: "50%",
          height: "50%",
          disableClose: false,
        })
        .afterClosed()
        .pipe(untilDestroyed(this))
        .subscribe((res) => {
          if (res != null) {
            this.presentacionService
              .onImageSave(res, `${this.selectedPresentacion.id}.jpg`)
              .pipe(untilDestroyed(this))
              .subscribe({
                next: (res2) => {
                  // Antes `!= null` tomaba también el false como éxito y mostraba una foto que no se guardó (#501)
                  if (res2 === true) {
                    let presentacionIndex =
                      this.presentacionesDataSource.data.findIndex(
                        (p) => p.id == this.selectedPresentacion.id
                      );
                    // res2 es el Boolean de la mutation: la foto es la que se acaba de subir.
                    this.presentacionesDataSource.data[
                      presentacionIndex
                    ].imagenPrincipal = res;
                    if (this.selectedPresentacion?.principal == true) {
                      this.imagenPrincipal = res;
                      this.imagenPrincipalGrande = res;
                    }
                  } else {
                    this.notificacionService.openWarn('No se pudo guardar la imagen. Volvé a subirla.');
                  }
                },
                // En un rechazo el genérico ya mostró el motivo. Sin respuesta pudo guardarse; subirla otra vez la pisa
                error: (e) => {
                  const aviso = erroresDeRechazo(e) == null ? avisoTrasMutacion(e, 'se guardó la imagen') : null;
                  if (aviso != null) {
                    this.notificacionService.openWarn(aviso, 8);
                  }
                },
              });
          }
        });
    };
    reader.readAsDataURL(file);
  }

  loadImagenPrincipal() {
    // La de la presentacion principal, que es la que resuelve el backend. No se toma de
    // presentaciones[].imagenPrincipal: sin foto el central manda ahi un relleno gris.
    this.imagenPrincipal = this.selectedProducto?.imagenPrincipalMiniatura ?? null;
    this.imagenPrincipalGrande =
      this.selectedProducto?.imagenPrincipalMediana ?? this.imagenPrincipal;
  }

  // @HostListener("window:keyup", ["$event"])
  // keyEvent(event: KeyboardEvent) {
  //   let key = event.key;
  //   let isNumber = (+key).toString() === key;

  //   switch (this.stepper.selectedIndex) {
  //     case 0:
  //       if (isNumber) {
  //         if (this.familiasList.length >= +key) {
  //           this.seleccionarFamilia(this.familiasList[+key - 1]);
  //         }
  //       } else {
  //         if (key == "Enter") {
  //           // if (this.selectedFamilia != null) {
  //           //   this.stepper.next();
  //           // }
  //         }
  //       }
  //       break;
  //     case 1:
  //       if (isNumber) {
  //         if (this.subfamiliasList.length >= +key) {
  //           this.seleccionarSubfamilia(this.subfamiliasList[+key - 1]);
  //         }
  //       } else {
  //         if (key == "Enter") {
  //           // if (this.selectedSubfamilia != null) {
  //           //   this.stepper.next();
  //           // }
  //         }
  //       }
  //       break;
  //     case 2:
  //       if (key == "Enter") {
  //         // if (this.datosGeneralesControl.valid) {
  //         //   this.onProductoSave();
  //         //   this.stepper.next();
  //         // }
  //       }
  //       break;
  //     case 3:
  //       if (key == "Enter") {
  //       }
  //       break;
  //     case 3:
  //       if (key == "Enter") {
  //       }
  //       break;
  //     case 4:
  //       if (key == "Enter") {
  //       }
  //       break;
  //     case 5:
  //       // if (key == "Enter") {
  //       //   this.onFinalizar();
  //       // }
  //       break;

  //     default:
  //       break;
  //   }
  // }

  copyToClip(text) {
    this.copyToClipService.copy(text);
    this.notifiActionBar.notification$.next({
      texto: "Copiado",
      color: NotificacionColor.success,
      duracion: 1,
    });
  }

  // funciones de presentacion

  selectedPresentacion: Presentacion | null;
  isPresentacionLoading = false;
  presentacionesFallo = false;
  private lecturaPresentaciones = 0;
  /** Se abrió para editar y el producto todavía no cargó (o falló): no se guarda, para no crear uno nuevo (#390). */
  productoSinCargar = false;
  productoCargaFallo = false;
  private productoIdACargar: number = null;
  codigoPrincipal: Codigo;
  expandedPresentacion: any;
  @ViewChild("presentacionTable") presentacionTable: MatTable<Presentacion>;
  @ViewChild("codigoTable") codigoTable: MatTable<Codigo>;
  @ViewChild("precioTable") precioTable: MatTable<PrecioPorSucursalService>;

  getPresentacionPorProductoId(id) {
    const lectura = ++this.lecturaPresentaciones; // solo aplica la última (recargas solapadas)
    this.isPresentacionLoading = true;
    this.presentacionesFallo = false;
    this.presentacionService
      .onGetPresentacionesPorProductoIdParaDialogo(id)
      .pipe(untilDestroyed(this))
      .subscribe({ error: () => {
        if (lectura !== this.lecturaPresentaciones) return;
        this.marcarPresentacionesSinCargar();
        this.notificacionService.openWarn('No se pudieron cargar las presentaciones: usá «Reintentar».', 5);
      }, next: (data) => {
        if (lectura !== this.lecturaPresentaciones) return;
        if (data == null) {
          this.marcarPresentacionesSinCargar(); // error del servidor: ya se avisó
          return;
        }
        this.presentacionesList = data;
        this.presentacionesDataSource.data = [...this.presentacionesList];
        this.isPresentacionLoading = false;
        this.calcularPreciosPrincipales();
        this.cargarSimbolosDePrecios();
      } });
  }

  /**
   * Símbolo de la moneda de cada precio que NO está en la de la empresa, por id de precio. Se lee con una
   * operación aparte que puede fallar (servidor viejo): sin símbolo, el precio se ve como siempre.
   */
  simbolosPrecio: Record<string, string> = {};

  private cargarSimbolosDePrecios(): void {
    if (this.simbolosSub) return;
    this.precioMonedaService.asegurarMapaCentral();
    // Del mapa en caché de precios en otra moneda: vacío en bodega, y si no se pudo leer, sin símbolos
    this.simbolosSub = this.precioMonedaService.mapaCentral$.pipe(untilDestroyed(this)).subscribe((e) => {
      const nuevos: Record<string, string> = {};
      const formatos: Record<string, string> = {};
      e.mapa.forEach((moneda, precioId) => {
        if (this.monedaModulo.esMonedaEmpresa(moneda)) return;
        nuevos[precioId] = moneda.simbolo || '';
        const d = moneda?.decimales != null && moneda.decimales >= 0 ? moneda.decimales : 2;
        formatos[precioId] = `1.${d}-${d}`;
      });
      this.simbolosPrecio = nuevos;
      this.formatosPrecio = formatos;
      this.calcularPreciosPrincipales();
    });
  }
  private simbolosSub: Subscription;
  /** Formato de número por id de precio, solo para precios que no están en la moneda de la empresa. */
  private formatosPrecio: Record<string, string> = {};

  /** Precio principal de cada presentación (por id) y del resumen, con su moneda si no es la de la empresa (#713). */
  precioPrincipalFila: Record<string, PrecioPrincipalVista> = {};
  precioPrincipalResumen: PrecioPrincipalVista | null = null;

  /** Se llama al llegar el mapa y al llegar las presentaciones: cualquiera puede llegar primero. */
  private calcularPreciosPrincipales(): void {
    const filas: Record<string, PrecioPrincipalVista> = {};
    let resumen: PrecioPrincipalVista | null = null;
    (this.presentacionesList || []).forEach((presentacion) => {
      const precio = precioPrincipalDePresentacion(presentacion);
      if (precio?.precio == null) return;
      const id = String(precio.id);
      const vista: PrecioPrincipalVista = {
        precio: precio.precio,
        simbolo: this.simbolosPrecio[id] ?? null,
        formato: this.formatosPrecio[id] ?? '1.0-2',
      };
      filas[String(presentacion.id)] = vista;
      if (presentacion.principal === true && resumen == null) resumen = vista; // la primera, como monedaDelPrecioPrincipalDe
    });
    this.precioPrincipalFila = filas;
    this.precioPrincipalResumen = resumen;
  }

  /** No se dejan a la vista presentaciones, códigos ni precios de una carga anterior. */
  private marcarPresentacionesSinCargar(): void {
    this.isPresentacionLoading = false;
    this.presentacionesFallo = true;
    this.presentacionesList = [];
    this.presentacionesDataSource.data = [];
    this.calcularPreciosPrincipales();
    this.expandedPresentacion = null;
    this.selectedPresentacion = null;
  }

  reintentarPresentaciones(): void {
    if (this.selectedProducto?.id != null) this.getPresentacionPorProductoId(this.selectedProducto.id);
  }

  onAdicionarPresentacion() {
    let data = new AdicionarPresentacionData();
    data.producto = this.selectedProducto;
    this.matDialog
      .open(AdicionarPresentacionComponent, {
        data,
        width: "25%",
        minWidth: "480px", // los tres toggles (Principal, Activo, Es promoción) en una fila
        disableClose: true,
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        // `sinConfirmar`: el alta quedó sin respuesta y pudo haberse guardado
        if (res?.id != null || res?.sinConfirmar) {
          // Recargar todas las presentaciones para asegurar sincronización completa
          this.getPresentacionPorProductoId(this.selectedProducto.id);
        }
        // Presentación de promoción: sigue con su precio. Va con el objeto guardado: la tabla todavía recarga
        if (res?.id != null && res.promocion === true) this.abrirPrecio(res, null, true);
        // Las demás siguen con su foto. La promo no, para no apilarlo sobre precio → sucursales: la busca desde la fila.
        else if (res?.id != null) this.abrirSugerenciasImagen(res);
      });
  }

  /** Panel lateral con fotos de internet para la presentación; la elegida queda guardada al cerrar. */
  abrirSugerenciasImagen(presentacion: Presentacion) {
    const data: SugerenciasImagenPanelData = { presentacion, producto: this.selectedProducto };
    this.matDialog
      .open(SugerenciasImagenPanelComponent, { ...SUGERENCIAS_IMAGEN_PANEL_CONFIG, data })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((imagen: string) => {
        if (imagen == null) return;
        // La tabla puede haberse recargado mientras el panel estaba abierto: se busca la fila por id.
        const fila = this.presentacionesDataSource.data.find((p) => p.id == presentacion.id);
        if (fila != null) fila.imagenPrincipal = imagen;
        if ((fila ?? presentacion)?.principal == true) {
          this.imagenPrincipal = imagen;
          this.imagenPrincipalGrande = imagen;
        }
        this.notificacionService.openSucess('Imagen guardada');
      });
  }

  onPresentacionRowClick(row: Presentacion) {
    this.selectedPresentacion = row;
    let data = new AdicionarPresentacionData();
    data.producto = this.selectedProducto;
    data.presentacion = row;
    this.matDialog
      .open(AdicionarPresentacionComponent, {
        data,
        width: "50%",
        disableClose: true,
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res?.id != null) {
          this.getPresentacionPorProductoId(this.selectedProducto.id);
        }
      });
  }

  onPresentacionSelect(row: Presentacion) {
    this.selectedPresentacion = row;
    // Lo de la presentación anterior no queda si la consulta falla. (Las tablas a la vista salen de la consulta
    // de presentaciones; estas dos fuentes son auxiliares, por eso un fallo acá no avisa.)
    this.selectedPresentacionCodigoDataSource.data = [];
    this.selectedPresentacionPrecioDataSource.data = [];
    if (row != null) {
      this.codigoService
        .onGetCodigosPorPresentacionId(row.id, true, PROPAGAR_ERROR_DE_RED, CONSULTA_PRODUCTO)
        .pipe(untilDestroyed(this))
        .subscribe({ error: () => {}, next: (res: Codigo[]) => {
          if (this.selectedPresentacion !== row) return; // ya se eligió otra
          this.selectedPresentacionCodigoDataSource.data = res ?? [];
          this.precioPorSucursalService
            .onGetPrecioPorSurursalPorPresentacionId(row.id, true, PROPAGAR_ERROR_DE_RED, CONSULTA_PRODUCTO)
            .pipe(untilDestroyed(this))
            .subscribe({ error: () => {}, next: (res2: PrecioPorSucursal[]) => {
              if (this.selectedPresentacion !== row) return;
              this.selectedPresentacionPrecioDataSource.data = res2 ?? [];
            } });
        } });
    }
  }

  onImageClick(row: Presentacion) {
    let data = new VizualizarImagenData();
    data.entity = row;
    data.service = this.presentacionService;
    data.url = "productos/presentaciones";
    // El visor devuelve la misma fila modificada: se guarda la foto de antes para saber si cambió.
    const fotoAnterior = row.imagenPrincipal;
    this.matDialog
      .open(VizualizarImagenDialogComponent, {
        data,
        disableClose: true,
        height: "80%",
        width: "80%",
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          let presentacionIndex = this.presentacionesDataSource.data.findIndex(
            (p) => p.id == row.id
          );
          this.presentacionesDataSource.data[presentacionIndex] = res;
          // Una foto cambiada desde el visor (subida o de internet) también es la del resumen si es la principal.
          if (res.principal == true && res.imagenPrincipal != null && res.imagenPrincipal !== fotoAnterior) {
            this.imagenPrincipal = res.imagenPrincipal;
            this.imagenPrincipalGrande = res.imagenPrincipal;
          }
        }
      });
  }

  onDeletePresentacion(presentacion: Presentacion) {
    this.dialogo.confirm(
      'Atención!!', 
      'Realmente deseas eliminar esta presentación?', 
      'Todos los códigos y precios también serán eliminados.', 
      [`Descripción: ${presentacion.descripcion}`, `Cantidad: ${presentacion.cantidad}`]
    ).pipe(untilDestroyed(this)).subscribe(confirmed => {
      if (confirmed) {
        const { requestId } = this.cargandoDialog.openDialog();
        this.presentacionService
          .onDeletePresentacion(presentacion)
          .pipe(untilDestroyed(this))
          .subscribe((res) => {
            this.cargandoDialog.closeDialog(requestId);

            if (res === true || res === 'true' || res != null) {
              this.notifiActionBar.notification$.next({
                texto: "Presentación eliminada correctamente",
                color: NotificacionColor.success,
                duracion: 3
              });
              this.getPresentacionPorProductoId(this.selectedProducto.id);
            }
          }, error => {
            this.cargandoDialog.closeDialog(requestId);
            this.notifiActionBar.notification$.next({
              texto: "Error al eliminar la presentación",
              color: NotificacionColor.warn,
              duracion: 3
            });
            console.error('Error al eliminar presentación:', error);
          });
      }
    });
  }

  //fin funciones de presentacion

  //adicionar codigo y precio
  onAddCodigo(index?, presentacionIndex?) {
    const presentacion = this.presentacionesDataSource.data[presentacionIndex];
    if (!presentacion) {
      console.error('No se pudo encontrar la presentación en el índice:', presentacionIndex);
      return;
    }
    
    presentacion.producto = this.selectedProducto;
    let data = new AdicionarCodigoData();
    data.codigo = index === null ? null : this.selectedCodigo;
    data.presentacion = presentacion;
    // Asegurar nombre del producto en la etiqueta térmica del diálogo de código
    if (data.presentacion && !data.presentacion.producto && this.selectedProducto) {
      data.presentacion.producto = this.selectedProducto;
    } else if (
      data.presentacion?.producto &&
      !data.presentacion.producto.descripcion &&
      this.selectedProducto?.descripcion
    ) {
      data.presentacion.producto.descripcion = this.selectedProducto.descripcion;
    }
    data.index = index;
    data.presentacionIndex = presentacionIndex;
    this.matDialog
      .open(AdicionarCodigoDialogComponent, {
        data,
        minWidth: '500px',
        disableClose: true,
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res: {codigo: Codigo, index: number, presentacionIndex: number}) => {
        this.selectedCodigo = null;
        
        if (res != null) {
          this.getPresentacionPorProductoId(this.selectedProducto.id);
        }
      });
  }

  onEditCodigo(codigo: Codigo, i, presentacionIndex) {
    this.selectedCodigo = codigo;
    this.onAddCodigo(i, presentacionIndex);
  }

  onDeleteCodigo(codigo: Codigo, codigoIndex) {
    this.codigoService.onDeleteCodigo(codigo).pipe(untilDestroyed(this)).subscribe((res) => {
      if (res) {
        this.getPresentacionPorProductoId(this.selectedProducto.id);
      }
    });
  }

  onAddPrecio(index?, presentacionIndex?) {
    const presentacion = this.presentacionesDataSource.data[presentacionIndex];
    if (!presentacion) {
      console.error('No se pudo encontrar la presentación en el índice:', presentacionIndex);
      return;
    }
    
    this.abrirPrecio(presentacion, index === null ? null : this.selectedPrecio);
  }

  /** `promocion`: el alta llega marcada como precio de promoción (viene del alta de una presentación promo). */
  private abrirPrecio(presentacion: Presentacion, precio: PrecioPorSucursal, promocion = false) {
    // Única puerta al diálogo de precio (menú, botón +, clic en la fila y alta promo).
    if (!this.puedeGestionarPrecios) {
      if (promocion) this.notificacionService.openWarn(
        'La presentación quedó guardada como promoción, sin precio: alguien con permiso de precios tiene que cargárselo.', 10);
      return;
    }
    let data = new AdicionarPrecioPorSucursalData();
    data.precio = precio;
    data.presentacion = presentacion;
    data.promocion = promocion;
    // Para avisar cuando el precio quede por debajo del margen mínimo sobre el costo.
    data.costoMedio = this.selectedProducto?.costo?.costoMedio;
    data.productoId = this.selectedProducto?.id;
    this.matDialog
      .open(AdicionarPrecioDialogComponent, {
        data,
        minWidth: '480px', // los tres toggles (Principal, Activo, Es promoción) en una fila
        disableClose: true,
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        this.selectedPrecio = null;
        
        if (res != null) {
          this.getPresentacionPorProductoId(this.selectedProducto.id);
        }
        if (res?.id != null && res.promocion === true) {
          // Precio de promoción guardado inactivo: falta decir en qué sucursales vale
          this.abrirPromociones(res, presentacion);
        } else if (promocion && res == null) {
          this.notificacionService.openWarn(
            'La presentación quedó guardada como promoción, sin precio: agregáselo desde la fila cuando quieras.', 8);
        }
      });
  }

  onEditPrecio(precio: PrecioPorSucursal, i, presentacionIndex) {
    this.selectedPrecio = precio;
    this.onAddPrecio(i, presentacionIndex);
  }

  onPrecioEspecial(precio: PrecioPorSucursal, presentacionIndex: number) {
    this.abrirPromociones(precio, this.presentacionesDataSource.data[presentacionIndex]);
  }

  private abrirPromociones(precio: PrecioPorSucursal, presentacion: Presentacion) {
    const data = new PrecioEspecialDialogData();
    data.precio = precio;
    data.presentacion = presentacion;
    data.costoMedio = this.selectedProducto?.costo?.costoMedio;
    data.productoDescripcion = this.selectedProducto?.descripcion;
    this.matDialog.open(PrecioEspecialDialogComponent, { data, disableClose: true, panelClass: 'precio-especial-panel' });
  }

  /** Clientes para los que está reservado el precio (SPEC-PRECIO-RESERVADO-CLIENTE). */
  onPrecioClientes(precio: PrecioPorSucursal, presentacionIndex: number) {
    const data = new PrecioClienteDialogData();
    data.precio = precio;
    data.presentacion = this.presentacionesDataSource.data[presentacionIndex];
    data.productoDescripcion = this.selectedProducto?.descripcion;
    this.matDialog
      .open(PrecioClienteDialogComponent, { data, disableClose: true, panelClass: 'precio-cliente-panel' })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((huboCambios) => {
        if (huboCambios && this.selectedProducto?.id != null) this.getPresentacionPorProductoId(this.selectedProducto.id);
      });
  }

  onDeletePrecio(precio: PrecioPorSucursal, precioIndex) {
    this.precioPorSucursalService
      .onDelete(precio)
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res) {
          this.getPresentacionPorProductoId(this.selectedProducto.id);
        }
      });
  }

  //"could not execute statement; SQL [n/a]; constraint [presentacion_producto_fk]; nested exception is org.hibernate.exception.ConstraintViolationException: could not execute statement"

  //change detector refresh
  refresh() {
    this.changeDetectorRefs.detectChanges();
  }

  onSearchEnvase() {
    this.buscador
      .abrir("envase")
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          this.onSelectEnvase(res);
        }
      });
  }

  ngOnDestroy(): void {
    this.isEnvaseSub.unsubscribe();
  }

  onImprimirCodigoDeBarra(codigo) {
    const valor = (codigo?.codigo || "").toString().trim();
    if (!valor) {
      this.notificacionService.notification$.next({
        texto: "El código no tiene valor para imprimir",
        color: NotificacionColor.warn,
        duracion: 3,
      });
      return;
    }
    const impresoraConfig = (
      this.configuracionService.getConfig()?.printers?.ticket || ""
    ).trim();

    this.thermalPrinterService
      .getPrinters()
      .pipe(untilDestroyed(this))
      .subscribe((printers) => {
        const list = printers || [];
        const match = impresoraConfig
          ? list.find(
              (p) =>
                (p.name || "").toLowerCase() === impresoraConfig.toLowerCase()
            )
          : null;
        const printerName =
          match?.name ||
          impresoraConfig ||
          list[0]?.name ||
          "";

        if (!printerName) {
          this.notificacionService.notification$.next({
            texto: "No se encontraron impresoras térmicas",
            color: NotificacionColor.danger,
            duracion: 3,
          });
          return;
        }
        this.thermalPrinterService
          .printBarcodeLabel(
            printerName,
            valor,
            "CODE128",
            true,
            true,
            this.selectedProducto.descripcion
          )
          .pipe(untilDestroyed(this))
          .subscribe();
      });
  }

  onFilterFamilia() {
    // Un filtro nuevo arranca en la página 1.
    this.familiaPag.filtrar();
  }

  abrirFiltroFamilia() {
    console.log("entro en abrir filtro");

    this.filtroFamiliaOpen = !this.filtroFamiliaOpen;
    if (!this.filtroFamiliaOpen) {
      this.onFilterFamilia();
    } else {
      setTimeout(() => {
        this.focusFilterFamiliaInput();
      }, 100);
    }
  }

  focusFilterFamiliaInput() {
    this.filtroFamiliaInput.nativeElement.focus();
  }

  onEditFamilia(familia: Familia, index) {
    this.matDialog
      .open(AddFamiliaDialogComponent, {
        data: {
          familia,
        },
        width: "500px",
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          this.familiaDataSource.data = updateDataSource(
            this.familiaDataSource.data,
            res,
            index
          );
          this.onFamiliaSelect(res);
        }
      });
  }
  onDeleteFamilia(familia: Familia, index) {}

  onFamiliaSelect(familia) {
    this.selectedFamilia = familia;
    this.expandedElementFamilia = familia;
  }

  onFilterSubfamilia() {
    // Un filtro nuevo (u otra familia) arranca en la página 1.
    if (this.prepararBusquedaSubfamilia()) this.subfamiliaPag.filtrar();
  }

  abrirFiltroSubfamilia() {
    this.filtroSubfamiliaOpen = !this.filtroSubfamiliaOpen;
    if (!this.filtroSubfamiliaOpen) {
      this.onFilterSubfamilia();
    } else {
      setTimeout(() => {
        this.focusFilterSubfamiliaInput();
      }, 100);
    }
  }

  focusFilterSubfamiliaInput() {
    this.filtroSubfamiliaInput.nativeElement.focus();
  }

  onEditSubfamilia(subfamilia: Subfamilia, index) {
    this.matDialog
      .open(AddSubfamiliaDialogComponent, {
        data: {
          subfamilia,
        },
        width: "500px",
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          this.subfamiliaDataSource.data = updateDataSource(
            this.subfamiliaDataSource.data,
            res,
            index
          );
          this.onSubfamiliaSelect(res);
        }
      });
  }
  onDeleteSubfamilia(familia: Familia, index) {}

  onSubfamiliaSelect(e) {
    this.selectedSubfamilia = e;
    this.expandedElementSubfamilia = e;
  }

  nextSubfamilia() {
    this.subfamiliaControl.setValue(this.selectedSubfamilia);
    this.stepper.next();
    setTimeout(() => {
      this.nombreInput.nativeElement.focus();
    }, 500);
  }

  print(p) {
    console.log(p);
  }
}
