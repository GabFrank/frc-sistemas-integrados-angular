import { Component, OnInit, ViewChild } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatTable, MatTableDataSource } from '@angular/material/table';
import { Cliente, TipoCliente } from '../cliente.model';
import { ClienteService } from '../cliente.service';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { animate, state, style, transition, trigger } from '@angular/animations';
import { MainService } from '../../../../main.service';
import { TabData, TabService } from '../../../../layouts/tab/tab.service';
import { Tab } from '../../../../layouts/tab/tab.model';
import { AddClienteDialogComponent } from '../add-cliente-dialog/add-cliente-dialog.component';
import { ROLES } from '../../roles/roles.enum';
import { MatDialog } from '@angular/material/dialog';
import { updateDataSourceWithId } from '../../../../commons/core/utils/numbersUtils';
import { ListVentaCreditoComponent } from '../../../financiero/venta-credito/list-venta-credito/list-venta-credito.component';
import { MatSort } from '@angular/material/sort';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { SelectionModel } from '@angular/cdk/collections';
import { VentaCreditoService } from '../../../financiero/venta-credito/venta-credito.service';
import { EstadoVentaCredito, VentaCredito, VentaCreditoInput } from '../../../financiero/venta-credito/venta-credito.model';
import { forkJoin, timer } from 'rxjs';
import { avisoTrasMutacion, erroresDeRechazo, RECARGA_TRAS_CORTE_MS } from '../../../../commons/core/utils/graphqlErrorUtils';
import { PROPAGAR_ERROR_DE_RED } from '../../../../generics/generic-crud.service';
import { TIMEOUT_POR_DEFECTO_MS } from '../../../../shared/services/timeout-link';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { GrupoConvenio } from '../../grupo-convenio/grupo-convenio.model';
import { GrupoConvenioService } from '../../grupo-convenio/grupo-convenio.service';
import { CobrarGrupoDialogComponent, CobrarGrupoDialogResult } from '../cobrar-grupo-dialog/cobrar-grupo-dialog.component';

@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-list-clientes',
  templateUrl: './list-clientes.component.html',
  styleUrls: ['./list-clientes.component.scss'],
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
export class ListClientesComponent implements OnInit {

  @ViewChild(MatSort) sort: MatSort;
  @ViewChild(MatTable) table: MatTable<any>;

  readonly ROLES = ROLES;

  displayedColumns = [
    "select",
    "id",
    "tipo",
    "nroConvenio",
    "nombre",
    "grupo",
    "credito",
    "saldo",
    "deuda",
    "telefono",
    "usuario",
    "acciones"
  ]

  buscarControl = new FormControl(null);
  tipoClienteControl = new FormControl(null)
  /** #735: id del grupo de convenio; null = todos. */
  grupoControl = new FormControl<number | null>(null)
  gruposConvenio: GrupoConvenio[] = [];
  creditoControl = new FormControl(null);
  saldoControl = new FormControl(null);
  deudaControl = new FormControl(null);
  dataSource = new MatTableDataSource<Cliente>([]);
  isLastPage = false;
  isSearching = false;
  expandedCliente: Cliente;
  timer;
  tipoClienteList = Object.keys(TipoCliente)

  /** Clientes paginados en el central (#772): descarta respuestas viejas; si falla, vuelve a la página anterior. */
  pag = new PaginacionLista<Cliente>({
    cargar: (page, size) => this.clienteService.onSearchConFiltros(this.buscarControl.value, this.tipoClienteControl.value, page, size, true, this.grupoControl.value),
    pageSize: 25,
    alCargar: (res) => this.mostrarClientes(res.getContent ?? []),
    // Falló un filtro nuevo: las filas a la vista son de otro filtro.
    alFallar: (filtroNuevo) => {
      if (!filtroNuevo) return;
      this.dataSource.data = [];
      this.selection.clear();
    },
  });
  /** Ids a volver a tildar cuando llegue la página (recarga tras cobrar); null = la selección se limpia. */
  private idsAMantener: number[] | null = null;
  orderById = null;
  orderByNombre = null;
  selection = new SelectionModel<Cliente>(true, []);
  sinFiltro = true;


  constructor(
    private clienteService: ClienteService,
    public mainService: MainService,
    private tabService: TabService,
    private dialog: MatDialog,
    private ventaCreditoService: VentaCreditoService,
    private dialogoService: DialogosService,
    private notificacionService: NotificacionSnackbarService,
    private grupoConvenioService: GrupoConvenioService
  ) {

  }

  ngOnInit(): void {
    this.onFiltrar();

    this.buscarControl.valueChanges.pipe(untilDestroyed(this)).subscribe(res => {
      if (this.timer != null) {
        clearTimeout(this.timer);
      }
      if (res != null && res?.length > 0) {
        this.timer = setTimeout(() => {
          this.onFiltrar()
        }, 800);
      } else {
        this.onFiltrar()
      }
    });

    this.tipoClienteControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.onFiltrar());
    this.grupoControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.onFiltrar());
    this.grupoConvenioService.onGetActivos().pipe(untilDestroyed(this)).subscribe((res) => (this.gruposConvenio = res ?? []));
  }

  // Un filtro nuevo arranca en la página 1: la página actual puede no existir en el resultado filtrado.
  onFiltrar() {
    // El debounce del texto pendiente repetiría la misma consulta.
    clearTimeout(this.timer);
    if (this.prepararBusqueda(false)) this.pag.filtrar();
  }

  /** Repite la página a la vista; `keepSelection`: vuelve a tildar los clientes que siguen en ella. */
  buscar(keepSelection = false) {
    if (this.prepararBusqueda(keepSelection)) this.pag.recargar();
  }

  /**
   * El central no lista todos los clientes a propósito (#587): sin texto ni tipo no se consulta. Un texto de solo
   * espacios, % o _ también listaría todos: el central los toma como comodines.
   */
  private prepararBusqueda(keepSelection: boolean): boolean {
    if (!/[^%_\s]/.test(this.buscarControl.value ?? '') && this.tipoClienteControl.value == null && this.grupoControl.value == null) {
      this.pag.limpiar();
      this.dataSource.data = [];
      this.selection.clear();
      this.sinFiltro = true;
      return false;
    }
    this.sinFiltro = false;
    this.idsAMantener = keepSelection ? this.selection.selected.map(s => s.id) : null;
    return true;
  }

  private mostrarClientes(clientes: Cliente[]): void {
    const ids = this.idsAMantener;
    this.idsAMantener = null;
    this.dataSource.data = clientes;
    this.selection.clear();
    if (ids) {
      clientes.filter(item => ids.includes(item.id)).forEach(item => this.selection.select(item));
    }
    if (clientes.length === 0) {
      this.notificacionService.openWarn('Cliente no encontrado');
    }
  }

  // El tipo se limpia sin evento: limpiar el texto ya dispara onFiltrar, una vez y sin filtro.
  resetFiltro() {
    this.tipoClienteControl.setValue(null, { emitEvent: false });
    this.grupoControl.setValue(null, { emitEvent: false });
    this.buscarControl.setValue(null);
  }

  onEditCliente(cliente: Cliente, i) {
    this.dialog.open(AddClienteDialogComponent, {
      data: {
        cliente: cliente
      },
      width: '60%',
      disableClose: true
    }).afterClosed().subscribe(res => {
      if (res != null) {
        this.dataSource.data = updateDataSourceWithId(this.dataSource.data, res, cliente.id);
        this.table.renderRows();
      }
    });
  }

  onNewCliente() {
    this.dialog.open(AddClienteDialogComponent, {
      width: '60%',
      disableClose: true
    }).afterClosed().subscribe((res: Cliente) => {
      if (res != null) {
        this.buscarControl.setValue(res.persona.nombre)
        this.dataSource.data = [res]
        this.selection.clear()
        this.sinFiltro = false
      }
    });
  }

  onVerMovimiento(cliente, i) {
    console.log(cliente);

    this.tabService.addTab(new Tab(ListVentaCreditoComponent, "V. credito de " + cliente.persona.nombre, new TabData(cliente.id, cliente), ListClientesComponent))
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataSource.data.length;
    return numSelected == numRows;
  }

  masterToggle(ref) {
    if (this.isSomeSelected()) {
      this.selection.clear();
      ref.checked = false;
    } else {
      this.isAllSelected()
        ? this.selection.clear()
        : this.dataSource.data.forEach((row) => this.selection.select(row));
    }
  }

  /** Cobrar (finalizar) ventas a crédito: COBRAR CONVENIO o ADMIN, la misma regla que el central (#717). */
  get puedeCobrarCredito(): boolean {
    return this.mainService.tieneAlgunRol([ROLES.COBRAR_CONVENIO]);
  }

  /** "Cobrar grupo" (#735): con un grupo elegido en el filtro y COBRAR CONVENIO (o ADMIN). */
  get puedeCobrarGrupo(): boolean {
    return this.grupoControl.value != null && this.puedeCobrarCredito;
  }

  onCobrarGrupo() {
    const grupo = this.gruposConvenio.find((g) => +g.id === this.grupoControl.value);
    if (grupo == null) return;
    this.dialog.open(CobrarGrupoDialogComponent, { data: { grupo }, width: '760px' })
      .afterClosed().pipe(untilDestroyed(this)).subscribe((res: CobrarGrupoDialogResult) => {
        if (res?.cobrado) this.buscar(true);
        // sin respuesta pudo cobrarse: se relee después, como en "Cobrar todo"
        else if (res?.sinConfirmar) timer(RECARGA_TRAS_CORTE_MS).pipe(untilDestroyed(this)).subscribe(() => this.buscar(true));
      });
  }

  isSomeSelected() {
    return this.selection.selected.length > 0;
  }

  async onCobrarTodo() {
    if (this.selection.selected.length === 0) {
      this.notificacionService.openAlgoSalioMal('Por favor seleccione al menos un cliente');
      return;
    }

    this.dialogoService
      .confirm(
        'Atención!!',
        `¿Realmente desea cobrar todas las ventas de ${this.selection.selected.length} cliente(s) seleccionado(s)?`,
        'Este proceso marcará las ventas como finalizadas'
      )
      .subscribe((res) => {
        if (res == true) {
          this.procesarAccionMasiva(true);
        }
      });
  }

  async onImprimirRecibo() {
    if (this.selection.selected.length === 0) {
      this.notificacionService.openAlgoSalioMal('Por favor seleccione al menos un cliente');
      return;
    }

    this.dialogoService
      .confirm(
        'Atención!!',
        `¿Desea imprimir el recibo de ${this.selection.selected.length} cliente(s) seleccionado(s)?`,
        ''
      )
      .subscribe((res) => {
        if (res == true) {
          this.procesarAccionMasiva(false);
        }
      });
  }

  private async procesarAccionMasiva(esCobro: boolean) {
    const clientesSeleccionados = this.selection.selected;

    if (clientesSeleccionados.length === 0) {
      return;
    }

    const observables = [];

    for (const cliente of clientesSeleccionados) {
      const ventaCreditoObservable = this.ventaCreditoService.onGetPorCliente(
        cliente.id,
        null,
        null,
        esCobro ? EstadoVentaCredito.ABIERTO : null,
        false,
        PROPAGAR_ERROR_DE_RED,
        { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true }
      );

      observables.push(
        ventaCreditoObservable.pipe(
          untilDestroyed(this)
        )
      );
    }

    if (observables.length === 0) {
      this.notificacionService.openAlgoSalioMal('No hay clientes para procesar');
      return;
    }

    forkJoin(observables).pipe(untilDestroyed(this)).subscribe({
      next: (results: VentaCredito[][]) => {
        // Un cliente sin ventas responde [], nunca null: null es un error. Antes se omitía en silencio y se
        // cobraba al resto con mensaje de éxito; ahora no se procesa ninguno (#390).
        const fallidos = results.filter(r => r == null).length;
        if (fallidos > 0) {
          this.notificacionService.openAlgoSalioMal(
            `No se pudieron consultar las ventas de ${fallidos} cliente(s): no se procesó ninguno. Intentá de nuevo.`, 6
          );
          return;
        }
        const clienteVentaCreditoList: any[] = [];
        const todasLasVentas: VentaCreditoInput[] = [];
        let totalClientesConVentas = 0;

        results.forEach((ventaCreditos, index) => {
          const cliente = clientesSeleccionados[index];

          if (ventaCreditos && ventaCreditos.length > 0) {
            const ventaCreditoInputList: VentaCreditoInput[] = [];
            const ventasFiltradas = esCobro ? ventaCreditos : ventaCreditos.filter(v =>
              v.estado === EstadoVentaCredito.ABIERTO ||
              (v.fechaCobro && new Date(v.fechaCobro).toDateString() === new Date().toDateString())
            );

            if (ventasFiltradas.length > 0) {
              ventasFiltradas.forEach((vc) => {
                let aux: VentaCredito = new VentaCredito();
                Object.assign(aux, vc);
                const input = aux.toInput();
                ventaCreditoInputList.push(input);
                todasLasVentas.push(input);
              });

              clienteVentaCreditoList.push({
                clienteId: cliente.id,
                ventaCreditoInputList: ventaCreditoInputList
              });
              totalClientesConVentas++;
            }
          }
        });

        if (totalClientesConVentas > 0) {
          if (esCobro) {
            this.ventaCreditoService.onFinalizarVentaCreditos(todasLasVentas).pipe(untilDestroyed(this)).subscribe({
              next: res => {
                if (res) {
                  this.notificacionService.openSucess(
                    `Se cobraron las ventas de ${totalClientesConVentas} cliente(s) correctamente`
                  );
                  this.buscar(true);
                }
              },
              // En un rechazo el genérico ya mostró el motivo. Sin respuesta pudo cobrarse: se relee después (#501)
              error: err => {
                if (erroresDeRechazo(err) != null) return;
                const aviso = avisoTrasMutacion(err, 'se cobraron las ventas');
                if (aviso != null) this.notificacionService.openWarn(aviso, 8);
                timer(RECARGA_TRAS_CORTE_MS).pipe(untilDestroyed(this)).subscribe(() => this.buscar(true));
              }
            });
          } else {
            this.ventaCreditoService.onImprimirReporteCobroMultiplesClientes(
              clienteVentaCreditoList,
              this.mainService.usuarioActual.id
            );

            this.notificacionService.openSucess(
              `Se generó el reporte combinado con ${totalClientesConVentas} cliente(s) correctamente`
            );
          }
        } else {
          this.notificacionService.openAlgoSalioMal(
            'No se encontraron ventas a crédito para procesar'
          );
        }
      },
      error: (error) => {
        console.error('Error al procesar acción masiva:', error);
        this.notificacionService.openAlgoSalioMal(
          'Ocurrió un error al procesar la solicitud. Por favor intente nuevamente.'
        );
      }
    });
  }

}
