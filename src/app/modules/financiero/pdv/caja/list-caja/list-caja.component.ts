import { UsuariosResumenGQL } from '../../../../personas/usuarios/graphql/consultasResumen';
import {
  animate,
  state,
  style,
  transition,
  trigger,
} from "@angular/animations";
import { Component, OnInit, inject } from '@angular/core';
import { PaginacionLista } from '../../../../../shared/components/paginacion/paginacion-lista';
import { FormControl, FormGroup, Validators } from "@angular/forms";
import { MatDialog } from "@angular/material/dialog";
import { MatTableDataSource } from "@angular/material/table";
import { updateDataSource } from "../../../../../commons/core/utils/numbersUtils";
import { Tab } from "../../../../../layouts/tab/tab.model";
import { TabData, TabService } from "../../../../../layouts/tab/tab.service";
import { CargandoDialogService } from "../../../../../shared/components/cargando-dialog/cargando-dialog.service";
import {
  SearchListDialogComponent,
  SearchListtDialogData,
} from "../../../../../shared/components/search-list-dialog/search-list-dialog.component";
import { ListVentaComponent } from "../../../../operaciones/venta/list-venta/list-venta.component";
import { VentaService } from "../../../../operaciones/venta/venta.service";
import { Funcionario } from "../../../../personas/funcionarios/funcionario.model";
import { PdvSearchProductoDialogComponent } from "../../../../productos/producto/pdv-search-producto-dialog/pdv-search-producto-dialog.component";
import { Producto } from "../../../../productos/producto/producto.model";
import { SearchMaletinGQL } from "../../../maletin/graphql/searchMaletin";
import { Maletin } from "../../../maletin/maletin.model";
import { AdicionarCajaDialogComponent, AdicionarCajaResponse } from "../adicionar-caja-dialog/adicionar-caja-dialog.component";
import { ROLES } from "../../../../personas/roles/roles.enum";
import { PdvCaja } from "../caja.model";
import { CajaService } from "../caja.service";

import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { MainService } from "../../../../../main.service";
import { SucursalesByNombreGQL } from "../../../../empresarial/sucursal/graphql/sucursalesByNombre";
import { Sucursal } from "../../../../empresarial/sucursal/sucursal.model";
import { MostrarBalanceDialogComponent } from "../mostrar-balance-dialog/mostrar-balance-dialog.component";
import { UsuarioSearchGQL } from "../../../../personas/usuarios/graphql/usuarioSearch";
import { Usuario } from "../../../../personas/usuarios/usuario.model";
import { CajaObservacionDashboardComponent } from "../../caja-observacion/caja-observacion-dashboard/caja-observacion-dashboard.component";
import { CajaObservacionService } from "../../caja-observacion/caja-observacion.service";
import { MainCajaObservacionComponent } from "../../caja-observacion/main-caja-observacion/main-caja-observacion.component";
import { CajaObservacion } from "../../caja-observacion/caja-observacion.model";
import {
  NotificacionColor,
  NotificacionSnackbarService,
} from "../../../../../notificacion-snackbar.service";
import { GenericCrudService } from "../../../../../generics/generic-crud.service";
import { SucursalesSearchGQL } from "../../../../empresarial/sucursal/graphql/sucursalesSearch";
import { terminarSiFalla } from '../../../../../commons/core/utils/rxjsUtils';

@UntilDestroy({ checkProperties: true })
@Component({
  selector: "app-list-caja",
  templateUrl: "./list-caja.component.html",
  styleUrls: ["./list-caja.component.scss"],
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
export class ListCajaComponent implements OnInit {
  private usuariosResumenGQL = inject(UsuariosResumenGQL);

  dataSource = new MatTableDataSource<PdvCaja>([]);
  cajaObservacionList: CajaObservacion[];
  selectedPdvCaja: PdvCaja;
  expandedCaja: PdvCaja;
  selectedProducto: Producto;
  selectedMaletin: Maletin;
  selectedCajero: Usuario;
  selectedSucursal: Sucursal;
  lastValue = null;
  estadoList = [
    "En proceso",
    "Concluido",
    "Necesita verificacion",
    "En verificacion",
    "Verificado y concluido sin problema",
    "Verificado y concluido con problema",
  ];

  displayedColumns = [
    "id",
    "sucursal",
    "verificado",
    "maletin",
    "activo",
    "fechaApertura",
    "fechaCierre",
    // 'observacion',
    "usuario",
    "acciones",
  ];

  fechaFormGroup: FormGroup;
  codigoControl = new FormControl(null, [Validators.required]);
  fechaInicioControl = new FormControl();
  fechaFinalControl = new FormControl();
  estadoControl = new FormControl();
  maletinControl = new FormControl();
  responsableControl = new FormControl();
  codigoProductoControl = new FormControl();
  productoControl = new FormControl();
  activoControl = new FormControl();
  verificadoControl = new FormControl();
  codigoMaletinControl = new FormControl();
  sucursalControl = new FormControl();
  sucursalCodigoControl = new FormControl();
  /** null = todas, true = solo con observaciones, false = solo sin observaciones. */
  conObsControl = new FormControl(null);
  turnoControl = new FormControl(null);
  /** Por hora de apertura, igual en bodega y farmacia (cortes en el central: CajaTurnos). */
  turnoList = [
    { turno: 'DIA', nombre: 'Día' },
    { turno: 'NOCHE', nombre: 'Noche' },
    { turno: 'MADRUGADA', nombre: 'Madrugada' },
  ];

  codigoCajeroControl = new FormControl();
  cajeroControl = new FormControl();
  today = new Date();

  //pagtination
  /** Cajas paginadas en el central (#772): cada página con los filtros a la vista. */
  pag: PaginacionLista<PdvCaja> = new PaginacionLista<PdvCaja>({
    cargar: (page, size) => this.consultar(page, size),
    pageSize: 15,
    // Marca las cajas que tienen observación
    alCargar: (res) => this.dataSource.data = this.onObservado(res.getContent ?? []),
    alFallar: (filtroNuevo) => {
      if (filtroNuevo) this.dataSource.data = [];
    },
  });

  constructor(
    private cajaService: CajaService,
    private matDialog: MatDialog,
    private cargandoDialog: CargandoDialogService,
    private tabService: TabService,
    private ventaService: VentaService,
    private searchMaletin: SearchMaletinGQL,
    private mainService: MainService,
    private searchSucursal: SucursalesSearchGQL,
    private searchUsuario: UsuarioSearchGQL, 
    private cajaObservacionService: CajaObservacionService,
    private notificacionService: NotificacionSnackbarService,
    private genericCrudService: GenericCrudService
  ) {}

  /** «Reabrir caja» en el menú de cada fila (#662): solo ADMIN. */
  esAdmin = false;

  ngOnInit(): void {
    this.esAdmin = this.mainService.tieneAlgunRol([ROLES.ADMIN]);
    // La verificación se hace en «Ventas de la caja»: se pinta acá sin volver a buscar. Number(): Apollo da los ID como string.
    this.cajaService.cajaVerificada$.pipe(untilDestroyed(this)).subscribe((e) => {
      const fila = this.dataSource.data.find(
        (c) => Number(c.id) === Number(e.cajaId) && Number(c.sucursalId) === Number(e.sucursalId));
      if (fila) fila.verificado = e.verificado;
    });
    let hoy = new Date();
    let aux = new Date();
    aux.setDate(hoy.getDate() - 5);

    this.fechaInicioControl.setValue(aux);
    this.fechaFinalControl.setValue(hoy);

    this.fechaFormGroup = new FormGroup({
      inicio: this.fechaInicioControl,
      fin: this.fechaFinalControl,
    });

    if (this.mainService.isServidor) {
      setTimeout(() => {
        this.onSucursalSearch();
      }, 500);
    } else {
      this.onSelectSucursal(this.mainService.sucursalActual);
    }
  }

  onAdd(caja?: PdvCaja, index?) {
    const ref = this.matDialog.open(AdicionarCajaDialogComponent, {
      data: {
        caja,
      },
      width: "90%",
      // 90%: el conteo + las acciones + la barra de transferir entran sin scroll.
      height: "90%",
      disableClose: true,
      autoFocus: true,
      restoreFocus: true,
    });
    ref.afterClosed().pipe(untilDestroyed(this)).subscribe((res: AdicionarCajaResponse) => {
      if (res?.reabierta) this.buscar();
    });
  }

  /** Reabre una caja cerrada por equivocación (#662); las reglas las valida el backend. */
  onReabrir(caja: PdvCaja) {
    this.cajaService
      .reabrirConMotivo(caja)
      .pipe(untilDestroyed(this))
      .subscribe((ok) => {
        if (ok) this.buscar();
      });
  }

  // Un filtro nuevo arranca en la página 1: la página actual puede no existir en el resultado filtrado.
  onFilter() {
    this.pag.filtrar();
  }

  /** Repite la página a la vista (después de reabrir o cerrar una caja). */
  buscar() {
    this.pag.recargar();
  }

  private consultar(page: number, size: number) {

    // Asegurar que sucursalId sea un número
    let sucursalId: number = null;
    if (this.selectedSucursal?.id != null) {
      sucursalId = typeof this.selectedSucursal.id === 'string' 
        ? parseInt(this.selectedSucursal.id, 10) 
        : this.selectedSucursal.id;
    }
    
    // Asegurar que otros IDs sean números o null/undefined
    const maletinId = this.selectedMaletin?.id != null 
      ? (typeof this.selectedMaletin.id === 'string' ? parseInt(this.selectedMaletin.id, 10) : this.selectedMaletin.id)
      : null;
    const cajeroId = this.selectedCajero?.id != null
      ? (typeof this.selectedCajero.id === 'string' ? parseInt(this.selectedCajero.id, 10) : this.selectedCajero.id)
      : null;

    return this.cajaService
      .onGetCajasWithFilters(
        this.codigoControl.value,
        this.estadoControl.value,
        maletinId,
        cajeroId,
        this.fechaInicioControl.value,
        this.fechaFinalControl.value,
        sucursalId,
        this.verificadoControl.value,
        this.activoControl.value,
        this.turnoControl.value,
        page,
        size
      );
  }

  onResetFilter() {
    // Todo el estado primero y una sola consulta: antes cajero y maletín consultaban cada uno,
    // la primera con el maletín y las fechas viejas, y las dos respuestas competían.
    this.codigoControl.setValue(null);
    this.estadoControl.setValue(null);
    this.codigoCajeroControl.setValue(null);
    this.cajeroControl.setValue(null);
    this.selectedCajero = null;
    this.codigoMaletinControl.setValue(null);
    this.maletinControl.setValue(null);
    this.selectedMaletin = null;
    let hoy = new Date();
    let aux = new Date();
    aux.setDate(hoy.getDate() - 5);
    this.fechaInicioControl.setValue(aux);
    this.fechaFinalControl.setValue(hoy);
    this.conObsControl.setValue(null);
    this.verificadoControl.setValue(null);
    this.activoControl.setValue(null);
    this.turnoControl.setValue(null);
    this.lastValue = null;
    this.onFilter();
  }

  irVentas(caja: PdvCaja) {
    let data = new TabData();
    data.data = caja;
    this.tabService.addTab(
      new Tab(
        ListVentaComponent,
        "Ventas de la caja " + caja.id,
        data,
        ListCajaComponent
      )
    );
  }

  onObservado(cajas: PdvCaja[]): PdvCaja[] {
    cajas.forEach((caja) => {
      caja['hasObservation'] = !!(caja.cajaObservacionList && caja.cajaObservacionList.length > 0);
    });
  
    if (this.conObsControl.value != null) {
      cajas = cajas.filter((box) => box['hasObservation'] === this.conObsControl.value);
    }
    return cajas;
  }
  

  irObservacion(caja: PdvCaja) {
    const dialogRef = this.matDialog
      .open(CajaObservacionDashboardComponent, {
        width: "1950px",
        height: "550px",
        data: { caja: caja }
      })
      dialogRef.afterClosed()
        .subscribe(() => {
          this.buscar();
        })
  }

  onCondigoEnter() {}

  onCajeroSearch() {
    let data: SearchListtDialogData = {
      titulo: "Buscar cajero",
      tableData: [
        { id: "id", nombre: "Id", width: "5%" },
        {
          id: "persona.nombre",
          nombre: "Nombre",
          width: "50%",
        },
        {
          id: "persona.documento",
          nombre: "Documento",
          width: "40%",
        },
      ],
      query: this.usuariosResumenGQL,
      queryAnterior: this.searchUsuario,
    };
    this.matDialog
      .open(SearchListDialogComponent, {
        data: data,
        height: "80vh",
        width: "70vw",
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          this.onSelectCajero(res);
        }
      });
  }

  onSelectProducto(producto: Producto) {
    this.selectedProducto = producto;
    this.productoControl.setValue(producto.descripcion);
    this.codigoProductoControl.setValue(producto.id);
  }

  onChange() {
    if (this.activoControl.value == true && this.lastValue == false) {
      this.activoControl.setValue(null);
    }
    this.lastValue = this.activoControl.value;
  }

  onProductoEnter() {}

  onCajeroEnter() {
    this.onCajeroSearch();
  }

  onBuscar() {
    this.ventaService
      .onGetVentasPorPeriodo(
        "2022-03-01T00:00:00",
        "2022-03-03T00:00:00",
        this.selectedSucursal.id
      )
      .pipe(untilDestroyed(this))
      .subscribe((res) => {});
  }

  onMaletinSearch() {
    // Verificar que hay una sucursal seleccionada
    if (!this.selectedSucursal || !this.selectedSucursal.id) {
      this.notificacionService.notification$.next({
        texto: 'Debe seleccionar una sucursal antes de buscar maletines.',
        color: NotificacionColor.warn,
        duracion: 4
      });
      return;
    }

    // Convertir ID a número si es string
    let sucursalId: number;
    if (typeof this.selectedSucursal.id === 'string') {
      sucursalId = parseInt(this.selectedSucursal.id, 10);
    } else {
      sucursalId = this.selectedSucursal.id;
    }

    // Validar que el ID convertido sea válido
    if (isNaN(sucursalId) || sucursalId <= 0) {
      this.notificacionService.notification$.next({
        texto: 'Error: ID de sucursal inválido. Por favor, seleccione nuevamente la sucursal.',
        color: NotificacionColor.danger,
        duracion: 4
      });
      return;
    }

    let data: SearchListtDialogData = {
      titulo: "Buscar maletin",
      tableData: [
        { id: "id", nombre: "Id", width: "5%" },
        { id: "descripcion", nombre: "Descripción", width: "50%" },
        { id: "abierto", nombre: "Abierto", width: "22%" },
      ],
      query: this.searchMaletin,
      queryData: {
        sucId: sucursalId,
        texto: null
      },
      inicialSearch: true,
    };

    this.matDialog
      .open(SearchListDialogComponent, {
        data: data,
        height: "80vh",
        width: "70vw",
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          this.onSelectMaletin(res);
        }
      });
  }

  onClearCajero() {
    this.codigoCajeroControl.setValue(null);
    this.cajeroControl.setValue(null);
    this.selectedCajero = null;
    this.onFilter();
  }

  onSelectMaletin(maletin: Maletin) {
    if (maletin == null) {
      this.codigoMaletinControl.setValue(null);
      this.maletinControl.setValue(null);
      this.selectedMaletin = null;
    } else {
      this.codigoMaletinControl.setValue(maletin.id);
      this.maletinControl.setValue(maletin.descripcion);
      this.selectedMaletin = maletin;
    }
    
    // Llamar automáticamente el filtro cuando se selecciona maletin
    this.onFilter();
  }

  onSelectCajero(cajero: Usuario) {
    if (cajero == null) {
      this.codigoCajeroControl.setValue(null);
      this.cajeroControl.setValue(null);
      this.selectedCajero = null;
    } else {
      this.codigoCajeroControl.setValue(cajero.id);
      this.cajeroControl.setValue(cajero.persona.nombre);
      this.selectedCajero = cajero;
    }
    
    // Llamar automáticamente el filtro cuando se selecciona cajero
    this.onFilter();
  }

  onSucursalSearchById(id) {
    // this.mainService.sucursalService.onGetSucursal(id).subscribe(res => {
    //   if (res != null) {
    //     this.onSelectSucursal(res);
    //   }
    // })
  }

  onSucursalSearch(texto?: string) {
    let data: SearchListtDialogData = {
      titulo: "Seleccionar sucursal",
      tableData: [
        { id: "id", nombre: "Id", width: "5%" },
        { id: "nombre", nombre: "Nombre", width: "50%" },
        {
          id: "ciudad.descripcion",
          nombre: "Ciudad",
          width: "22%",
        },
      ],
      query: this.searchSucursal,
      inicialSearch: true,
      texto: texto || '',
      isAdicionar: false,
      paginator: true,
      searchFieldName: 'texto',
    };
    this.matDialog
      .open(SearchListDialogComponent, {
        data: data,
        height: "80vh",
        width: "70vw",
        restoreFocus: true,
        panelClass: 'search-dialog-dark'
      })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          this.onSelectSucursal(res);
          // No llamar onFilter() aquí porque ya se llama en onSelectSucursal()
        }
      });
  }

  onSelectSucursal(sucursal: Sucursal) {
    // Asegurar que el ID sea un número
    const sucursalId = typeof sucursal.id === 'string' ? parseInt(sucursal.id, 10) : sucursal.id;
    this.sucursalCodigoControl.setValue(sucursalId);
    this.sucursalControl.setValue(sucursal.nombre);
    this.selectedSucursal = sucursal;
    // Asegurar que el ID en el objeto sea número
    this.selectedSucursal.id = sucursalId;
    
    // Llamar automáticamente el filtro cuando se selecciona sucursal
    this.onFilter();
  }

  cargarMasDatos() {}

  getBalance() {
    this.cajaService
      .onGetBalanceByDate(
        this.fechaInicioControl.value,
        this.fechaFinalControl.value,
        this.selectedSucursal?.id
      )
      .pipe(terminarSiFalla(), untilDestroyed(this))
      .subscribe((res) => {
        if (res != null) {
          this.matDialog.open(MostrarBalanceDialogComponent, {
            data: {
              balance: res,
            },
            width: "50%",
          });
        }
      });
  }

}

// true => false => null
// null => true => false
