import { Component, Inject, OnInit, ViewChild } from '@angular/core';
import { MainService } from '../../../../main.service';
import { pagaAcotadoCaja } from '../rol-tesoreria-caja';
import { pagaAcotadoRrhh, TOPE_REDONDEO_RRHH_ACOTADO } from '../../../rrhh/rol-rrhh-sucursal';
import { ROLES } from '../../../personas/roles/roles.enum';
import { FormControl } from '@angular/forms';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MotivoDialogComponent, MotivoDialogData } from '../../../../shared/components/motivo-dialog/motivo-dialog.component';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { CajaVirtual } from '../caja-virtual.model';
import { Moneda } from '../../moneda/moneda.model';
import { MonedaService } from '../../moneda/moneda.service';
import { CuentaBancaria } from '../../cuenta-bancaria/cuenta-bancaria.model';
import { CuentaBancariaService } from '../../cuenta-bancaria/cuenta-bancaria.service';
import { CambioService } from '../../cambio/cambio.service';
import { PagarComprasService, SolicitudConLineas, LineaPagoInput, GastoParaPagoInput, ValeConLineas, ValeParaPagoInput } from './pagar-compras.service';
import { ChequeraService } from '../../chequera/chequera.service';
import { EstadoChequera } from '../../chequera/chequera.model';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { PROPAGAR_ERROR_DE_RED } from '../../../../generics/generic-crud.service';
import { dateToString, stringToLocalDate } from '../../../../commons/core/utils/dateUtils';
import { GastoService } from '../../gastos/service/gasto.service';
import { Proveedor } from '../../../personas/proveedor/proveedor.model';
import { Funcionario } from '../../../personas/funcionarios/funcionario.model';
import { MotivoValeService } from '../../../rrhh/motivo-vale/motivo-vale.service';
import { ConceptoRrhh, PagoRrhhConLineas } from './pagar-compras.service';
import { esTimeoutDeLink, TIMEOUT_POR_DEFECTO_MS } from '../../../../shared/services/timeout-link';
import { MatStepper } from '@angular/material/stepper';
import { erroresDeRechazo } from '../../../../commons/core/utils/graphqlErrorUtils';
import { centralNoConoceLaClave, nuevaClaveIdempotencia } from '../../../../commons/core/utils/claveIdempotencia';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { armarCuotas } from '../../cheque/cheque-cuotas';
import { NumeracionChequeraService } from '../../chequera/numeracion-chequera.service';

/**
 * Un pago de compras o de gastos tal como se envió, con la clave de idempotencia de ese intento. Reenviar
 * **este mismo objeto** es seguro: el central devuelve el pago si ya lo había registrado
 * (franco-system-backend-servidor#376). Las variables son una copia: no siguen a la selección ni a las líneas.
 */
interface PedidoDePago {
  clave: string;
  pagos: SolicitudConLineas[];
}

export interface PagarComprasDialogData {
  cajaVirtual: CajaVirtual;
  // Todos los modos reusan el mismo builder de pago; default COMPRAS.
  //
  // Cardinalidad: COMPRAS/GASTOS/VALES seleccionan varios documentos (carrito); los tres
  // modos de RRHH seleccionan uno solo — la nomina no se paga en una sola operacion, cada
  // liquidacion/finiquito/aguinaldo se paga por separado.
  modo?: 'COMPRAS' | 'GASTOS' | 'VALES' | 'LIQUIDACION' | 'FINIQUITO' | 'AGUINALDO';
}

/** Un cheque del plan de una solicitud (forma de pago CHEQUE ya registrada). */
interface PlanCheque {
  valor: number;        // en la moneda de la deuda
  fechaPago?: string;   // ISO
  diferido: boolean;
  nominal: boolean;
  orden: number;
}

interface SolicitudRow {
  id: number;
  numeroSolicitud: string;
  proveedorId: number;
  proveedorNombre: string;
  monedaId: number;
  monedaSimbolo: string;
  monedaDenominacion: string;
  decimales: number;
  saldoPendiente: number;
  _sel: boolean;
  _disabled: boolean;
  _currencyOpts: any;
  _montoAPagar: number;
  _planCheques: PlanCheque[];   // cheques planificados en la solicitud (forma de pago CHEQUE)
  _descripcion?: string;        // gasto: descripción (observaciones) · vale: observación
  _categoria?: string;          // gasto: categoría (tipoGasto) · vale: motivo
  _esAdelanto?: boolean;        // vale: adelanto de sueldo
  _bloqueado?: boolean;         // no se puede pagar (dato incompleto); nunca seleccionable
  _bloqueoMotivo?: string;
  _devolvible?: boolean;        // compra en SOLICITADO: tesorería puede devolverla a compras
  _cancelable?: boolean;        // gasto sin pagos: TESORERIA GESTIONAR puede cancelarlo (#599)
  _cancelando?: boolean;        // la cancelación está en curso: el botón no acepta otro clic
  _sinConfirmar?: boolean;      // estaba en un pago que quedó sin respuesta: su saldo puede haber cambiado
}

/** Lo que se estaba pagando de una solicitud en un pago que quedó sin respuesta (para el cartel). */
interface PagoSinConfirmarItem {
  numero: string;
  tercero: string;
  simbolo: string;
  monto: number;
  saldoAntes: number;
}

interface PagoLinea {
  fuente: 'CAJA_MAYOR' | 'CUENTA_BANCARIA' | 'CHEQUE';
  cuenta?: CuentaBancaria;
  moneda?: Moneda;
  monto: number;
  cotizacion: number;      // 1 unidad de la moneda de la línea = cotizacion de la moneda de la deuda
  necesitaCotizacion: boolean;
  convertido: number;      // monto × cotizacion, en la moneda de la deuda
  _cotizManual?: boolean;  // el usuario editó la cotización (no autopisar)
  _currencyOpts: any;
  // Fuente CHEQUE
  esCheque?: boolean;
  chequeRef?: number;
  chequeraId?: number;
  diferido?: boolean;
  nominal?: boolean;
  beneficiario?: string;
  fechaEmision?: string;   // ISO
  fechaPago?: string;      // ISO
  _numeroCheque?: number;  // display (siguienteNumero proyectado)
  _chequeraNombre?: string;
}

/** El alta de un gasto o de un vale que se mandó: el input ya armado y la clave de ese intento. */
interface AltaPendiente {
  que: 'gasto' | 'vale';
  input: GastoParaPagoInput | ValeParaPagoInput;
  clave: string;
  resumen: string;
  filtrar: () => void;
  quitarFiltro: () => void;
}

@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-pagar-compras-dialog',
  templateUrl: './pagar-compras-dialog.component.html',
  styleUrls: ['./pagar-compras-dialog.component.scss']
})
export class PagarComprasDialogComponent implements OnInit {

  dataSource = new MatTableDataSource<SolicitudRow>([]);

  /**
   * El paginador vive dentro del `*ngIf="!vistaNuevoGasto"`, asi que ir a "Nuevo gasto" y volver
   * lo destruye y crea otro. Vinculandolo una sola vez tras la primera vista, el dataSource quedaba
   * apuntando al paginador muerto: el de la pantalla mostraba "0 of 0" y el recorte se hacia
   * contra el viejo, que con mas de una pagina escondia documentos que si estaban en la lista.
   * Por eso se re-vincula cada vez que Angular crea uno.
   */
  @ViewChild(MatPaginator) set paginator(p: MatPaginator | undefined) {
    if (p) {
      this.dataSource.paginator = p;
    }
  }
  displayedColumns = ['sel', 'proveedor', 'numero', 'moneda', 'saldo', 'montoAPagar', 'acciones'];
  filtroProveedorControl = new FormControl('');

  todas: SolicitudRow[] = [];
  monedaList: Moneda[] = [];
  cuentaList: CuentaBancaria[] = [];

  // Contexto de la deuda seleccionada (todas del mismo proveedor y moneda).
  proveedorSel: number | null = null;
  proveedorNombreSel = '';
  monedaDeuda: Moneda | null = null;
  monedaPrincipal: Moneda | null = null;
  totalDeuda = 0;
  totalDeudaPrincipal = 0;
  cantidadNotas = 0;
  mostrarPrincipal = false;

  lineas: PagoLinea[] = [];
  draft!: PagoLinea;            // formulario de forma de pago siempre visible
  draftValido = false;
  editIndex = -1;              // índice que se está editando (-1 = alta nueva)
  totalPago = 0;
  faltantePago = 0;           // totalDeuda - totalPago (en moneda de la deuda; con signo)
  balanceOk = false;

  // Ajuste por diferencia de cambio/redondeo (opción 3: línea AJUSTE descuento/aumento).
  ajusteDisponible = false;   // hay una diferencia pequeña que se puede marcar como ajuste
  ajusteAplicado = false;     // el usuario aceptó registrar la diferencia como ajuste
  ajusteTipo: 'DESCUENTO' | 'AUMENTO' = 'DESCUENTO';
  ajusteMonto = 0;            // magnitud de la diferencia (en moneda de la deuda)
  ajustePct = 0;              // ajusteMonto como % de la deuda (para que un error de carga se note)
  ajusteSobreTope = false;    // descuento comercial (más que un redondeo): pide confirmación aparte
  haySeleccion = false;

  // Cheque (cuando la cuenta bancaria del draft tiene chequera activa con hojas)
  chequerasCuenta: any[] = [];
  puedeCheque = false;
  chequeActivo = false;
  chequeraSel: any = null;
  chequeDiferido = true;
  chequeNominal = true;
  chequeBeneficiario = '';
  chequeFechaEmision: Date = new Date();
  chequeFechaPago: Date = new Date();
  chequeCuotas = 1;
  chequeIntervalo = 30;
  intervalos = [7, 15, 30, 45];
  cuotasOpciones = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  chequeValido = false;
  chequesList: PagoLinea[] = [];
  hayCheques = false;
  private chequeRefSeq = 1;

  // Plan de la solicitud: cheques ya planificados → se autogeneran eligiendo una chequera.
  chequerasActivas: any[] = [];
  planCheques: PlanCheque[] = [];
  tienePlanCheques = false;
  planChequeraSel: any = null;
  planGenerado = false;
  planTotal = 0;

  @ViewChild('stepper') stepper?: MatStepper;
  /** Número de la última lectura de pendientes: una respuesta vieja (dos lecturas seguidas) no pisa a la nueva. */
  private cargaSeq = 0;
  /**
   * Un pago quedó sin respuesta (red, corte, central offline, respuesta vacía): pudo haberse registrado. Se
   * muestra qué se estaba pagando y con qué saldo, para compararlo con la lista releída antes de volver a pagar:
   * repetir a ciegas un pago parcial lo paga dos veces y emite cheques nuevos (#390).
   */
  pagoSinConfirmar: PagoSinConfirmarItem[] | null = null;
  /**
   * El alta de un gasto o de un vale quedó sin respuesta: pudo haberse creado, y el central no impide crear otro
   * igual. Texto de lo enviado, para buscarlo en la lista antes de cargarlo de nuevo.
   */
  altaSinConfirmar: string | null = null;
  /**
   * El pedido de esa alta, con su clave, para reenviarlo idéntico (franco-system-backend-servidor#376). Nulo si
   * el central no conoce la clave: ahí no hay reintento seguro y queda solo el aviso.
   */
  private altaPendiente: AltaPendiente | null = null;
  /** Espejo de `altaPendiente` para el template (un campo, no un getter). */
  hayAltaPendiente = false;
  /** El central no conoce la clave de las altas: no protege la repetición. */
  private centralSinClave = false;
  private idsSinConfirmar = new Set<number>();
  /**
   * El pago de compras o de gastos que quedó sin respuesta, para reenviarlo con su misma clave. Hay uno solo:
   * mientras exista no se confirma otro pago (ver `onSave`), porque un pedido nuevo —con otra clave— sobre las
   * mismas notas se registraría además de este. Los modos de vales y de RRHH no lo usan: sus mutations no
   * llevan clave.
   */
  private pedidoPendiente: PedidoDePago | null = null;
  /** Espejo de `pedidoPendiente` para el template (un campo, no un getter). */
  hayPendiente = false;
  reenviando = false;
  /** Algún pago quedó sin respuesta en este diálogo: al cerrar, quien lo abrió tiene que releer la caja. */
  private huboSinConfirmar = false;

  isLoading = false;
  /** La última carga de pendientes falló: la lista está vacía a propósito, no porque no haya pendientes. */
  cargaFallo = false;
  isSaving = false;

  // ── Modo GASTOS (mismo builder de pago; fuente = gastosPendientes + alta de gasto) ──
  esGasto = false;
  titulo = 'Pagar Compras (CPP)';
  vistaNuevoGasto = false;       // true = oculta el stepper y muestra solo el form de gasto
  creandoGasto = false;

  // ── Modos de RRHH: LIQUIDACION / FINIQUITO / AGUINALDO ──
  // Mismo builder y mismo puente que el vale (la obligacion de pago es una SolicitudPago
  // tipo RRHH), pero el documento no se puede crear desde la caja: nace en RRHH, aprobado.
  esRrhh = false;
  conceptoRrhh: ConceptoRrhh | null = null;
  /** Los modos de RRHH pagan de a uno: tildar una fila destilda las demas. */
  seleccionSimple = false;

  /**
   * Plural del concepto, para los textos de la tabla vacía y del resumen. Es un campo y no
   * un getter porque se usa en el template: un getter se re-evalúa en cada ciclo de change
   * detection. Se resuelve una vez en ngOnInit, con el modo.
   */
  tituloPlural = 'documentos';

  // ── Modo VALES (mismo builder; fuente = valesPendientes + alta de vale) ──
  // La unidad pagable es el vale de RRHH: el backend le resuelve su obligación de pago.
  esVale = false;
  // El vale se paga entero o no se paga: la liquidación descuenta el monto total del vale,
  // así que entregar de menos dejaría plata fuera de caja que nunca se recupera del sueldo.
  montoEditable = true;
  motivoList: any[] = [];
  nvFuncionarioControl = new FormControl<Funcionario>(null);
  nvMotivoControl = new FormControl(null);
  nvMontoControl = new FormControl(null);
  nvEsAdelantoControl = new FormControl(true);
  nvObservacionControl = new FormControl('');
  displayFuncionario = (f: Funcionario): string => (f && f.persona) ? (f.persona.nombre || '') : '';
  // Filtros de la tabla de gastos
  filtroIdControl = new FormControl('');
  filtroCategoriaControl = new FormControl('');
  filtroDescripcionControl = new FormControl('');
  // Form de nuevo gasto
  nuevoGastoCurrencyOpts: any;
  ngBeneficiarioControl = new FormControl<Proveedor>(null);
  /** Funcionario responsable del gasto. Opcional: al pagarse queda en el movimiento de la caja. */
  ngResponsableControl = new FormControl<Funcionario>(null);
  ngTipoGastoControl = new FormControl(null);          // categoría obligatoria
  ngDescripcionControl = new FormControl('');
  ngMonedaControl = new FormControl(null);
  ngMontoControl = new FormControl(null);
  ngVencimientoControl = new FormControl(null);

  // Caché de cotización a Guaraní por moneda (valorEnGsCompraMercado). Principal = 1.
  private rateGs: Record<number, number> = {};

  private _draftInit = false;

  /** Rol acotado (TESORERIA CAJA): paga solo en efectivo desde esta caja; sin cuentas ni cheques. */
  soloCaja = false;

  /** Paga RRHH sin RRHH PAGAR: el central le admite solo un redondeo chico en guaraníes. */
  pagaAcotadoRrhh = false;

  /** Cancelar un gasto que ya no corresponde es de TESORERIA GESTIONAR (el central lo vuelve a exigir). */
  puedeGestionar = false;

  constructor(
    private dialogRef: MatDialogRef<PagarComprasDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: PagarComprasDialogData,
    private pagarComprasService: PagarComprasService,
    private numeracionChequera: NumeracionChequeraService,
    private monedaService: MonedaService,
    private cuentaBancariaService: CuentaBancariaService,
    private cambioService: CambioService,
    private chequeraService: ChequeraService,
    private notificacion: NotificacionSnackbarService,
    private gastoService: GastoService,
    private motivoValeService: MotivoValeService,
    private dialog: MatDialog,
    private dialogosService: DialogosService,
    private mainService: MainService,
  ) {}

  ngOnInit(): void {
    this.soloCaja = pagaAcotadoCaja(this.mainService);
    this.pagaAcotadoRrhh = pagaAcotadoRrhh(this.mainService);
    this.puedeGestionar = this.mainService.tieneAlgunRol([ROLES.TESORERIA_GESTIONAR]);
    this.esGasto = this.data?.modo === 'GASTOS';
    this.esVale = this.data?.modo === 'VALES';
    this.esRrhh = this.data?.modo === 'LIQUIDACION' || this.data?.modo === 'FINIQUITO'
      || this.data?.modo === 'AGUINALDO';
    if (this.esRrhh) {
      this.conceptoRrhh = this.data.modo as ConceptoRrhh;
      this.seleccionSimple = true;
      // El documento se paga entero: ni la liquidacion ni el finiquito ni el aguinaldo
      // llevan saldo, entregar de menos deja una diferencia que nadie reclama despues.
      this.montoEditable = false;
      this.titulo = this.conceptoRrhh === 'LIQUIDACION' ? 'Pagar Liquidación'
        : this.conceptoRrhh === 'FINIQUITO' ? 'Pagar Finiquito' : 'Pagar Aguinaldo';
      this.tituloPlural = this.conceptoRrhh === 'LIQUIDACION' ? 'liquidaciones'
        : this.conceptoRrhh === 'FINIQUITO' ? 'finiquitos' : 'aguinaldos';
      this.displayedColumns = ['sel', 'id', 'funcionario', 'periodo', 'descripcion', 'saldo', 'montoAPagar'];
      // Filtros de la tabla: N° / Funcionario (client-side sobre lo cargado).
      this.filtroIdControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.filtrarDesdeLaPrimeraPagina());
    }
    if (this.esVale) {
      this.titulo = 'Pagar Vale';
      this.montoEditable = false;
      this.displayedColumns = ['sel', 'id', 'funcionario', 'motivo', 'descripcion', 'saldo', 'montoAPagar'];
      this.motivoValeService.onGetAll().pipe(untilDestroyed(this)).subscribe(res => {
        if (res != null) this.motivoList = res;
      });
      // Filtros de la tabla: N° / Funcionario / Motivo (client-side sobre lo cargado).
      this.filtroIdControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.filtrarDesdeLaPrimeraPagina());
      this.filtroCategoriaControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.filtrarDesdeLaPrimeraPagina());
    }
    if (this.esGasto) {
      this.titulo = 'Pagar Gasto';
      this.displayedColumns = ['sel', 'id', 'categoria', 'proveedor', 'descripcion', 'saldo', 'montoAPagar', 'acciones'];
      // Filtros de la tabla (client-side sobre lo cargado).
      this.filtroIdControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.filtrarDesdeLaPrimeraPagina());
      this.filtroCategoriaControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.filtrarDesdeLaPrimeraPagina());
      this.filtroDescripcionControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.filtrarDesdeLaPrimeraPagina());
    }
    this.monedaService.onGetAll().pipe(untilDestroyed(this)).subscribe(res => {
      if (res) {
        this.monedaList = res;
        this.monedaPrincipal = res.find((m: any) => m.principal) || null;
        if ((this.esGasto || this.esVale) && !this.ngMonedaControl.value) {
          const gs = this.monedaPorDefecto(res);
          this.ngMonedaControl.setValue(gs);
          this.onNuevoGastoMonedaChange();
        }
      }
    });
    // El rol acotado paga solo en efectivo: no pide cuentas ni chequeras (el central se las niega).
    if (!this.soloCaja) {
      this.cuentaBancariaService.onGetAllOperables(PROPAGAR_ERROR_DE_RED,
        { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true }).pipe(untilDestroyed(this)).subscribe({
        next: res => {
          if (res) { this.cuentaList = res; return; }
          this.notificacion.openWarn('No se pudieron cargar las cuentas bancarias: solo se puede pagar desde caja.', 5);
        },
        error: () => this.notificacion.openWarn('No se pudieron cargar las cuentas bancarias: solo se puede pagar desde caja.', 5)
      });
      this.cargarChequerasActivas();
    }
    this.cargar();
    this.filtroProveedorControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.filtrarDesdeLaPrimeraPagina());
  }

  /** Chequeras activas con hojas (para autogenerar cheques del plan de la solicitud). */
  private cargarChequerasActivas() {
    this.chequeraService.onGetChequeras(0, 200).pipe(untilDestroyed(this)).subscribe(res => {
      this.chequerasActivas = (res || []).filter((c: any) => c.estado === EstadoChequera.ACTIVA && (c.hojasDisponibles || 0) > 0);
    });
  }

  /**
   * Lee los pendientes. `conservarSeleccion`: tras un rechazo del servidor se relee por si la lista estaba vieja,
   * pero sin tirar lo que el usuario armó si nada de lo elegido cambió.
   */
  cargar(conservarSeleccion = false) {
    const carga = ++this.cargaSeq;
    const elegidas = new Map<number, { monto: number; saldo: number }>();
    if (conservarSeleccion) {
      this.todas.filter(r => r._sel).forEach(r => elegidas.set(r.id, { monto: r._montoAPagar, saldo: r.saldoPendiente }));
    }
    this.isLoading = true;
    const fuente$ = this.esRrhh
      ? (this.conceptoRrhh === 'LIQUIDACION' ? this.pagarComprasService.onGetLiquidacionesPendientes()
        : this.conceptoRrhh === 'FINIQUITO' ? this.pagarComprasService.onGetFiniquitosPendientes()
        : this.pagarComprasService.onGetAguinaldosPendientes())
      : this.esVale
        ? this.pagarComprasService.onGetValesPendientes()
        : this.esGasto
          ? this.pagarComprasService.onGetGastosPendientes()
          : this.pagarComprasService.onGetPendientes();
    fuente$.pipe(untilDestroyed(this)).subscribe({
      next: res => {
        if (carga !== this.cargaSeq) return;
        this.isLoading = false;
        if (res == null) { this.pendientesNoCargados(); return; }
        this.cargaFallo = false;
        this.todas = res.map((s: any) => this.esRrhh ? this.toRowRrhh(s)
          : this.esVale ? this.toRowVale(s) : this.toRow(s));
        this.todas.forEach(r => r._sinConfirmar = this.idsSinConfirmar.has(r.id));
        this.reaplicarSeleccion(elegidas);
        this.aplicarFiltro();
        // Las filas son nuevas: sin esto quedaban las líneas, el balance y el proveedor de la selección
        // anterior, con «Confirmar» habilitado sobre notas que ya no estaban tildadas.
        const planYaGenerado = this.planGenerado;
        const chequeraDelPlan = this.planChequeraSel;
        this.recomputarSeleccion();
        // Si la selección se conservó, sus líneas de cheque siguen ahí: el plan sigue generado (si no, el botón
        // volvería a aparecer y duplicaría las líneas).
        if (this.haySeleccion && planYaGenerado) {
          this.planGenerado = true;
          this.planChequeraSel = chequeraDelPlan;
        }
        if (!this.haySeleccion) this.volverAlPrimerPaso();
      },
      error: () => {
        if (carga !== this.cargaSeq) return;
        this.isLoading = false;
        this.pendientesNoCargados();
      }
    });
  }

  /** Vuelve a tildar lo elegido solo si todo sigue igual (mismas solicitudes, mismo saldo); si no, avisa. */
  private reaplicarSeleccion(elegidas: Map<number, { monto: number; saldo: number }>) {
    if (elegidas.size === 0) return;
    const filas = this.todas.filter(r => elegidas.has(r.id));
    const sinCambios = filas.length === elegidas.size
      && filas.every(r => !r._bloqueado && r.saldoPendiente === elegidas.get(r.id).saldo);
    if (!sinCambios) {
      this.notificacion.openWarn('La lista de pendientes cambió: volvé a seleccionar lo que vas a pagar.', 6);
      return;
    }
    filas.forEach(r => { r._sel = true; r._montoAPagar = elegidas.get(r.id).monto; });
  }

  private volverAlPrimerPaso() {
    if (this.stepper && this.stepper.selectedIndex !== 0) this.stepper.selectedIndex = 0;
  }

  /**
   * La lista no cargó (también la recarga que sigue a crear un gasto o un vale): se vacía, con la
   * selección, para que no quede nada pagable sobre datos viejos (#390).
   */
  private pendientesNoCargados() {
    this.cargaFallo = true;
    this.todas = [];
    this.aplicarFiltro();
    this.recomputarSeleccion();
    this.volverAlPrimerPaso();
    this.notificacion.openWarn('No se pudieron cargar los pendientes de pago. Usá «Reintentar».', 5);
  }

  /** Fila del modo VALES: el "N°" es el id del vale y el tercero es el funcionario. */
  private toRowVale(v: any): SolicitudRow {
    const saldo = v.saldoPendiente != null ? v.saldoPendiente : (v.monto || 0);
    const nombre = v.funcionarioNombre || v.funcionario?.persona?.nombre || '—';
    return {
      id: v.id, numeroSolicitud: String(v.id),
      proveedorId: v.funcionario?.id, proveedorNombre: nombre,
      monedaId: v.moneda?.id, monedaSimbolo: v.moneda?.simbolo || '',
      monedaDenominacion: v.moneda?.denominacion || '',
      decimales: this.decimales(v.moneda), saldoPendiente: saldo,
      _sel: false, _disabled: false, _montoAPagar: saldo, _currencyOpts: this.currencyOpts(v.moneda),
      _planCheques: [],
      _descripcion: v.observacion || '',
      _categoria: v.motivoDescripcion || v.motivo?.descripcion || '',
      _esAdelanto: !!v.esAdelanto,
      // Hay vales viejos sin moneda: sin ella no se sabe en qué moneda sale la plata.
      _bloqueado: !v.moneda?.id,
      _bloqueoMotivo: !v.moneda?.id ? 'Sin moneda definida: corregilo desde RRHH' : undefined,
    };
  }

  /**
   * Fila de los modos de RRHH. El "N°" es el id del documento y el tercero es el
   * funcionario; el "periodo" ubica el documento (2026-07 en liquidacion, 2026 en aguinaldo).
   */
  private toRowRrhh(p: any): SolicitudRow {
    const saldo = p.saldoPendiente != null ? p.saldoPendiente : (p.monto || 0);
    const nombre = p.funcionarioNombre || p.funcionario?.persona?.nombre || '—';
    const sinMoneda = !p.moneda?.id;
    return {
      id: p.id, numeroSolicitud: String(p.id),
      proveedorId: p.funcionario?.id, proveedorNombre: nombre,
      monedaId: p.moneda?.id, monedaSimbolo: p.moneda?.simbolo || '',
      monedaDenominacion: p.moneda?.denominacion || '',
      decimales: this.decimales(p.moneda), saldoPendiente: saldo,
      _sel: false, _disabled: false, _montoAPagar: saldo, _currencyOpts: this.currencyOpts(p.moneda),
      _planCheques: [],
      _descripcion: p.descripcion || '',
      _categoria: p.periodo || '',
      // Sin moneda no se sabe en que moneda sale la plata; saldo 0 no tiene nada que pagar.
      // La liquidacion que aprobo el sistema el dia 1 espera la marca Revisado de RRHH.
      _bloqueado: sinMoneda || saldo <= 0 || p.requiereRevision === true,
      _bloqueoMotivo: sinMoneda
        ? 'Sin moneda: falta configurar la moneda principal'
        : (saldo <= 0 ? 'Sin saldo pendiente'
          : (p.requiereRevision === true ? 'Aprobada por el sistema: falta la marca Revisado de RRHH' : undefined)),
    };
  }

  private toRow(s: any): SolicitudRow {
    const saldo = Math.max(0, (s.montoTotal || 0) - (s.montoPagado || 0));
    // El plan de cheques de la solicitud no aplica al rol acotado, que paga en efectivo.
    const planCheques: PlanCheque[] = (this.soloCaja ? [] : (s.detalles || []))
      .filter((d: any) => (d.formaPago?.descripcion || '').toUpperCase().includes('CHEQUE'))
      .map((d: any) => ({
        valor: d.valor || 0,
        fechaPago: d.fechaPago,
        diferido: d.diferido !== false,
        nominal: d.nominal !== false,
        orden: d.orden != null ? d.orden : 0,
      }))
      .sort((a: PlanCheque, b: PlanCheque) => a.orden - b.orden);
    // En gasto, la columna Beneficiario muestra el proveedor o "—" (la descripción tiene su propia columna).
    const nombreMostrar = s.proveedor?.persona?.nombre || (this.esGasto ? '—' : '-');
    return {
      id: s.id, numeroSolicitud: s.numeroSolicitud,
      proveedorId: s.proveedor?.id, proveedorNombre: nombreMostrar,
      monedaId: s.moneda?.id, monedaSimbolo: s.moneda?.simbolo || '', monedaDenominacion: s.moneda?.denominacion || '',
      decimales: this.decimales(s.moneda), saldoPendiente: saldo,
      _sel: false, _disabled: false, _montoAPagar: saldo, _currencyOpts: this.currencyOpts(s.moneda),
      _planCheques: planCheques, _descripcion: s.observaciones, _categoria: s.tipoGasto?.descripcion || '',
      // Solo una compra todavía sin pagos se devuelve; la regla la vuelve a chequear el central.
      // Devolver a compras es decisión de tesorería: el rol acotado no la toma.
      _devolvible: !this.esGasto && s.estado === 'SOLICITADO' && !this.soloCaja,
      // Solo un gasto sin pagos se cancela; el central vuelve a chequear pagos, rol y caja.
      _cancelable: this.esGasto && this.puedeGestionar && s.estado !== 'PARCIAL' && !(Number(s.montoPagado) > 0),
    };
  }

  private decimales(moneda: any): number {
    return this.monedaService.decimalesDeMoneda(moneda);
  }

  private currencyOpts(moneda: any): any {
    return this.monedaService.currencyOptionsMontoPositivo(moneda, { allowZero: false });
  }

  /** Cambio de un filtro: la página actual puede quedar fuera del resultado. La carga y las recargas usan aplicarFiltro() y conservan la página. */
  filtrarDesdeLaPrimeraPagina() {
    this.aplicarFiltro();
    this.dataSource.paginator?.firstPage();
  }

  aplicarFiltro() {
    if (this.esVale) {
      const fid = (this.filtroIdControl.value || '').trim();
      const ffun = (this.filtroProveedorControl.value || '').toUpperCase().trim();
      const fmot = (this.filtroCategoriaControl.value || '').toUpperCase().trim();
      this.dataSource.data = this.todas.filter(r =>
        (!fid || String(r.id).includes(fid)) &&
        (!ffun || (r.proveedorNombre || '').toUpperCase().includes(ffun)) &&
        (!fmot || (r._categoria || '').toUpperCase().includes(fmot))
      );
      return;
    }
    if (this.esRrhh) {
      const fid = (this.filtroIdControl.value || '').trim();
      const ffun = (this.filtroProveedorControl.value || '').toUpperCase().trim();
      this.dataSource.data = this.todas.filter(r =>
        (!fid || String(r.id).includes(fid)) &&
        (!ffun || (r.proveedorNombre || '').toUpperCase().includes(ffun))
      );
      return;
    }
    if (this.esGasto) {
      const fid = (this.filtroIdControl.value || '').trim();
      const fcat = (this.filtroCategoriaControl.value || '').toUpperCase().trim();
      const fprov = (this.filtroProveedorControl.value || '').toUpperCase().trim();
      const fdesc = (this.filtroDescripcionControl.value || '').toUpperCase().trim();
      this.dataSource.data = this.todas.filter(r =>
        (!fid || String(r.id).includes(fid)) &&
        (!fcat || (r._categoria || '').toUpperCase().includes(fcat)) &&
        (!fprov || (r.proveedorNombre || '').toUpperCase().includes(fprov)) &&
        (!fdesc || (r._descripcion || '').toUpperCase().includes(fdesc))
      );
      return;
    }
    const t = (this.filtroProveedorControl.value || '').toUpperCase().trim();
    this.dataSource.data = t ? this.todas.filter(r => r.proveedorNombre.toUpperCase().includes(t)) : this.todas;
  }

  /** Moneda de un gasto o vale nuevo: la de la empresa (la principal); sin ella, el guaraní o la primera. */
  private monedaPorDefecto(lista: any[]): any {
    return lista.find((m: any) => m.principal)
      || lista.find((m: any) => (m.denominacion || '').toUpperCase().includes('GUARANI'))
      || lista[0];
  }

  // ── Alta de gasto (vista de form; oculta el stepper) ──
  abrirNuevoGasto() {
    if (!this.ngMonedaControl.value && this.monedaList.length) {
      const gs = this.monedaPorDefecto(this.monedaList);
      this.ngMonedaControl.setValue(gs);
      this.onNuevoGastoMonedaChange();
    }
    this.vistaNuevoGasto = true;
  }

  cerrarNuevoGasto() { this.vistaNuevoGasto = false; }

  onNuevoGastoMonedaChange() {
    this.nuevoGastoCurrencyOpts = this.currencyOpts(this.ngMonedaControl.value);
  }

  crearGasto() {
    const cat: any = this.ngTipoGastoControl.value;
    if (!cat?.id) {
      this.notificacion.openAlgoSalioMal('La categoría es obligatoria');
      return;
    }
    const moneda: any = this.ngMonedaControl.value;
    const monto = this.ngMontoControl.value;
    const desc = (this.ngDescripcionControl.value || '').trim();
    if (!moneda || !monto || monto <= 0 || !desc) {
      this.notificacion.openAlgoSalioMal('Completá descripción, monto y moneda del gasto');
      return;
    }
    const ben: any = this.ngBeneficiarioControl.value;
    const input: GastoParaPagoInput = {
      tipoGastoId: cat.id,
      descripcion: desc,
      monedaId: moneda.id,
      monto,
      beneficiarioProveedorId: ben?.id ?? undefined,
      fechaVencimiento: this.ngVencimientoControl.value ? dateToString(this.ngVencimientoControl.value) : undefined,
      responsableId: this.ngResponsableControl.value?.id ?? undefined,
    };
    // Una clave por cada «Crear». El input se guarda con ella, para poder reenviarlo idéntico.
    this.enviarAlta({
      que: 'gasto', input, clave: nuevaClaveIdempotencia(), resumen: `gasto «${desc}» por ${monto}`,
      // La lista vuelve filtrada por la descripción enviada: si el gasto se creó, es el que aparece.
      filtrar: () => this.filtroDescripcionControl.setValue(desc, { emitEvent: false }),
      quitarFiltro: () => this.filtroDescripcionControl.setValue('', { emitEvent: false }),
    }, false);
  }

  // ── Alta de vale (misma vista que el alta de gasto; oculta el stepper) ──
  abrirNuevoVale() {
    if (!this.ngMonedaControl.value && this.monedaList.length) {
      const gs = this.monedaPorDefecto(this.monedaList);
      this.ngMonedaControl.setValue(gs);
      this.onNuevoGastoMonedaChange();
    }
    this.vistaNuevoGasto = true;
  }

  crearVale() {
    const funcionario: any = this.nvFuncionarioControl.value;
    if (!funcionario?.id) {
      this.notificacion.openAlgoSalioMal('Seleccioná el funcionario');
      return;
    }
    const moneda: any = this.ngMonedaControl.value;
    const monto = this.nvMontoControl.value;
    if (!moneda || !monto || monto <= 0) {
      this.notificacion.openAlgoSalioMal('Completá el monto y la moneda del vale');
      return;
    }
    const input: ValeParaPagoInput = {
      funcionarioId: funcionario.id,
      motivoId: this.nvMotivoControl.value?.id || undefined,
      monedaId: moneda.id,
      monto,
      esAdelanto: !!this.nvEsAdelantoControl.value,
      observacion: (this.nvObservacionControl.value || '').trim() || undefined,
    };
    const nombre = this.displayFuncionario(funcionario);
    this.enviarAlta({
      que: 'vale', input, clave: nuevaClaveIdempotencia(), resumen: `vale de ${nombre} por ${monto}`,
      // La lista vuelve filtrada por el funcionario: si el vale se creó, es el que aparece.
      filtrar: () => this.filtroProveedorControl.setValue(nombre, { emitEvent: false }),
      quitarFiltro: () => this.filtroProveedorControl.setValue('', { emitEvent: false }),
    }, false);
  }

  /**
   * Reenvía el alta que quedó sin respuesta, idéntica y con su misma clave: si el central ya la había creado
   * devuelve ese gasto o vale, y si no, lo crea ahora. Nunca dos.
   */
  reenviarAlta() {
    if (!this.altaPendiente || this.creandoGasto) return;
    this.enviarAlta(this.altaPendiente, true);
  }

  private enviarAlta(alta: AltaPendiente, esReenvio: boolean) {
    this.creandoGasto = true;
    // Mientras se envía no se cierra (ni Esc ni clic afuera): el pedido seguiría en el central y se perdería
    // su clave. Al terminar vuelve a como lo dejaron los pagos.
    this.dialogRef.disableClose = true;
    const soltarCierre = () => this.dialogRef.disableClose = this.huboSinConfirmar;
    const opciones = { esReenvio, sinClave: () => this.centralSinClave = true };
    const pedido = alta.que === 'gasto'
      ? this.pagarComprasService.onCrearGasto(alta.input as GastoParaPagoInput, alta.clave, opciones)
      : this.pagarComprasService.onCrearVale(alta.input as ValeParaPagoInput, alta.clave, opciones);
    pedido.pipe(untilDestroyed(this)).subscribe({
      next: () => {
        this.creandoGasto = false;
        soltarCierre();
        this.descartarAltaPendiente();
        // El filtro se había puesto para buscar el alta sin confirmar: ya no hace falta.
        if (esReenvio) alta.quitarFiltro();
        if (alta.que === 'gasto') {
          this.notificacion.openSucess('Gasto creado');
          this.ngTipoGastoControl.reset(); this.ngDescripcionControl.reset('');
          this.ngMontoControl.reset(); this.ngBeneficiarioControl.reset(); this.ngVencimientoControl.reset(); this.ngResponsableControl.reset();
        } else {
          this.notificacion.openSucess('Vale registrado (pendiente de pago)');
          this.nvFuncionarioControl.reset(); this.nvMotivoControl.reset();
          this.nvMontoControl.reset(); this.nvObservacionControl.reset('');
          this.nvEsAdelantoControl.setValue(true);
        }
        this.vistaNuevoGasto = false;   // volver al stepper con la tabla actualizada
        this.cargar();
      },
      error: (err) => {
        this.creandoGasto = false;
        soltarCierre();
        if (erroresDeRechazo(err)) {
          if (esReenvio) {
            // Rechazo al reintentar: no hay más reintento seguro, y si el primer envío había entrado, cargarlo
            // de nuevo lo duplicaría. Queda el aviso de revisar la lista; el formulario sigue bloqueado hasta
            // «Entendido».
            this.notificacion.openWarn(centralNoConoceLaClave(err)
              ? 'El servidor ya no reconoce este reintento. Revisá la lista antes de cargarlo de nuevo.'
              : `${err?.message || 'El servidor rechazó el reintento'}. Revisá la lista antes de cargarlo de nuevo.`, 10);
            this.altaPendiente = null;
            this.hayAltaPendiente = false;
            return;
          }
          // No se creó nada: queda el formulario para corregir.
          this.descartarAltaPendiente();
          this.notificacion.openAlgoSalioMal(err?.message || (alta.que === 'gasto' ? 'Error al crear el gasto' : 'Error al registrar el vale'));
          return;
        }
        // Contra un central que no conoce la clave no hay reintento seguro: solo el aviso, como antes.
        this.altaPendiente = this.centralSinClave ? null : alta;
        this.hayAltaPendiente = this.altaPendiente != null;
        this.altaSinRespuesta(err, alta.resumen, alta.que, esReenvio);
        alta.filtrar();
      }
    });
  }

  /** Saca el aviso del alta sin confirmar y su pedido: desde acá, un alta nueva sale con otra clave. */
  descartarAltaPendiente() {
    this.altaSinConfirmar = null;
    this.altaPendiente = null;
    this.hayAltaPendiente = false;
  }

  /**
   * El alta pudo haberse creado. Se vuelve a la lista y se relee para verlo; el formulario **no** se limpia: si
   * no figura, se puede enviar de nuevo sin retipear.
   */
  private altaSinRespuesta(err: any, resumen: string, que: 'gasto' | 'vale', esReenvio = false) {
    this.altaSinConfirmar = resumen;
    if (!esTimeoutDeLink(err) || esReenvio) {
      this.notificacion.openWarn(this.hayAltaPendiente
        ? `No se pudo confirmar si el ${que} se creó: podés reintentar sin riesgo de crearlo dos veces.`
        : `No se pudo confirmar si el ${que} se creó: revisá la lista antes de cargarlo de nuevo.`, 8);
    }
    this.vistaNuevoGasto = false;
    this.cargar();
  }

  // ── Devolver a compras: tesorería no cancela, devuelve lo que no va a pagar con un motivo ──
  onDevolver(row: SolicitudRow) {
    if (!row._devolvible || row._sel) return;
    const data: MotivoDialogData = {
      titulo: `Devolver ${row.numeroSolicitud} a compras`,
      mensaje: `¿Por qué no se paga la solicitud de ${row.proveedorNombre}?`,
      detalle: 'Sale de esta lista y vuelve a compras como borrador, para que la corrija o la cancele.',
      botonConfirmar: 'Devolver a compras',
    };
    this.dialog.open(MotivoDialogComponent, { data }).afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((motivo: string | null) => {
        if (!motivo) return;
        this.pagarComprasService.onDevolverSolicitud(row.id, motivo).pipe(untilDestroyed(this)).subscribe({
          next: () => {
            this.notificacion.openSucess(`Solicitud ${row.numeroSolicitud} devuelta a compras`);
            // La fila no estaba tildada (el botón se deshabilita), así que la selección no cambia.
            this.todas = this.todas.filter(r => r.id !== row.id);
            this.aplicarFiltro();
          },
          error: (err) => {
            // Rechazo: el motivo del servidor (si ya estaba devuelta, la lista estaba vieja). Sin respuesta:
            // pudo haberse devuelto. En los dos casos la lista se relee; el corte por tiempo ya lo avisó el link.
            if (erroresDeRechazo(err)) {
              this.notificacion.openAlgoSalioMal(err?.message || 'No se pudo devolver la solicitud');
            } else if (!esTimeoutDeLink(err)) {
              this.notificacion.openWarn(`No se pudo confirmar si ${row.numeroSolicitud} se devolvió a compras: se vuelve a leer la lista.`, 6);
            }
            this.cargar(true);
          },
        });
      });
  }

  // ── Cancelar un gasto que ya no corresponde (#599): sin pagos, con motivo ──
  onCancelarGasto(row: SolicitudRow) {
    if (!row._cancelable || row._sel || row._cancelando) return;
    const data: MotivoDialogData = {
      titulo: `Cancelar el gasto #${row.id}`,
      mensaje: `¿Por qué ya no corresponde pagar ${row._categoria || 'este gasto'}?`,
      detalle: 'Sale de esta lista y queda cancelado. Si vino de una solicitud de gasto, esa solicitud queda rechazada.',
      botonConfirmar: 'Cancelar gasto',
    };
    this.dialog.open(MotivoDialogComponent, { data }).afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((motivo: string | null) => {
        if (!motivo) return;
        row._cancelando = true;
        this.pagarComprasService.onCancelarGasto(row.id, motivo).pipe(untilDestroyed(this)).subscribe({
          next: () => {
            this.notificacion.openSucess(`Gasto #${row.id} cancelado`);
            this.todas = this.todas.filter(r => r.id !== row.id);
            this.aplicarFiltro();
          },
          error: (err) => {
            row._cancelando = false;
            // Rechazo: el motivo del servidor (con pagos, sin rol, ya cancelado). Sin respuesta: pudo haberse
            // cancelado. En los dos casos la lista se relee.
            if (erroresDeRechazo(err)) {
              this.notificacion.openAlgoSalioMal(err?.message || 'No se pudo cancelar el gasto');
            } else if (!esTimeoutDeLink(err)) {
              this.notificacion.openWarn(`No se pudo confirmar si el gasto #${row.id} se canceló: se vuelve a leer la lista.`, 6);
            }
            this.cargar(true);
          },
        });
      });
  }

  // ── Paso 1: selección (mismo proveedor + misma moneda) ──
  onToggle(row: SolicitudRow) {
    if (row._disabled || row._bloqueado) return;
    const nuevo = !row._sel;
    // Los modos de RRHH pagan de a uno: tildar una fila destilda cualquier otra.
    if (this.seleccionSimple && nuevo) this.todas.forEach(r => r._sel = false);
    row._sel = nuevo;
    this.recomputarSeleccion();
  }

  private recomputarSeleccion() {
    const sel = this.todas.filter(r => r._sel);
    if (sel.length === 0) {
      this.proveedorSel = null; this.proveedorNombreSel = ''; this.monedaDeuda = null;
      this.todas.forEach(r => r._disabled = !!r._bloqueado);
      this.lineas = []; this._draftInit = false;
    } else {
      const primero = sel[0];
      this.proveedorSel = primero.proveedorId;
      this.proveedorNombreSel = primero.proveedorNombre;
      this.monedaDeuda = this.monedaList.find(m => m.id === primero.monedaId) || null;
      // Compras: mismo proveedor + misma moneda. Gastos y vales: solo misma moneda
      // (el beneficiario/funcionario puede variar o faltar).
      this.todas.forEach(r => r._disabled = r._bloqueado || !r._sel && ((this.esGasto || this.esVale || this.esRrhh)
        ? r.monedaId !== primero.monedaId
        : (r.proveedorId !== primero.proveedorId || r.monedaId !== primero.monedaId)));
      if (this.monedaDeuda) this.getRateGs(this.monedaDeuda).pipe(untilDestroyed(this)).subscribe(); // warm cache
      if (!this._draftInit) { this.nuevoDraft(); this._draftInit = true; }
    }
    this.haySeleccion = sel.length > 0;
    this.totalDeuda = sel.reduce((s, r) => s + (r._montoAPagar || 0), 0);
    this.recalcularTotalesNotas();
    this.recalcularPago();
    if (this._draftInit) this.refrescarMontoDraft();
    this.recomputarPlan(sel);
  }

  /** Junta los cheques planificados de las solicitudes seleccionadas y prepara el panel de plan. */
  private recomputarPlan(sel: SolicitudRow[]) {
    this.planCheques = sel.flatMap(r => r._planCheques || []);
    this.planTotal = this.round(this.planCheques.reduce((s, c) => s + (c.valor || 0), 0), this.monedaDeuda);
    this.tienePlanCheques = this.planCheques.length > 0;
    this.planGenerado = false;
    // Chequeras candidatas: activas, en la moneda de la deuda, con hojas suficientes para los N cheques.
    const n = this.planCheques.length;
    const candidatas = this.chequerasActivas.filter(c =>
      (c.cuentaBancaria?.moneda?.id === this.monedaDeuda?.id) && (c.hojasDisponibles || 0) >= n);
    this.planChequeraSel = candidatas[0] || null;
  }

  /** Genera una línea de pago CHEQUE por cada cheque del plan, usando la chequera elegida (próximos números libres). */
  generarChequesDelPlan() {
    if (!this.planChequeraSel || this.planCheques.length === 0) return;
    const ch = this.planChequeraSel;
    const cuenta = this.cuentaList.find(c => c.id === ch.cuentaBancaria?.id)
      || (ch.cuentaBancaria as any);
    const sig = Number(ch.siguienteNumero) || 0;
    this.planCheques.forEach((pc, i) => {
      this.lineas.push({
        fuente: 'CHEQUE', cuenta, moneda: this.monedaDeuda!,
        monto: pc.valor, cotizacion: 1, necesitaCotizacion: false, convertido: pc.valor,
        _currencyOpts: this.currencyOpts(this.monedaDeuda),
        esCheque: true, chequeRef: this.chequeRefSeq++, chequeraId: ch.id,
        diferido: pc.diferido, nominal: pc.nominal,
        beneficiario: this.proveedorNombreSel,
        fechaEmision: dateToString(new Date()),
        // stringToLocalDate evita el corrimiento de un día (new Date('yyyy-MM-dd') = medianoche UTC).
        fechaPago: pc.fechaPago ? dateToString(stringToLocalDate(pc.fechaPago)) : dateToString(new Date()),
        _numeroCheque: sig + i, _chequeraNombre: ch.nombre,
      });
    });
    // Los Nº de arriba son la proyección; el central los reemplaza salteando los inutilizados (desk #720).
    this.renumerarChequesProyectados(ch.id);
    this.planGenerado = true;
    this.recalcularPago();
    this.notificacion.openSucess(`${this.planCheques.length} cheque(s) generados del plan`);
  }

  onMontoNotaChange() {
    this.totalDeuda = this.todas.filter(r => r._sel).reduce((s, r) => s + (r._montoAPagar || 0), 0);
    this.recalcularTotalesNotas();
    this.recalcularPago();
  }

  /** Totales de las notas seleccionadas: cantidad + total en moneda de la deuda + total en principal. */
  private recalcularTotalesNotas() {
    this.cantidadNotas = this.todas.filter(r => r._sel).length;
    this.mostrarPrincipal = !!(this.monedaDeuda && this.monedaPrincipal && this.monedaDeuda.id !== this.monedaPrincipal.id);
    if (!this.mostrarPrincipal) { this.totalDeudaPrincipal = this.totalDeuda; return; }
    this.getRateGs(this.monedaDeuda!).pipe(untilDestroyed(this)).subscribe(r => {
      this.totalDeudaPrincipal = this.round(this.totalDeuda * (r || 1), this.monedaPrincipal);
    });
  }

  // ── Paso 2: formas de pago (form draft siempre visible + lista) ──

  /** Crea un draft nuevo (efectivo caja mayor, moneda de la deuda, restante prefijado). */
  private nuevoDraft() {
    const moneda = this.monedaDeuda;
    const restante = Math.max(0, this.round(this.totalDeuda - this.totalPago, moneda));
    this.draft = {
      fuente: 'CAJA_MAYOR', cuenta: undefined, moneda: moneda,
      monto: restante > 0 ? restante : 0,
      cotizacion: 1, necesitaCotizacion: false, convertido: 0,
      _currencyOpts: this.currencyOpts(moneda),
    };
    this.editIndex = -1;
    this.actualizarLinea(this.draft);
  }

  /** Actualiza el monto del draft al restante (cuando cambia la deuda y no se está editando). */
  private refrescarMontoDraft() {
    if (this.editIndex >= 0 || !this.draft) return;
    const restante = Math.max(0, this.round(this.totalDeuda - this.totalPago, this.draft.moneda));
    this.draft.monto = restante > 0 ? restante : 0;
    this.recalcularDraft();
  }

  /** Confirma el draft: lo agrega a la lista (o reemplaza si se estaba editando) y resetea. */
  agregarDraft() {
    if (this.chequeActivo && this.draft.fuente === 'CUENTA_BANCARIA') { this.agregarCheques(); return; }
    if (!this.draftValido) return;
    const linea: PagoLinea = { ...this.draft };
    if (this.editIndex >= 0) this.lineas[this.editIndex] = linea;
    else this.lineas.push(linea);
    this.recalcularPago();
    this.nuevoDraft();
  }

  /** Genera N líneas CHEQUE (cuotas) encadenadas por intervalo de días desde la fecha de pago. */
  private agregarCheques() {
    if (!this.chequeraSel || !this.draft.monto || this.draft.monto <= 0) return;
    const sig = Number(this.chequeraSel.siguienteNumero) || 0;
    // La regla de las cuotas es la misma que la de Emitir cheque (desk #708): vive en cheque-cuotas.
    const plan = armarCuotas(this.draft.monto, this.chequeCuotas, this.chequeFechaPago, this.chequeIntervalo,
      this.decimales(this.draft.moneda));
    for (const { indice: i, monto, fechaPago: fecha } of plan) {
      this.lineas.push({
        fuente: 'CHEQUE', cuenta: this.draft.cuenta, moneda: this.draft.moneda,
        monto, cotizacion: this.draft.cotizacion, necesitaCotizacion: this.draft.necesitaCotizacion, convertido: 0,
        _currencyOpts: this.currencyOpts(this.draft.moneda),
        esCheque: true, chequeRef: this.chequeRefSeq++, chequeraId: this.chequeraSel.id,
        diferido: this.chequeDiferido, nominal: this.chequeNominal,
        beneficiario: this.chequeBeneficiario || this.proveedorNombreSel,
        fechaEmision: dateToString(this.chequeFechaEmision),
        fechaPago: dateToString(fecha),
        _numeroCheque: sig + i, _chequeraNombre: this.chequeraSel.nombre,
      });
    }
    this.recalcularPago();
    this.renumerarChequesProyectados(this.chequeraSel.id);
    this.chequeActivo = false; this.chequeCuotas = 1;
    this.nuevoDraft();
  }

  /**
   * El Nº que se muestra de cada cheque del plan sale del central, que saltea los números inutilizados (central #603):
   * antes se proyectaba siguiente, siguiente+1… Es solo informativo; el número lo asigna el central al emitir.
   */
  private renumerarChequesProyectados(chequeraId: number) {
    const lineas = this.lineas.filter(l => l.esCheque && l.chequeraId === chequeraId);
    if (!lineas.length) return;
    this.numeracionChequera.onGetProximos(chequeraId, lineas.length).pipe(untilDestroyed(this)).subscribe(nums => {
      if (!nums) return;
      lineas.forEach((l, i) => { if (nums[i] != null) l._numeroCheque = nums[i]; });
    });
  }

  private addDias(base: Date, dias: number): Date {
    const d = new Date(base); d.setDate(d.getDate() + dias); return d;
  }

  /** Carga una línea de la lista de vuelta al draft para editarla. */
  editarLinea(i: number) {
    this.draft = { ...this.lineas[i] };
    this.draft._currencyOpts = this.currencyOpts(this.draft.moneda);
    this.editIndex = i;
    this.recalcularDraft();
  }

  quitarLinea(i: number) {
    this.lineas.splice(i, 1);
    if (this.editIndex === i) this.nuevoDraft();
    else if (this.editIndex > i) this.editIndex--;
    this.recalcularPago();
    this.refrescarMontoDraft();
  }

  cancelarEdicion() { this.nuevoDraft(); }

  onFuenteChange(l: PagoLinea) {
    if (l.fuente === 'CAJA_MAYOR') { l.cuenta = undefined; l.moneda = this.monedaDeuda; }
    else { l.moneda = l.cuenta ? this.resolverMoneda(l.cuenta.moneda) : undefined; }
    // Cheque solo aplica a cuenta bancaria; resetear al cambiar de fuente.
    this.chequeActivo = false; this.puedeCheque = false; this.chequerasCuenta = []; this.chequeraSel = null;
    if (l.fuente === 'CUENTA_BANCARIA' && l.cuenta) this.cargarChequeras(l.cuenta);
    this.actualizarLinea(l, true);
  }

  onCuentaChange(l: PagoLinea) {
    l.moneda = this.resolverMoneda(l.cuenta?.moneda);
    this.cargarChequeras(l.cuenta);
    this.actualizarLinea(l, true);
  }

  /** Carga las chequeras activas de la cuenta y habilita la opción de pagar con cheque si hay hojas. */
  private cargarChequeras(cuenta: any) {
    this.chequeActivo = false; this.puedeCheque = false; this.chequerasCuenta = []; this.chequeraSel = null;
    if (!cuenta?.id) return;
    const sinChequeras = 'No se pudieron cargar las chequeras de la cuenta: no se ofrece pagar con cheque.';
    this.pagarComprasService.onGetChequerasPorCuenta(cuenta.id).pipe(untilDestroyed(this)).subscribe({
      next: res => {
        if (res == null) { this.notificacion.openWarn(sinChequeras, 5); return; }
        this.chequerasCuenta = res.filter((c: any) => (c.hojasDisponibles || 0) > 0);
        this.puedeCheque = this.chequerasCuenta.length > 0;
        if (this.puedeCheque) {
          this.chequeraSel = this.chequerasCuenta[0];
          if (!this.chequeBeneficiario) this.chequeBeneficiario = this.proveedorNombreSel;
        }
      },
      error: () => this.notificacion.openWarn(sinChequeras, 5)
    });
  }

  onToggleCheque() {
    this.chequeActivo = !this.chequeActivo && this.puedeCheque;
    if (this.chequeActivo && !this.chequeBeneficiario) this.chequeBeneficiario = this.proveedorNombreSel;
    this.recalcularCheque();
  }

  recalcularCheque() {
    this.chequeValido = this.chequeActivo && !!this.chequeraSel && (this.draft?.monto || 0) > 0
      && !!this.chequeFechaPago && (this.chequeCuotas <= 1 || !!this.chequeIntervalo)
      && this.chequeCuotas <= (this.chequeraSel?.hojasDisponibles || 0);
  }

  onMonedaLineaChange(l: PagoLinea) { l._cotizManual = false; this.actualizarLinea(l, true); }
  onMontoLineaChange() { this.recalcularDraft(); this.recalcularCheque(); }
  onCotizacionChange(l: PagoLinea) { l._cotizManual = true; this.recalcularDraft(); }

  /**
   * Recalcula formato + si el draft necesita cotización, y la precarga (compra mercado).
   * Si preservarConvertido: mantiene el valor en la moneda de la deuda y recomputa el monto con la nueva cotización.
   */
  private actualizarLinea(l: PagoLinea, preservarConvertido = false) {
    const objetivo = l.convertido;   // valor en moneda de la deuda antes del cambio de moneda
    l._currencyOpts = this.currencyOpts(l.moneda);
    l.necesitaCotizacion = !!(l.moneda && this.monedaDeuda && l.moneda.id !== this.monedaDeuda.id);
    if (!l.necesitaCotizacion) {
      l.cotizacion = 1;
      if (preservarConvertido && objetivo > 0) l.monto = this.round(objetivo, l.moneda);
      this.recalcularDraft();
      return;
    }
    // Cotización = cuántas unidades de la moneda de la deuda equivale 1 de la moneda de la línea (pivote Gs).
    const ml = l.moneda!, md = this.monedaDeuda!;
    this.getRateGs(ml).pipe(untilDestroyed(this)).subscribe(rL => {
      this.getRateGs(md).pipe(untilDestroyed(this)).subscribe(rD => {
        if (!l._cotizManual && rL != null && rD != null && rD > 0) {
          l.cotizacion = this.round(rL / rD, null, 6);
        }
        if (preservarConvertido && objetivo > 0 && l.cotizacion > 0) {
          l.monto = this.round(objetivo / l.cotizacion, l.moneda);
        }
        this.recalcularDraft();
      });
    });
    this.recalcularDraft();
  }

  /** Recalcula el convertido del draft y su validez. */
  private recalcularDraft() {
    const d = this.draft;
    if (!d) { this.draftValido = false; return; }
    d.convertido = this.round((d.monto || 0) * (d.cotizacion || 0), this.monedaDeuda);
    this.draftValido = !!d.moneda
      && !(d.fuente === 'CUENTA_BANCARIA' && !d.cuenta)
      && (d.monto || 0) > 0
      && !(d.necesitaCotizacion && (!d.cotizacion || d.cotizacion <= 0));
  }

  /** Tasa a Guaraní de una moneda (valorEnGsCompraMercado). Principal = 1. Cachea el resultado. */
  private getRateGs(moneda: Moneda): Observable<number | null> {
    if ((moneda as any).principal) return of(1);
    if (this.rateGs[moneda.id] != null) return of(this.rateGs[moneda.id]);
    return this.cambioService.getUltimoCambioPorMonedaId(moneda.id).pipe(map((c: any) => {
      const t = c?.valorEnGsCompraMercado ?? c?.valorEnGsVentaMercado ?? c?.valorEnGs ?? null;
      if (t && t > 0) this.rateGs[moneda.id] = t;
      return t && t > 0 ? t : null;
    }));
  }

  private resolverMoneda(m: any): Moneda | undefined {
    if (!m) return undefined;
    return this.monedaList.find(x => x.id === m.id) || m;
  }

  private recalcularPago() {
    let total = 0;
    let granularidad = 0; // suma de cotizaciones de líneas extranjeras = residuo Fx máximo inevitable
    for (const l of this.lineas) {
      l.convertido = this.round((l.monto || 0) * (l.cotizacion || 0), this.monedaDeuda);
      total += l.convertido;
      if (l.necesitaCotizacion) granularidad += (l.cotizacion || 0);
    }
    this.totalPago = this.round(total, this.monedaDeuda);
    this.faltantePago = this.round(this.totalDeuda - this.totalPago, this.monedaDeuda);
    this.chequesList = this.lineas.filter(l => l.esCheque);
    this.hayCheques = this.chequesList.length > 0;

    const absFalt = Math.abs(this.faltantePago);
    const tol = this.tolerancia();
    // Solo se ofrece ajuste para diferencias pequeñas (redondeo Fx), no para errores de carga.
    const maxAjuste = Math.max(granularidad, this.totalDeuda * 0.005);
    // Compras admite un descuento comercial sin tope (el central lo acota al saldo). El rol acotado de caja no
    // registra ajustes: el central le rechaza toda línea que no sea efectivo. En RRHH, quien paga acotado (sin
    // RRHH PAGAR) solo redondea en guaraníes hasta el tope que exige el central.
    const descuentoLibre = this.faltantePago > 0 && !this.esGasto && !this.esVale && !this.esRrhh;
    const redondeoAcotado = this.esRrhh && this.pagaAcotadoRrhh;
    this.ajusteDisponible = this.lineas.length > 0 && absFalt > tol && (redondeoAcotado
      ? !!this.monedaDeuda?.principal && absFalt <= TOPE_REDONDEO_RRHH_ACOTADO
      : !this.soloCaja && (absFalt <= maxAjuste || descuentoLibre));
    if (this.ajusteDisponible) {
      this.ajusteMonto = absFalt;
      // El tipo sale del signo: la combinación opuesta arma líneas que el central rechaza por inconsistentes.
      this.ajusteTipo = this.faltantePago > 0 ? 'DESCUENTO' : 'AUMENTO';
      this.ajustePct = this.totalDeuda > 0 ? absFalt / this.totalDeuda * 100 : 0;
      this.ajusteSobreTope = !redondeoAcotado && absFalt > maxAjuste;
    } else {
      this.ajusteAplicado = false;
      this.ajusteMonto = 0;
      this.ajusteSobreTope = false;
    }

    this.balanceOk = this.todas.some(r => r._sel)
      && this.lineas.length > 0
      && (absFalt <= tol || this.ajusteAplicado);
  }

  toggleAjuste() { this.ajusteAplicado = !this.ajusteAplicado; this.recalcularPago(); }

  private tolerancia(): number {
    // Tolerancia ESTRICTA (antes escalaba con nº de líneas, dejando faltantes silenciosos):
    // Gs (sin decimales) < 1 unidad; con decimales, 0.05. El reparto exacto lo garantiza el true-up de distribuirFifo.
    return this.decimales(this.monedaDeuda) > 0 ? 0.05 : 0.5;
  }

  private round(valor: number, moneda: any, decOverride?: number): number {
    const dec = decOverride != null ? decOverride : this.decimales(moneda);
    const f = Math.pow(10, dec);
    // Mitad lejos del cero: Math.round(-0.5) da -0 y un pago que excede la deuda por medio guaraní
    // se veía como balance exacto; el central lo rechazaba después sin que el diálogo avisara.
    const v = valor || 0;
    return Math.sign(v) * Math.round(Math.abs(v) * f) / f || 0;
  }

  // ── Confirmar ──
  onSave(descuentoConfirmado = false) {
    if (this.hayPendiente) return this.err('Hay un pago sin confirmar: reenviálo o descartálo antes de pagar otro');
    const sel = this.todas.filter(r => r._sel);
    if (sel.length === 0) return this.err('Seleccione al menos una nota a pagar');
    if (this.lineas.length === 0) return this.err('Agregue al menos una forma de pago');
    for (const l of this.lineas) {
      if (!l.moneda) return this.err('Cada forma de pago debe tener moneda');
      if (l.fuente === 'CUENTA_BANCARIA' && !l.cuenta) return this.err('Seleccione la cuenta bancaria');
      if (!l.monto || l.monto <= 0) return this.err('Cada forma de pago debe tener un monto válido');
      if (l.necesitaCotizacion && (!l.cotizacion || l.cotizacion <= 0)) return this.err('Falta la cotización de una forma de pago');
    }
    if (!this.balanceOk) return this.err('El total de las formas de pago debe igualar el total a pagar');
    // Un descuento que no es redondeo salda deuda sin mover plata: un monto mal tipeado la cerraría.
    if (this.ajusteAplicado && this.ajusteSobreTope && !descuentoConfirmado) {
      const simbolo = this.monedaDeuda?.simbolo || '';
      const fmt = (v: number) => v.toLocaleString('es-PY', { maximumFractionDigits: this.decimales(this.monedaDeuda) });
      this.dialogosService.confirm(
        'Confirmar descuento',
        `Se registra un descuento de ${simbolo} ${fmt(this.ajusteMonto)} `
          + `(${this.ajustePct.toLocaleString('es-PY', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} % de la deuda). `
          + `Se pagan ${simbolo} ${fmt(this.totalPago)} y la deuda de ${simbolo} ${fmt(this.totalDeuda)} queda saldada.`,
        null, null, true, 'Sí, registrar descuento', 'No'
      ).pipe(untilDestroyed(this)).subscribe(res => { if (res === true) this.onSave(true); });
      return;
    }

    const pagos = this.distribuirFifo(sel);
    // Compras y gastos llevan clave de idempotencia: una por cada «Confirmar». El pedido se copia junto con ella
    // para poder reenviarlo idéntico si queda sin respuesta.
    const pedido: PedidoDePago | null = (this.esRrhh || this.esVale)
      ? null
      : { clave: nuevaClaveIdempotencia(), pagos: JSON.parse(JSON.stringify(pagos)) };
    this.isSaving = true;
    // Esc o un clic afuera en pleno guardado cerrarían sin ver la respuesta (el pedido sigue su curso en el central).
    this.dialogRef.disableClose = true;
    // El modo VALES paga por valeId: el backend resuelve/crea la obligación de pago de cada vale
    // (los vales que vienen del mobile nacen sin ella) y delega en el mismo motor de pago.
    const pago$ = this.esRrhh
      ? this.pagarComprasService.onPagarRrhhMixto(
          pagos.map(p => ({
            concepto: this.conceptoRrhh!, documentoId: p.solicitudId, lineas: p.lineas,
          } as PagoRrhhConLineas)))
      : this.esVale
        ? this.pagarComprasService.onPagarValesMixto(
            pagos.map(p => ({ valeId: p.solicitudId, lineas: p.lineas } as ValeConLineas)))
        : this.pagarComprasService.onPagarMixto(pedido.pagos, pedido.clave);
    pago$.pipe(untilDestroyed(this)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res != null) {
          this.notificacion.openSucess('Pago registrado correctamente');
          this.dialogRef.close(res);
        } else {
          // Ni error ni resultado: no se sabe si se registró.
          this.pagoSinRespuesta(sel, true, pedido);
        }
      },
      error: err => {
        this.isSaving = false;
        const rechazo = erroresDeRechazo(err);
        if (rechazo) {
          // El servidor dijo que no y no registró nada. Se relee por si la lista estaba vieja (p. ej. «ya
          // está CONCLUIDO»), conservando lo armado si nada de lo elegido cambió.
          this.notificacion.openWarn(rechazo[0]?.message || err?.message || 'Error al registrar el pago', 6);
          this.dialogRef.disableClose = this.huboSinConfirmar;
          this.cargar(true);
          return;
        }
        // Sin respuesta. El corte por tiempo ya lo avisó el link; el resto (red, central offline, respuesta
        // vacía) no lo avisa nadie.
        this.pagoSinRespuesta(sel, !esTimeoutDeLink(err), pedido);
      }
    });
  }

  /**
   * Reenvía el pago que quedó sin respuesta, idéntico y con su misma clave: si el central ya lo había registrado
   * devuelve ese pago, y si no, lo registra ahora. Nunca dos veces.
   */
  reenviarPago() {
    const pedido = this.pedidoPendiente;
    if (!pedido || this.reenviando || this.isSaving) return;
    this.reenviando = true;
    this.pagarComprasService.onPagarMixto(pedido.pagos, pedido.clave).pipe(untilDestroyed(this)).subscribe({
      next: res => {
        this.reenviando = false;
        if (res != null) {
          this.notificacion.openSucess('Pago registrado correctamente');
          this.dialogRef.close(res);
        } else {
          this.notificacion.openWarn('El pago sigue sin confirmar. Podés reenviarlo de nuevo.', 6);
        }
      },
      error: err => {
        this.reenviando = false;
        const rechazo = erroresDeRechazo(err);
        if (rechazo) {
          // El central respondió que no. Salvo que el mensaje diga que el pago se registró y después se anuló,
          // el pedido original no había entrado: el central busca la clave antes de validar. No queda nada que
          // reenviar; se relee para armar el pago otra vez sobre saldos al día.
          this.notificacion.openWarn(rechazo[0]?.message || err?.message || 'El pago no se registró', 8);
          this.soltarPendiente();
          this.cargar();
          return;
        }
        if (!esTimeoutDeLink(err)) {
          this.notificacion.openWarn('El pago sigue sin confirmar. Podés reenviarlo de nuevo.', 6);
        }
      }
    });
  }

  /**
   * «Ya revisé los saldos»: suelta el pago sin confirmar y deja armar otro, que saldrá con una clave nueva. Pide
   * confirmación porque es la única salida que vuelve a permitir el pago doble: si el pedido original sí se
   * registró, pagar otra vez las mismas notas lo duplica.
   */
  descartarPendiente() {
    if (this.reenviando || !this.hayPendiente) return;
    this.dialogosService.confirm(
      'Descartar el pago sin confirmar',
      'Hacelo solo si ya revisaste los saldos. Si ese pago se registró, volver a pagar las mismas notas lo duplica.',
      null, null, true, 'Sí, descartar', 'No'
    ).pipe(untilDestroyed(this)).subscribe(res => {
      if (res === true && !this.reenviando) this.soltarPendiente();
    });
  }

  private soltarPendiente() {
    this.pedidoPendiente = null;
    this.hayPendiente = false;
    this.pagoSinConfirmar = null;
    this.idsSinConfirmar.clear();
    this.todas.forEach(r => r._sinConfirmar = false);
    // huboSinConfirmar y disableClose quedan como están: el pago pudo haberse registrado, así que el diálogo se
    // sigue cerrando solo por «Cancelar», que le avisa a quien lo abrió que relea la caja.
  }

  /**
   * El pago pudo haberse registrado. La selección y las formas de pago se sueltan **ya** (no al terminar la
   * relectura, que puede tardar): con ellas armadas, otro clic en «Confirmar» repetiría el mismo pedido.
   */
  private pagoSinRespuesta(sel: SolicitudRow[], avisar: boolean, pedido: PedidoDePago | null) {
    this.huboSinConfirmar = true;
    if (pedido) {
      this.pedidoPendiente = pedido;
      this.hayPendiente = true;
    }
    const items = sel.map(r => ({
      numero: r.numeroSolicitud, tercero: r.proveedorNombre, simbolo: r.monedaSimbolo,
      monto: r._montoAPagar, saldoAntes: r.saldoPendiente,
    }));
    this.pagoSinConfirmar = [...(this.pagoSinConfirmar || []), ...items];
    sel.forEach(r => this.idsSinConfirmar.add(r.id));
    // Esc o un clic afuera cerrarían sin que quien abrió el diálogo refresque la caja.
    this.dialogRef.disableClose = true;
    if (avisar) {
      this.notificacion.openWarn(pedido
        ? 'No se pudo confirmar si el pago se registró: podés reenviarlo sin riesgo de pagarlo dos veces.'
        : 'No se pudo confirmar si el pago se registró: revisá los saldos antes de volver a pagar.', 8);
    }
    this.todas.forEach(r => { r._sel = false; r._sinConfirmar = this.idsSinConfirmar.has(r.id); });
    this.recomputarSeleccion();
    this.volverAlPrimerPaso();
    this.cargar();
    // Si el pago entró con cheques, los números y las hojas disponibles ya no son los que había.
    this.cargarChequerasActivas();
  }

  /** Reparte las líneas (en la moneda de la deuda) entre las notas en orden (FIFO). Una línea puede partirse. */
  private distribuirFifo(sel: SolicitudRow[]): SolicitudConLineas[] {
    const pagosMap = new Map<number, LineaPagoInput[]>();
    const notas = sel.map(s => ({ id: s.id, rem: s._montoAPagar }));
    // El descuento se reparte de la última nota hacia atrás, cada una hasta lo que se le paga (si excediera
    // una nota, el central la rechaza); reduce su parte física. El aumento (con tope) va entero a la última.
    const ajustePorNota = new Map<number, number>();
    if (this.ajusteAplicado && this.ajusteMonto > 0 && notas.length > 0) {
      if (this.ajusteTipo === 'DESCUENTO') {
        let resta = this.ajusteMonto;
        for (let i = notas.length - 1; i >= 0 && resta > 0; i--) {
          const parte = Math.min(resta, notas[i].rem);
          if (parte <= 0) continue;
          notas[i].rem = this.round(notas[i].rem - parte, this.monedaDeuda);
          ajustePorNota.set(notas[i].id, parte);
          resta = this.round(resta - parte, this.monedaDeuda);
        }
      } else {
        const last = notas[notas.length - 1];
        last.rem = this.round(last.rem + this.ajusteMonto, this.monedaDeuda);
        ajustePorNota.set(last.id, this.ajusteMonto);
      }
    }
    const lns = this.lineas.map(l => ({ l, remConv: l.convertido }));
    let li = 0;
    for (const nota of notas) {
      let need = nota.rem;
      while (need > this.tolerancia() && li < lns.length) {
        const cur = lns[li];
        const takeConv = Math.min(need, cur.remConv);              // en moneda de la deuda
        const montoLinea = this.round(takeConv / (cur.l.cotizacion || 1), cur.l.moneda); // en moneda de la línea
        const esCheque = cur.l.fuente === 'CHEQUE';
        const parte: LineaPagoInput = {
          fuente: cur.l.fuente,
          cajaVirtualId: cur.l.fuente === 'CAJA_MAYOR' ? this.data.cajaVirtual?.id : undefined,
          cuentaBancariaId: (cur.l.fuente === 'CUENTA_BANCARIA' || esCheque) ? cur.l.cuenta?.id : undefined,
          monedaId: cur.l.moneda!.id,
          monto: montoLinea,
          cotizacion: cur.l.cotizacion,
          montoSolicitud: this.round(takeConv, this.monedaDeuda),
        };
        if (esCheque) {
          // 1 cheque por chequeRef aunque el FIFO lo reparta entre notas.
          parte.chequeRef = cur.l.chequeRef;
          parte.chequeraId = cur.l.chequeraId;
          parte.diferido = cur.l.diferido;
          parte.nominal = cur.l.nominal;
          parte.beneficiario = cur.l.beneficiario;
          parte.fechaEmision = cur.l.fechaEmision;
          parte.fechaPago = cur.l.fechaPago;
        }
        const arr = pagosMap.get(nota.id) || [];
        arr.push(parte);
        pagosMap.set(nota.id, arr);
        need -= takeConv;
        cur.remConv -= takeConv;
        if (cur.remConv <= this.tolerancia()) li++;
      }
    }
    // True-up: garantizar que Σ montoSolicitud de cada nota == su rem exactamente (evita que la
    // solicitud quede PARCIAL por un residuo de redondeo). La diferencia (siempre < tolerancia) se
    // absorbe en la última parte de esa nota; queda dentro de la tolerancia de consistencia del backend.
    for (const nota of notas) {
      const parts = pagosMap.get(nota.id);
      if (!parts || parts.length === 0) continue;
      const suma = parts.reduce((s, p) => s + (p.montoSolicitud || 0), 0);
      const diff = this.round(nota.rem - suma, this.monedaDeuda);
      if (Math.abs(diff) > 1e-9) {
        const last = parts[parts.length - 1];
        last.montoSolicitud = this.round((last.montoSolicitud || 0) + diff, this.monedaDeuda);
      }
    }
    // Una línea de ajuste por nota que lo lleva: no mueve efectivo.
    ajustePorNota.forEach((monto, notaId) => {
      const arr = pagosMap.get(notaId) || [];
      arr.push({
        fuente: 'AJUSTE',
        monedaId: this.monedaDeuda!.id,
        monto: 0,
        cotizacion: 1,
        montoSolicitud: this.round(monto, this.monedaDeuda),
        descuento: this.ajusteTipo === 'DESCUENTO',
        aumento: this.ajusteTipo === 'AUMENTO',
      });
      pagosMap.set(notaId, arr);
    });
    return Array.from(pagosMap.entries()).map(([solicitudId, lineas]) => ({ solicitudId, lineas }));
  }

  /** Stub de impresión de cheques (D6): abre el flujo de impresión — el formato se define en otra iteración. */
  imprimirCheques() {
    this.notificacion.openWarn('Impresión de cheques: pendiente de implementar (el pago se registra igual).', 4);
  }

  private err(msg: string) { this.notificacion.openAlgoSalioMal(msg); }
  /** Con un pago sin confirmar se cierra con un valor: quien abrió el diálogo refresca la caja con cualquier valor. */
  onCancel() {
    if (this.reenviando || this.creandoGasto) return;
    if (this.hayAltaPendiente && !this.hayPendiente) {
      this.dialogosService.confirm(
        'Hay un alta sin confirmar',
        `Si cerrás ahora no vas a poder reintentar el alta del ${this.altaSinConfirmar}: revisá la lista antes de cargarlo de nuevo.`,
        null, null, true, 'Sí, cerrar', 'No'
      ).pipe(untilDestroyed(this)).subscribe(res => {
        if (res === true && !this.creandoGasto) this.dialogRef.close(this.huboSinConfirmar ? { sinConfirmar: true } : null);
      });
      return;
    }
    if (!this.hayPendiente) {
      this.dialogRef.close(this.huboSinConfirmar ? { sinConfirmar: true } : null);
      return;
    }
    this.dialogosService.confirm(
      'Hay un pago sin confirmar',
      'Si cerrás ahora no vas a poder reenviarlo: vas a tener que revisar los saldos a mano antes de pagar otra vez.',
      null, null, true, 'Sí, cerrar', 'No'
    ).pipe(untilDestroyed(this)).subscribe(res => {
      if (res === true && !this.reenviando) this.dialogRef.close({ sinConfirmar: true });
    });
  }
}
