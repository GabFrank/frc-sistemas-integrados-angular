import { Component, Input, OnInit } from '@angular/core';
import { catchError, map, switchMap, take, tap } from 'rxjs/operators';
import { Observable, of, timer } from 'rxjs';
import { MotivoDialogComponent, MotivoDialogData } from '../../../../shared/components/motivo-dialog/motivo-dialog.component';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { Sort } from '@angular/material/sort';
import { Tab } from '../../../../layouts/tab/tab.model';
import { MainService } from '../../../../main.service';
import { ROLES } from '../../../personas/roles/roles.enum';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { NotificacionSnackbarService, NotificacionColor } from '../../../../notificacion-snackbar.service';
import { EmitirChequeDialogComponent } from '../emitir-cheque-dialog/emitir-cheque-dialog.component';
import { GestionarChequerasDialogComponent } from '../../chequera/gestionar-chequeras-dialog/gestionar-chequeras-dialog.component';
import { dateToString, stringToLocalDate } from '../../../../commons/core/utils/dateUtils';
import { ChequeAnulacionService } from '../cheque-anulacion.service';
import { CrearExcelService } from '../../../../shared/crear-excel/crear-excel.service';
import { NumeracionChequeraService } from '../../chequera/numeracion-chequera.service';
import { DetalleMovimientoDialogComponent, DetalleMovimientoDialogData } from '../../caja-virtual/detalle-movimiento-dialog/detalle-movimiento-dialog.component';
import { DetallePagoDialogComponent, DetallePagoDialogData } from '../../caja-virtual/detalle-pago-dialog/detalle-pago-dialog.component';
import { ChequeService } from '../cheque.service';
import { CAMPOS_EDICION_CHEQUE, Cheque, ChequeEdicion, ChequeResumenDia, ChequeSaldoChequera, EstadoCheque, MOTIVOS_ANULACION_CHEQUE } from '../cheque.model';
import { EditarChequeDialogComponent, EditarChequeDialogData } from '../editar-cheque-dialog/editar-cheque-dialog.component';
import { erroresDeRechazo, RECARGA_TRAS_CORTE_MS } from '../../../../commons/core/utils/graphqlErrorUtils';
import { esTimeoutDeLink } from '../../../../shared/services/timeout-link';
import { PaginacionLista, PaginaCentral } from '../../../../shared/components/paginacion/paginacion-lista';

// Fila de la tabla con campos de display precalculados (sin funciones en el template).
interface ChequeRow extends Cheque {
  _cobrable?: boolean;
  _anulable?: boolean;
  /** Se puede corregir sin anularlo (central #786): todo cheque no anulado. */
  _editable?: boolean;
  /** Cheque de un pago: se puede anular el pago completo desde acá (#809). */
  _anularPago?: boolean;
  /** Anulado: se puede reimprimir su comprobante (#807). */
  _comprobanteAnulacion?: boolean;
  _monedaSimbolo?: string;
  _cuentaLabel?: string;
  _chequeraNombre?: string;
  _esFoco?: boolean;           // pertenece al día enfocado por el KPI
  _beneficiario?: string;      // el beneficiario, o el proveedor si no hay
  _origenLabel?: string;       // «Manual» o «Pago #N»
  _usuario?: string;
  _fechaEmision?: Date;        // fecha de emisión, o creación si no la tiene
  _motivoNoAnulable?: string | null;
  /** Fila de un número inutilizado, no de un cheque: sin acciones. */
  _inutilizado?: boolean;
  /** Chip del estado: borde y texto, y fondo tenue. */
  _chipColor?: string;
  _chipBg?: string;
}

/** Color del chip por estado: los cobrados (pagados) en verde, para verlos de un vistazo. */
const CHIP_ESTADO: Record<string, { color: string; bg: string }> = {
  COBRADO: { color: '#81c784', bg: 'rgba(102, 187, 106, 0.16)' },
  DIFERIDO: { color: '#64b5f6', bg: 'rgba(66, 165, 245, 0.16)' },
  EMITIDO: { color: '#ffb74d', bg: 'rgba(255, 167, 38, 0.18)' },
  ANULADO: { color: '#e57373', bg: 'rgba(239, 83, 80, 0.14)' },
  INUTILIZADO: { color: '#9e9e9e', bg: 'rgba(158, 158, 158, 0.16)' },
};

/** Lo más que pide «Exportar» (el tope del central). */
const TOPE_EXPORTAR = 5000;

/** Estados del filtro (desk #708): «Pendientes» son los que todavía no se debitaron. */
type FiltroEstado = 'TODOS' | 'PENDIENTES' | 'COBRADOS' | 'ANULADOS' | 'INUTILIZADOS';
const ESTADOS_DE_FILTRO: Record<FiltroEstado, EstadoCheque[]> = {
  TODOS: [],
  PENDIENTES: [EstadoCheque.DIFERIDO, EstadoCheque.EMITIDO],
  COBRADOS: [EstadoCheque.COBRADO],
  ANULADOS: [EstadoCheque.ANULADO],
  INUTILIZADOS: [],
};

interface ChequeraOpcion { id: number; label: string; }

@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-cheques-dashboard',
  templateUrl: './cheques-dashboard.component.html',
  styleUrls: ['./cheques-dashboard.component.scss'],
})
export class ChequesDashboardComponent implements OnInit {

  @Input() data: Tab;

  // ── Filtro (header) ──
  desdeControl = new FormControl();
  hastaControl = new FormControl();
  // Foco del KPI: un rango (desde/hasta). Si es un solo día, desde == hasta.
  focoDesdeControl = new FormControl();
  focoHastaControl = new FormControl();
  chequeraSel: number | null = null;
  /** Por defecto, todos los cheques (sin rango) y todos los estados, del más nuevo al más viejo. */
  estadoSel: FiltroEstado = 'TODOS';
  tipoFechaSel: 'EMISION' | 'PAGO' | 'COBRO' = 'EMISION';
  textoControl = new FormControl('');
  /** El texto aplicado es un Nº: se consulta sin rango, sin estado y por emisión (desk #767). */
  buscandoNumero = false;
  /** El tipo de fecha de la última consulta (con un Nº, emisión): el foco y el KPI agrupan por esa. */
  private tipoFechaConsulta: 'EMISION' | 'PAGO' | 'COBRO' = 'EMISION';

  estados: { label: string; value: FiltroEstado }[] = [
    { label: 'Todos', value: 'TODOS' },
    { label: 'Pendientes (diferidos y al día sin cobrar)', value: 'PENDIENTES' },
    { label: 'Cobrados', value: 'COBRADOS' },
    { label: 'Anulados', value: 'ANULADOS' },
    // Los números inutilizados vigentes de todas las chequeras (central #603): para que el control de la chequera
    // no tenga huecos sin explicar.
    { label: 'Números inutilizados', value: 'INUTILIZADOS' },
  ];
  tiposFecha = [
    { label: 'Emisión', value: 'EMISION' },
    { label: 'Pago (vencimiento)', value: 'PAGO' },
    { label: 'Cobro', value: 'COBRO' },
  ];

  chequeraOpciones: ChequeraOpcion[] = [];

  // ── Datos ──
  saldos: ChequeSaldoChequera[] = [];
  resumen: ChequeResumenDia[] = [];
  chequesFull: ChequeRow[] = [];   // la página a la vista (la tabla puede filtrarse por día enfocado)
  dataSource = new MatTableDataSource<ChequeRow>([]);
  /** El filtro de la lista a la vista: lo repiten el cambio de página, el orden y «Exportar». */
  private filtroLista: ReturnType<ChequesDashboardComponent['filtroActual']>;
  /** Columna y dirección del orden; sin columna, del más nuevo al más viejo (lo ordena el central). */
  private orden: { columna: string | null; direccion: string | null } = { columna: null, direccion: null };
  /** Los números inutilizados de la vista (no vienen paginados del central): para cortar páginas y exportar. */
  private inutilizadosFull: ChequeRow[] = [];
  /** La lista a la vista es la de números inutilizados (se fija al filtrar, como `filtroLista`). */
  private vistaInutilizados = false;
  /** La lista se pagina en el central: página, total y respuestas viejas los maneja PaginacionLista. */
  pag = new PaginacionLista<ChequeRow>({
    cargar: (page, size) => this.consultarPagina(page, size),
    pageSize: 25,
    pageSizeOptions: [25, 50, 100],
    alCargar: pagina => {
      this.isLoading = false;
      this.marcarLectura('lista', false);
      this.chequesFull = (pagina.getContent || []) as ChequeRow[];
      this.aplicarFocoALista();
    },
    // Un cambio de página que falla deja lo que se veía, con el aviso (#390); un filtro nuevo, la tabla vacía: las filas
    // serían de otro filtro.
    alFallar: filtroNuevo => {
      this.isLoading = false;
      this.marcarLectura('lista', true);
      if (filtroNuevo) { this.chequesFull = []; this.aplicarFocoALista(); }
    },
  });
  displayedColumns = ['numero', 'chequera', 'beneficiario', 'concepto', 'origen', 'fechaEmision', 'fechaPago', 'estado',
    'usuario', 'monto', 'acciones'];
  isLoading = false;
  /**
   * Alguna de las tres lecturas (lista, resumen, saldos) falló: lo que se ve puede ser de antes. Antes quedaba
   * «cargando» con los datos viejos y sin aviso (#390).
   */
  lecturaFallo = false;
  fallos = { lista: false, resumen: false, saldos: false };
  /** Número de la última lectura de cada tipo: una respuesta vieja (dos recargas seguidas) no pisa a la nueva. */
  private seq = { resumen: 0, saldos: 0 };
  /** Cheques con un cobro o una anulación en curso: sin acciones hasta que termine (las filas se rearman al releer). */
  private chequesEnCurso = new Set<number>();

  // ── Consolidado (card "Posición general") ──
  consolidadoPendiente = 0;
  consolidadoSaldo = 0;
  consolidadoReservado = 0;
  consolidadoDisponible = 0;

  // ── KPI "a pagar en la fecha/rango" ──
  kpiLabel = 'Total del filtro';
  kpiTotal = 0;
  kpiCantidad = 0;

  puedeGestionar = false;
  /** Anular pagos: el mismo permiso que en la caja y el banco (#809). */
  puedeAnularPago = false;
  /** Pagos con una anulación en curso: ninguna fila del pago ofrece acciones hasta que termine. */
  private pagosEnCurso = new Set<number>();

  estadoLabels: Record<string, string> = {
    DIFERIDO: 'Diferido', EMITIDO: 'Al día, sin cobrar', COBRADO: 'Cobrado', ANULADO: 'Anulado', INUTILIZADO: 'Inutilizado',
  };

  constructor(
    private chequeService: ChequeService,
    private chequeAnulacion: ChequeAnulacionService,
    private dialogosService: DialogosService,
    private notificacion: NotificacionSnackbarService,
    private dialog: MatDialog,
    public mainService: MainService,
    private crearExcel: CrearExcelService,
    private numeracion: NumeracionChequeraService,
  ) { }

  ngOnInit(): void {
    this.puedeGestionar = this.mainService.tieneAlgunRol([ROLES.TESORERIA_GESTIONAR]);
    this.puedeAnularPago = this.mainService.tieneAlgunRol([ROLES.TESORERIA_GESTIONAR, ROLES.TESORERIA_CPP_PAGAR]);
    // Default: sin rango, todos los estados por fecha de emisión: todos los cheques, del más nuevo al más viejo.
    this.recargar();
  }

  // ── Rango: strings para el backend (hasta = fin de día inclusivo). Una punta vacía no limita ese lado. ──
  private get desdeStr(): string | null {
    return this.desdeControl.value ? dateToString(this.desdeControl.value, 'yyyy-MM-dd') + ' 00:00' : null;
  }
  private get hastaStr(): string | null {
    return this.hastaControl.value ? dateToString(this.hastaControl.value, 'yyyy-MM-dd') + ' 23:59' : null;
  }

  /**
   * Cambio del «hasta». Material lo vacía (y emite) al empezar a elegir un rango nuevo con el calendario abierto: ahí no
   * se consulta; al elegir el fin, llega otro cambio con fecha.
   */
  onHastaChange() {
    if (!this.hastaControl.value) return;
    this.aplicarFiltros();
  }

  /**
   * `primeraPagina`: un filtro nuevo, que lee los campos y vuelve a la página 1. Si no (refrescar, después de cobrar o
   * anular), relee el filtro aplicado en la página a la vista: lo tipeado sin aplicar no cuenta.
   */
  recargar(primeraPagina = true) {
    if (primeraPagina || !this.filtroLista) {
      this.buscandoNumero = /^\d+$/.test((this.textoControl.value || '').trim());
      // Un foco de día escondería el cheque buscado, que puede ser de cualquier fecha.
      if (this.buscandoNumero && this.focoDesdeControl.value) this.limpiarFoco();
      this.filtroLista = this.filtroActual();
      this.vistaInutilizados = this.estadoConsulta === 'INUTILIZADOS';
    }
    this.cargarSaldos();
    this.cargarLista(primeraPagina);
    this.cargarResumen();
  }

  // Presets de rango por fecha de pago.
  preset(tipo: 'hoy' | 'semana' | 'mes' | 'p30' | 'p60') {
    const hoy = new Date();
    if (tipo === 'hoy') {
      this.desdeControl.setValue(hoy);
      this.hastaControl.setValue(hoy);
    } else if (tipo === 'semana') {
      this.desdeControl.setValue(hoy);
      this.hastaControl.setValue(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 7));
    } else if (tipo === 'mes') {
      this.desdeControl.setValue(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
      this.hastaControl.setValue(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0));
    } else if (tipo === 'p30') {
      this.desdeControl.setValue(hoy);
      this.hastaControl.setValue(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 30));
    } else if (tipo === 'p60') {
      this.desdeControl.setValue(hoy);
      this.hastaControl.setValue(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 60));
    }
    this.limpiarFoco();
    this.recargar();
  }

  aplicarFiltros() {
    this.recargar();
  }

  /** Restablece los filtros al de por defecto (todos, sin rango) y quita el foco del día. */
  limpiarFiltros() {
    this.desdeControl.setValue(null);
    this.hastaControl.setValue(null);
    this.chequeraSel = null;
    this.estadoSel = 'TODOS';
    this.tipoFechaSel = 'EMISION';
    this.textoControl.setValue('');
    this.focoDesdeControl.setValue(null);
    this.focoHastaControl.setValue(null);
    this.recargar();
  }

  onEstadoChange(v: FiltroEstado) {
    this.estadoSel = v;
    this.recargar();
  }

  onTipoFechaChange(v: 'EMISION' | 'PAGO' | 'COBRO') {
    this.tipoFechaSel = v;
    this.limpiarFoco();
    this.recargar();
  }

  /** Lo que la lista y el resumen mandan al central. */
  private filtroActual() {
    // Con un Nº, por emisión: nunca es nula (por pago o cobro, un cheque sin esa fecha quedaría afuera).
    this.tipoFechaConsulta = this.buscandoNumero ? 'EMISION' : this.tipoFechaSel;
    return {
      desde: this.buscandoNumero ? null : this.desdeStr,
      hasta: this.buscandoNumero ? null : this.hastaStr,
      chequeraId: this.chequeraSel || undefined,
      tipoFecha: this.tipoFechaConsulta,
      estados: ESTADOS_DE_FILTRO[this.estadoConsulta],
      texto: this.textoControl.value || null,
    };
  }

  /** El estado que se consulta: con un Nº, todos (incluso si la vista es la de inutilizados). */
  private get estadoConsulta(): FiltroEstado {
    return this.buscandoNumero ? 'TODOS' : this.estadoSel;
  }

  onChequeraChange(v: number | null) {
    this.chequeraSel = v;
    this.recargar();
  }

  // ── Cargas ──

  cargarSaldos() {
    // Los cards del sidebar muestran siempre lo pendiente (diferidos y al día sin cobrar: el central lo suma sin
    // estado), independiente del estado filtrado en la tabla.
    const n = ++this.seq.saldos;
    // Sin «hasta», lo pendiente hasta hoy.
    this.chequeService.onGetSaldosPorChequera(this.hastaStr || dateToString(new Date(), 'yyyy-MM-dd') + ' 23:59', null)
      .pipe(untilDestroyed(this)).subscribe({
        next: res => {
          if (n !== this.seq.saldos) return;
          this.marcarLectura('saldos', false);
          this.saldos = res || [];
          this.chequeraOpciones = this.saldos
            .filter(s => s.chequera)
            .map(s => ({ id: s.chequera.id, label: s.chequera.nombre || ('Chequera #' + s.chequera.id) }));
          this.consolidar();
        },
        error: () => { if (n === this.seq.saldos) this.marcarLectura('saldos', true); },
      });
  }

  private marcarLectura(cual: 'lista' | 'resumen' | 'saldos', fallo: boolean) {
    this.fallos[cual] = fallo;
    this.lecturaFallo = this.fallos.lista || this.fallos.resumen || this.fallos.saldos;
  }

  /** Lee la lista con el filtro aplicado (`filtroLista`): la página 1, o la que se ve (`primeraPagina = false`). */
  private cargarLista(primeraPagina: boolean) {
    this.isLoading = true;
    if (primeraPagina) this.pag.filtrar();
    else this.pag.recargar();
  }

  /** Orden nuevo por columna (lo hace el central, sobre todo el filtro): vuelve a la página 1. */
  onSortChange(s: Sort) {
    this.orden = { columna: s.direction ? s.active : null, direccion: s.direction || null };
    this.isLoading = true;
    this.pag.filtrar();
  }

  /** Una página: del central, o de los inutilizados vigentes (que no vienen paginados). */
  private consultarPagina(page: number, size: number): Observable<PaginaCentral<ChequeRow>> {
    if (this.vistaInutilizados) return this.paginaDeInutilizados(page, size);
    return this.chequeService.onGetChequesDashboardPage(this.filtroLista, page, size, this.orden.columna, this.orden.direccion)
      .pipe(map(p => ({ getTotalElements: p?.getTotalElements ?? 0, getContent: (p?.getContent || []).map(c => this.toRow(c)) })));
  }

  cargarResumen() {
    const n = ++this.seq.resumen;
    // Un número inutilizado no tiene monto: el KPI no suma nada.
    if (this.vistaInutilizados) { this.resumen = []; this.recalcularKpi(); return; }
    // El KPI suma plata comprometida: con «Todos» no cuenta los anulados (sí se ven en la lista, atenuados).
    const filtro = { ...this.filtroLista };
    if (filtro.estados.length === 0) {
      filtro.estados = [EstadoCheque.DIFERIDO, EstadoCheque.EMITIDO, EstadoCheque.COBRADO];
    }
    this.chequeService.onGetResumenPorDia(filtro).pipe(untilDestroyed(this)).subscribe({
      next: res => {
        if (n !== this.seq.resumen) return;
        this.marcarLectura('resumen', false);
        this.resumen = res || [];
        this.recalcularKpi();
      },
      error: () => { if (n === this.seq.resumen) this.marcarLectura('resumen', true); },
    });
  }

  /** Los inutilizados vigentes, como filas del tablero (estado «Inutilizado»), filtrados por chequera; una página. */
  private paginaDeInutilizados(page: number, size: number): Observable<PaginaCentral<ChequeRow>> {
    const chequeraId = this.filtroLista.chequeraId;
    return this.numeracion.onGetInutilizados(null).pipe(map(lista => {
      this.inutilizadosFull = (lista || [])
        .filter(i => !chequeraId || i.chequera?.id === chequeraId)
        .map(i => ({
          id: -i.id, numero: i.numero, estado: 'INUTILIZADO', concepto: i.motivo, total: null,
          _chequeraNombre: i.chequera?.nombre || ('Chequera #' + i.chequera?.id), _cuentaLabel: '',
          _beneficiario: '', _origenLabel: 'Inutilizado', _usuario: i.usuario?.persona?.nombre || '',
          _fechaEmision: i.creadoEn, _inutilizado: true, _cobrable: false, _anulable: false, _monedaSimbolo: '',
          _chipColor: CHIP_ESTADO.INUTILIZADO.color, _chipBg: CHIP_ESTADO.INUTILIZADO.bg,
        } as any as ChequeRow));
      this.ordenarInutilizados();
      return { getTotalElements: this.inutilizadosFull.length, getContent: this.inutilizadosFull.slice(page * size, (page + 1) * size) };
    }));
  }

  /** Los inutilizados no pasan por el central: se ordenan acá (solo Nº, chequera y fecha varían entre ellos). */
  private ordenarInutilizados() {
    const clave: Record<string, (r: ChequeRow) => string | number> = {
      numero: r => r.numero ?? 0,
      chequera: r => (r._chequeraNombre || '').toLowerCase(),
      fechaEmision: r => (r._fechaEmision ? new Date(r._fechaEmision).getTime() : 0),
    };
    const k = clave[this.orden.columna];
    if (!k) return;
    const signo = this.orden.direccion === 'desc' ? -1 : 1;
    this.inutilizadosFull.sort((a, b) => (k(a) < k(b) ? -1 : k(a) > k(b) ? 1 : 0) * signo);
  }

  private toRow(c: Cheque): ChequeRow {
    // Apollo congela los resultados (dev): clonar antes de agregar props de display,
    // si no, asignar sobre el objeto congelado lanza TypeError en modo estricto.
    const row = { ...c } as ChequeRow;
    const libre = !this.chequesEnCurso.has(c.id) && !(c.pagoId && this.pagosEnCurso.has(c.pagoId));
    const pendiente = c.estado === EstadoCheque.DIFERIDO || c.estado === EstadoCheque.EMITIDO;
    row._cobrable = libre && this.puedeGestionar && pendiente;
    // Un cheque de un pago se anula anulando el pago (el central también lo rechaza).
    row._anulable = libre && this.puedeGestionar && pendiente && !c.pagoId;
    // Un cheque de un pago se anula anulando el pago (#601), ahora también desde acá (#809).
    row._anularPago = libre && this.puedeAnularPago && !!c.pagoId && c.estado !== EstadoCheque.ANULADO;
    row._motivoNoAnulable = c.pagoId && !row._anularPago && libre && c.estado !== EstadoCheque.ANULADO
      ? `Es del pago #${c.pagoId}: lo anula tesorería.` : null;
    row._comprobanteAnulacion = c.estado === EstadoCheque.ANULADO && !!c.id;
    row._editable = libre && this.puedeGestionar && c.estado !== EstadoCheque.ANULADO && !!c.id;
    row._beneficiario = c.beneficiario || c.proveedor?.persona?.nombre || '';
    row._origenLabel = c.pagoId ? `Pago #${c.pagoId}` : 'Manual';
    row._usuario = c.usuario?.persona?.nombre || '';
    row._fechaEmision = c.fechaEntrega || c.creadoEn;
    row._monedaSimbolo = c.moneda?.simbolo || '';
    const banco = c.cuentaBancaria?.banco?.nombre || '';
    row._cuentaLabel = banco ? (banco + ' · ' + (c.cuentaBancaria?.numero || '')) : '';
    row._chequeraNombre = c.chequera?.nombre || (c.chequera ? 'Chequera #' + c.chequera.id : '');
    row._chipColor = CHIP_ESTADO[c.estado]?.color || '';
    row._chipBg = CHIP_ESTADO[c.estado]?.bg || '';
    return row;
  }

  private consolidar() {
    this.consolidadoPendiente = this.saldos.reduce((a, s) => a + (s.pendienteHastaFecha || 0), 0);
    // El saldo y lo reservado son de la cuenta: dos chequeras de la misma cuenta la contaban dos veces.
    const porCuenta = new Map<string, ChequeSaldoChequera>();
    this.saldos.forEach(s => {
      const clave = s.cuentaBancaria?.id != null ? 'c' + s.cuentaBancaria.id : 'q' + s.chequera?.id;
      if (!porCuenta.has(clave)) porCuenta.set(clave, s);
    });
    const cuentas = [...porCuenta.values()];
    this.consolidadoSaldo = cuentas.reduce((a, s) => a + (s.saldoCuenta || 0), 0);
    this.consolidadoReservado = cuentas.reduce((a, s) => a + (s.saldoReservado || 0), 0);
    this.consolidadoDisponible = this.consolidadoSaldo - this.consolidadoPendiente;
  }

  // ── KPI / foco de día / gráfico ──

  private get focoDesdeStr(): string | null {
    return this.focoDesdeControl.value ? dateToString(this.focoDesdeControl.value, 'yyyy-MM-dd') : null;
  }
  // Si solo hay "desde", el foco es de un solo día (hasta = desde).
  private get focoHastaStr(): string | null {
    const d = this.focoDesdeStr;
    if (!d) return null;
    return this.focoHastaControl.value ? dateToString(this.focoHastaControl.value, 'yyyy-MM-dd') : d;
  }

  /** True si la fecha (yyyy-MM-dd) cae dentro del foco. Comparación lexicográfica = cronológica. */
  private enFoco(fecha: string): boolean {
    const d = this.focoDesdeStr;
    if (!d) return false;
    return fecha >= d && fecha <= this.focoHastaStr;
  }

  /** Aplica el foco (día o rango) a KPI y lista (foco null = rango completo). */
  private aplicarFoco() {
    this.recalcularKpi();
    this.aplicarFocoALista();
  }

  limpiarFoco() {
    this.focoDesdeControl.setValue(null);
    this.focoHastaControl.setValue(null);
    this.aplicarFoco();
  }

  private recalcularKpi() {
    const verbo = this.tipoFechaConsulta === 'EMISION' ? 'Emitido' : (this.tipoFechaConsulta === 'COBRO' ? 'Cobrado' : 'A pagar');
    const d = this.focoDesdeStr;
    if (d) {
      const h = this.focoHastaStr;
      this.kpiLabel = d === h
        ? `${verbo} el ${this.labelDia(d)}`
        : `${verbo} del ${this.labelDia(d)} al ${this.labelDia(h)}`;
      const items = this.resumen.filter(r => r.fecha >= d && r.fecha <= h);
      this.kpiTotal = items.reduce((a, r) => a + (r.total || 0), 0);
      this.kpiCantidad = items.reduce((a, r) => a + (r.cantidad || 0), 0);
    } else {
      this.kpiLabel = 'Total del filtro';
      this.kpiTotal = this.resumen.reduce((a, r) => a + (r.total || 0), 0);
      this.kpiCantidad = this.resumen.reduce((a, r) => a + (r.cantidad || 0), 0);
    }
  }

  /** Con un foco activo la tabla muestra solo ese día/rango; sin foco, todo el rango. */
  private aplicarFocoALista() {
    const activo = !!this.focoDesdeStr;
    const filas = activo
      ? this.chequesFull.filter(r => { const f = this.diaDe(this.fechaDelFiltro(r)); return f && this.enFoco(f); })
      : this.chequesFull;
    for (const row of filas) row._esFoco = activo;
    this.dataSource.data = filas;
  }

  /** La fecha de la fila que corresponde al tipo de fecha filtrado. */
  private fechaDelFiltro(r: ChequeRow): any {
    return this.tipoFechaConsulta === 'EMISION' ? r._fechaEmision : (this.tipoFechaConsulta === 'COBRO' ? r.fechaCobro : r.fechaPago);
  }

  private diaDe(fecha: any): string | null {
    return fecha ? dateToString(new Date(fecha), 'yyyy-MM-dd') : null;
  }

  private labelDia(fecha: string): string {
    const p = fecha.split('-');   // yyyy-MM-dd → dd/MM
    return p.length === 3 ? `${p[2]}/${p[1]}` : fecha;
  }

  // ── Acciones ──

  onEmitirCheque() {
    this.dialog.open(EmitirChequeDialogComponent, { width: '640px', maxWidth: '95vw', maxHeight: '92vh' })
      .afterClosed().pipe(untilDestroyed(this)).subscribe(res => { if (res) this.recargar(); });
  }

  onGestionarChequeras() {
    // Alto fijo: el diálogo no crece con la cantidad de chequeras (scroll interno).
    this.dialog.open(GestionarChequerasDialogComponent, { width: '880px', height: '600px', maxWidth: '95vw', maxHeight: '92vh' })
      .afterClosed().pipe(untilDestroyed(this)).subscribe(res => { if (res) this.recargar(); });
  }

  onCobrar(cheque: ChequeRow) {
    if (!cheque?.id) return;
    this.dialogosService.confirm(
      'Cobrar cheque',
      '¿Confirmar el cobro de este cheque? Se debitará el saldo de la cuenta y se liberará la reserva.',
      'Nº ' + (cheque.numero || '') + ' · ' + (cheque._monedaSimbolo || '') + ' ' + (cheque.total || 0),
      null, true, 'Sí, cobrar', 'No',
    ).pipe(untilDestroyed(this)).subscribe(res => {
      if (res !== true) return;
      this.ejecutar(cheque.id, this.chequeService.onCobrar(cheque.id), 'Cheque cobrado');
    });
  }

  /** Anula con el motivo de la lista y la observación (#807; antes texto libre, desk #708). */
  onAnular(cheque: ChequeRow) {
    if (!cheque?.id) return;
    const fila = { ...cheque, beneficiario: cheque._beneficiario || cheque.beneficiario } as Cheque;
    this.chequeAnulacion.pedirMotivo([fila], 'Se libera lo reservado en la cuenta: el cheque deja de estar pendiente.', true)
      .pipe(untilDestroyed(this)).subscribe(anulacion => {
        if (!anulacion) return;
        this.ejecutar(cheque.id, this.chequeService.onAnular(cheque.id, null, anulacion).pipe(
          tap(r => { if (r) this.chequeAnulacion.imprimirComprobantes([r]); })), 'Cheque anulado');
      });
  }

  /** Corrige el cheque sin anularlo (central #786). Al guardar se vuelve a leer la lista. */
  onEditar(cheque: ChequeRow) {
    if (!cheque?.id || this.chequesEnCurso.has(cheque.id)) return;
    const data: EditarChequeDialogData = { cheque };
    this.dialog.open(EditarChequeDialogComponent, { data, width: '600px', maxWidth: '95vw', maxHeight: '92vh', autoFocus: 'dialog' })
      .afterClosed().pipe(untilDestroyed(this)).subscribe(res => { if (res) this.recargar(false); });
  }

  /** Reimprime el comprobante térmico de un cheque anulado (#807). */
  onImprimirComprobante(cheque: ChequeRow) {
    if (cheque?.id) this.chequeAnulacion.imprimirComprobantes([cheque]);
  }

  /** Detalle del cheque; si salió de un pago, el desglose del pago. */
  onVerDetalle(cheque: ChequeRow) {
    if (cheque.pagoId) {
      const data: DetallePagoDialogData = { pagoId: cheque.pagoId, descripcion: 'Cheque Nº ' + (cheque.numero || '') };
      this.dialog.open(DetallePagoDialogComponent, { width: '65vw', maxWidth: '95vw', height: '70vh', data });
      return;
    }
    // El historial de ediciones (central #786) va al final; si no se puede leer, el detalle se abre igual.
    this.chequeService.onGetEdiciones(cheque.id).pipe(catchError(() => of([] as ChequeEdicion[])), untilDestroyed(this))
      .subscribe(ediciones => this.abrirDetalle(cheque, ediciones));
  }

  private abrirDetalle(cheque: ChequeRow, ediciones: ChequeEdicion[]) {
    const f = (d: any) => d ? dateToString(new Date(d), 'dd/MM/yyyy') : '—';
    const historial = (ediciones || []).map(e => ({
      etiqueta: 'Editado ' + (e.creadoEn ? dateToString(new Date(e.creadoEn), 'dd/MM/yyyy HH:mm') : '')
        + (e.usuario?.persona?.nombre ? ' · ' + e.usuario.persona.nombre : ''),
      valor: (CAMPOS_EDICION_CHEQUE[e.campo] || e.campo) + ': ' + (e.valorAnterior || '—') + ' → ' + (e.valorNuevo || '—'),
    }));
    const data: DetalleMovimientoDialogData = {
      titulo: 'Cheque Nº ' + (cheque.numero || ''),
      subtitulo: cheque._chequeraNombre + (cheque._cuentaLabel ? ' · ' + cheque._cuentaLabel : ''),
      datos: [
        { etiqueta: 'Beneficiario', valor: cheque._beneficiario || '—' },
        { etiqueta: 'Monto', valor: (cheque._monedaSimbolo || '') + ' ' + (cheque.total || 0).toLocaleString('es-PY') },
        { etiqueta: 'Nominal', valor: cheque.nominal === false ? 'Al portador' : 'Nominal' },
        { etiqueta: 'Emisión', valor: f(cheque._fechaEmision) },
        { etiqueta: 'Pago', valor: f(cheque.fechaPago) },
        { etiqueta: 'Cobro', valor: f(cheque.fechaCobro) },
        { etiqueta: 'Estado', valor: this.estadoLabels[cheque.estado] || String(cheque.estado || '') },
        { etiqueta: 'Concepto', valor: cheque.concepto || '—' },
        { etiqueta: 'Usuario', valor: cheque._usuario || '—' },
        // Con el motivo de la lista (#807) se muestra su etiqueta; los anulados antes, el texto que se guardaba.
        ...(cheque.motivoAnulacionTipo || cheque.motivoAnulacion ? [{ etiqueta: 'Motivo de anulación',
          valor: MOTIVOS_ANULACION_CHEQUE.find(m => m.value === cheque.motivoAnulacionTipo)?.label || cheque.motivoAnulacion }] : []),
        ...(cheque.observacionAnulacion ? [{ etiqueta: 'Observación de la anulación', valor: cheque.observacionAnulacion }] : []),
        ...(cheque.fechaAnulacion ? [{ etiqueta: 'Anulado el', valor: dateToString(new Date(cheque.fechaAnulacion), 'dd/MM/yyyy HH:mm') }] : []),
        ...(cheque.numeroLiberado ? [{ etiqueta: 'Número', valor: 'Liberado: lo puede usar otro cheque' }] : []),
        ...historial,
      ],
    };
    this.dialog.open(DetalleMovimientoDialogComponent, { width: '520px', maxWidth: '95vw', maxHeight: '80vh', data });
  }

  /** Exporta a Excel todo el filtro a la vista (no solo la página), en el orden elegido. */
  onExportar() {
    if (this.vistaInutilizados) { this.exportarFilas(this.inutilizadosFull); return; }
    const total = this.pag.total;
    if (!total) return;
    if (total > TOPE_EXPORTAR) {
      this.notificacion.notification$.next({
        texto: `El filtro tiene ${total} cheques: el Excel lleva los primeros ${TOPE_EXPORTAR}.`,
        color: NotificacionColor.warn, duracion: 6 });
    }
    this.chequeService.onGetChequesDashboardPage(this.filtroLista, 0, Math.min(total, TOPE_EXPORTAR), this.orden.columna,
      this.orden.direccion).pipe(untilDestroyed(this)).subscribe({
        next: p => this.exportarFilas((p?.getContent || []).map(c => this.toRow(c))),
        error: () => this.notificacion.notification$.next({
          texto: 'No se pudieron leer los cheques para exportar.', color: NotificacionColor.warn, duracion: 5 }),
      });
  }

  private exportarFilas(visibles: ChequeRow[]) {
    const f = (d: any) => d ? dateToString(new Date(d), 'dd/MM/yyyy') : '';
    const filas = visibles.map(c => [
      c.numero, c._chequeraNombre, c._cuentaLabel, c._beneficiario, c.concepto || '', c._origenLabel,
      f(c._fechaEmision), f(c.fechaPago), f(c.fechaCobro), this.estadoLabels[c.estado] || c.estado, c._usuario,
      c._monedaSimbolo, c.total,
    ]);
    const encabezado = ['Nº', 'Chequera', 'Cuenta', 'Beneficiario', 'Concepto', 'Origen', 'Emisión', 'Pago', 'Cobro',
      'Estado', 'Usuario', 'Moneda', 'Monto'];
    this.crearExcel.onCreateAndExport(encabezado, filas, 'Cheques ' + dateToString(new Date(), 'dd-MM-yyyy'));
  }

  /**
   * Anula el pago completo del cheque (#809): para un pago hecho solo con cheques diferidos es la única puerta, porque no
   * tiene fila de caja ni de banco. Mismo flujo que la fila de banco: motivo del pago, motivo de la lista de sus cheques,
   * anulación y comprobantes. Todo el pago queda bloqueado desde el primer clic: sus otras filas no abren otra anulación.
   */
  onAnularPago(cheque: ChequeRow) {
    const pagoId = cheque?.pagoId;
    if (!pagoId || this.pagosEnCurso.has(pagoId)) return;
    this.pagosEnCurso.add(pagoId);
    this.refrescarFilas();
    const soltarSinAnular = () => { this.pagosEnCurso.delete(pagoId); this.refrescarFilas(); };
    this.chequeAnulacion.detallePago(pagoId).pipe(
      take(1),
      catchError(() => of(null)),
      switchMap(detalle => {
        const data: MotivoDialogData = {
          titulo: 'Anular el pago #' + pagoId,
          mensaje: '¿Por qué se anula este pago?',
          detalle: this.avisoAnularPago(detalle),
          botonConfirmar: 'Sí, anular',
        };
        return this.dialog.open(MotivoDialogComponent, { data, width: '560px', maxWidth: '95vw' }).afterClosed();
      }),
      switchMap((motivo: string | null) => !motivo ? of(null)
        : this.chequeAnulacion.motivoParaChequesDe({ pagoId }, 'Se anulan con el pago #' + pagoId + '.')
          .pipe(map(cheques => cheques ? { motivo, cheques } : null))),
      take(1),
      untilDestroyed(this),
    ).subscribe({
      next: r => r ? this.ejecutarAnulacionPago(pagoId, r.motivo, r.cheques) : soltarSinAnular(),
      error: () => soltarSinAnular(),
    });
  }

  /** Qué se reabre al anular el pago, según `detalleDePago`. Sin el detalle, el aviso genérico. */
  private avisoAnularPago(detalle: any[] | null): string {
    const base = 'Se anula el pago completo: todos sus movimientos de caja y de banco, y sus cheques.';
    if (!detalle?.length) return base + ' Los documentos que pagó vuelven a quedar pendientes de pago.';
    const docs = detalle.map(d => d.descripcion || ('Solicitud #' + d.solicitudPagoId));
    let aviso = base + ' Vuelven a quedar pendientes de pago: ' + docs.join('; ') + '.';
    if (detalle.some(d => d.tipo === 'RRHH')) {
      aviso += ' Una liquidación o un finiquito vuelve a quedar aprobado, sin pagar (el funcionario sigue de baja):'
        + ' para anularlo, hacerlo desde RRHH.';
    }
    return aviso;
  }

  private ejecutarAnulacionPago(pagoId: number, motivo: string, motivoCheques: { anulacion: any; cheques: Cheque[] }) {
    const terminar = () => { this.pagosEnCurso.delete(pagoId); this.recargar(false); };
    this.chequeAnulacion.anularPago(pagoId, motivo, motivoCheques.anulacion).pipe(untilDestroyed(this)).subscribe({
      next: r => {
        if (r != null) {
          this.notificacion.notification$.next({ texto: 'Pago #' + pagoId + ' anulado', color: NotificacionColor.success, duracion: 3 });
          // Los cheques que se anularon son los que se leyeron antes: el resultado es el Pago, no los cheques.
          this.chequeAnulacion.imprimirComprobantes(motivoCheques.cheques);
        } else {
          this.avisarSinConfirmar();
        }
        terminar();
      },
      error: err => {
        const rechazo = erroresDeRechazo(err);
        if (rechazo) {
          this.notificacion.notification$.next({
            texto: rechazo[0]?.message || err?.message || 'No se pudo anular el pago', color: NotificacionColor.warn, duracion: 5 });
          terminar();
          return;
        }
        // Sin respuesta: el central puede seguir aplicándola. Releer al instante mostraría el pago vivo y se podría
        // reintentar a mitad de la transacción; se espera como el resto de la app, con el pago bloqueado.
        if (!esTimeoutDeLink(err)) this.avisarSinConfirmar();
        timer(RECARGA_TRAS_CORTE_MS).pipe(untilDestroyed(this)).subscribe(terminar);
      },
    });
  }

  /** Recalcula las acciones de las filas (bloqueo de un pago en curso) sin volver a leer; la tabla sale de chequesFull. */
  private refrescarFilas() {
    this.chequesFull = (this.chequesFull || []).map(r => r._inutilizado ? r : this.toRow(r));
    this.aplicarFocoALista();
  }

  /**
   * Cobra o anula y **relee siempre**: si se aplicó hay que mostrarlo, un rechazo («ya está cobrado») significa que
   * la lista estaba vieja, y sin respuesta es la única forma de saber (#390). Mientras dura, el cheque no ofrece
   * acciones.
   */
  private ejecutar(chequeId: number, obs: Observable<any>, exito: string) {
    if (this.chequesEnCurso.has(chequeId)) return;
    this.chequesEnCurso.add(chequeId);
    this.dataSource.data.forEach(r => { if (r.id === chequeId) { r._cobrable = false; r._anulable = false; } });
    const terminar = () => {
      this.chequesEnCurso.delete(chequeId);
      this.recargar(false);
    };
    obs.pipe(untilDestroyed(this)).subscribe({
      next: r => {
        if (r != null) {
          this.notificacion.notification$.next({ texto: exito, color: NotificacionColor.success, duracion: 3 });
        } else {
          this.avisarSinConfirmar();
        }
        terminar();
      },
      error: err => {
        const rechazo = erroresDeRechazo(err);
        if (rechazo) {
          const msg = rechazo[0]?.message || err?.message || 'No se pudo completar la operación';
          this.notificacion.notification$.next({ texto: msg, color: NotificacionColor.warn, duracion: 5 });
        } else if (!esTimeoutDeLink(err)) {
          // El corte del link ya avisó que pudo haberse aplicado.
          this.avisarSinConfirmar();
        }
        terminar();
      },
    });
  }

  private avisarSinConfirmar() {
    this.notificacion.notification$.next({
      texto: 'No se pudo confirmar la operación: se vuelve a leer la lista de cheques para verificarla.',
      color: NotificacionColor.warn, duracion: 6,
    });
  }
}
