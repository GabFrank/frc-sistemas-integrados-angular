import { Component, Input, OnInit, ViewChild } from '@angular/core';
import { of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { ChequeAnulacionService, MotivoCheques } from '../../../financiero/cheque/cheque-anulacion.service';
import { MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { AbstractControl, FormControl, ValidationErrors, Validators } from '@angular/forms';
import { MatTableDataSource } from '@angular/material/table';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { Tab } from '../../../../layouts/tab/tab.model';
import { TabService } from '../../../../layouts/tab/tab.service';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService, NotificacionColor } from '../../../../notificacion-snackbar.service';
import { ReporteService } from '../../../reportes/reporte.service';
import { ReportesComponent } from '../../../reportes/reportes/reportes.component';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { CajaVirtual } from '../../caja-virtual/caja-virtual.model';
import { CajaVirtualService } from '../../caja-virtual/caja-virtual.service';
import { LiquidacionSueldo, LiquidacionItem } from '../liquidacion.model';
import { LiquidacionService } from '../liquidacion.service';
import { ImpresionService } from '../../../../shared/components/imprimir/impresion.service';
import { digitosMoneda, origenMonedaTexto, simboloMoneda } from '../moneda-item';
import { AgrupacionCredito, esCuotaCredito, FilaItem, filasItems, pareceCompraACredito } from '../compras-credito';

/** "2026-11", "11/2026" o "11-2026" → "2026-11"; cualquier otra cosa (o vacío) → null. */
export function normalizarPeriodo(texto: string): string {
  const t = (texto || '').trim();
  let m = /^(\d{4})[-/](\d{1,2})$/.exec(t);
  let anio: number, mes: number;
  if (m) { anio = +m[1]; mes = +m[2]; } else {
    m = /^(\d{1,2})[-/](\d{4})$/.exec(t);
    if (!m) { return null; }
    mes = +m[1]; anio = +m[2];
  }
  if (mes < 1 || mes > 12) { return null; }
  return anio + '-' + String(mes).padStart(2, '0');
}

/** Vacío vale (se usa el periodo de la liquidación); si hay texto, tiene que ser un periodo. */
function periodoValido(c: AbstractControl): ValidationErrors | null {
  const v = (c.value || '').trim();
  return v === '' || normalizarPeriodo(v) != null ? null : { periodo: true };
}

/**
 * Detalle de liquidación. Se abre en una TAB (no en diálogo) para poder comparar
 * varias liquidaciones abiertas a la vez. Recibe el id vía TabData y carga el resto.
 */
@UntilDestroy()
@Component({
  selector: 'app-liquidacion-detalle-dialog',
  templateUrl: './liquidacion-detalle-dialog.component.html',
  styleUrls: ['./liquidacion-detalle-dialog.component.scss']
})
export class LiquidacionDetalleDialogComponent implements OnInit {

  /** Tab completo inyectado por TabContentComponent. */
  @Input() data: Tab;

  liq: LiquidacionSueldo;
  itemsColumns = ['descripcion', 'tipo', 'monto', 'origen', 'acciones'];
  items = new MatTableDataSource<FilaItem<LiquidacionItem>>([]);
  /** Los items como vienen del servidor; la tabla muestra lo derivado en {@link pintarMoneda}. */
  private itemsCrudos: LiquidacionItem[] = [];
  /** Agrupacion de las compras a credito (#764); null = desglosado (apagada, o no se pudo leer). */
  private agrupacion: AgrupacionCredito = null;
  /** La fila de compras a credito esta abierta (muestra cada cuota debajo). */
  cuotasAbiertas = false;
  /** Simbolo y digitos de la moneda de la liquidacion, para los montos del template. */
  simbolo = '';
  digitos = '1.0-0';

  cajas: CajaVirtual[] = [];
  cajaControl = new FormControl(null);

  mostrarAgregar = false;
  editandoItemId: number = null;   // null = alta; id = edición
  descripcionControl = new FormControl(null);
  montoControl = new FormControl(0);
  tipoControl = new FormControl('DESCUENTO');
  tipoOptions = ['HABER', 'DESCUENTO'];
  /**
   * Periodo en que se aplica el item que se carga, tipeado (quien liquida lo prefiere a elegirlo
   * de una lista): el de esta liquidacion (item manual, como siempre) o uno posterior, hasta 12
   * meses (queda programado y entra solo en esa liquidacion). Acepta 2026-11, 11/2026 y 11-2026.
   */
  periodoControl = new FormControl(null, [periodoValido]);

  /** Items programados PENDIENTES del funcionario (para cualquier periodo). */
  programados = new MatTableDataSource<any>([]);
  programadosColumns = ['periodo', 'descripcion', 'tipo', 'monto', 'estado', 'acciones'];

  /**
   * Operaciones elegibles al cargar un item a mano. El backend deriva el signo de
   * esHaber del catalogo, asi que la UI no pide el tipo por separado: elegir
   * "Bonificacion" ya implica HABER y "Faltante de caja" ya implica DESCUENTO.
   */
  conceptos: any[] = [];
  /**
   * Si el catalogo no cargo (query fallida o instancia sin seedear), se vuelve a pedir el
   * tipo a mano. Sin esto no habria forma de crear un item HABER: el selector de tipo esta
   * oculto en alta y quedaria clavado en DESCUENTO.
   */
  sinCatalogo = false;
  /**
   * El catalogo no llego (central sin responder o error): distinto de un catalogo vacio. No se
   * activa sinCatalogo, porque el tipo elegido a mano podria cargar un bono con el signo
   * equivocado; se oculta «Agregar» hasta reabrir. Editar un item existente sigue andando (#390).
   */
  conceptosNoCargados = false;
  conceptoControl = new FormControl(null, [Validators.required]);
  /**
   * Operación, escrita o elegida de la lista: tipear el número fijo del catálogo (1 = AJUSTE (HABER))
   * o parte del nombre filtra la lista; Enter toma la primera. Lo que se elige queda en conceptoControl.
   */
  operacionControl = new FormControl<any>('');
  @ViewChild(MatAutocompleteTrigger) operacionTrigger: MatAutocompleteTrigger;
  /** Precalculados para el template (el repo no llama funciones desde el HTML). */
  conceptosFiltrados: any[] = [];
  operacionInexistente = false;
  /** Cómo se muestra la operación elegida en el input. */
  displayOperacion = (c: any): string => c && typeof c === 'object'
    ? (c.numero != null ? c.numero + ' · ' : '') + c.descripcion
    : (c || '');
  /** Precalculado para el template (el repo no llama funciones desde el HTML). */
  signoConcepto = '';

  // Gating por rol (UX; el backend valida de todas formas). ADMIN por rol o nickname.
  puedeLiquidar = false;
  puedeProgramar = false;
  puedeAprobar = false;
  puedePagar = false;
  puedeRevisar = false;

  /**
   * Neto negativo = los descuentos superan a los haberes, o sea que el funcionario le debe a
   * la empresa: no hay nada que pagarle y el backend rechaza el pago. Se calcula al cargar la
   * liquidacion y no en el HTML, por la regla de no llamar funciones desde el template.
   */
  netoNegativo = false;

  /**
   * Los items llegaron del servidor (tambien una lista vacia: una liquidacion sin items es legitima).
   * Aprobar solo manda el id y el backend lee los montos: sin items a la vista se aprobaria sin
   * ver. Solo gatea Aprobar; Pagar no, para no trabar una liquidacion ya aprobada si falla la
   * recarga que sigue. No se baja al iniciar una recarga, para que el boton no parpadee (#390).
   */
  itemsCargados = false;
  /** La ultima carga de items fallo: muestra el aviso con «Reintentar» (no mientras carga). */
  itemsFallo = false;
  /** Numero de la ultima carga de items: una respuesta de una carga anterior se descarta. */
  private itemsPedido = 0;

  constructor(
    private tabService: TabService,
    private liquidacionService: LiquidacionService,
    private chequeAnulacion: ChequeAnulacionService,
    private cajaVirtualService: CajaVirtualService,
    private dialogosService: DialogosService,
    private reporteService: ReporteService,
    public mainService: MainService,
    private notificacion: NotificacionSnackbarService,
    private impresionService: ImpresionService
  ) { }

  ngOnInit(): void {
    const roles = this.mainService.usuarioActual?.roles || [];
    const esAdmin = this.mainService.usuarioActual?.nickname === 'ADMIN' || roles.includes('ADMIN');
    this.liquidacionService.onGetConceptosParaItemManual()
      .pipe(untilDestroyed(this))
      .subscribe({
        next: res => {
          if (res == null) { this.avisarConceptosNoCargados(); return; }
          this.conceptos = res;
          this.conceptosFiltrados = this.conceptos;
          this.sinCatalogo = this.conceptos.length === 0;
          if (this.sinCatalogo) { this.conceptoControl.clearValidators(); }
          this.conceptoControl.updateValueAndValidity();
        },
        error: () => this.avisarConceptosNoCargados()
      });
    // El rol acotado (RRHH SUCURSAL) genera y edita; programar para otro período, anular un programado y
    // volver a borrador siguen siendo de RRHH LIQUIDAR.
    this.puedeProgramar = esAdmin || roles.includes('RRHH LIQUIDAR');
    this.puedeLiquidar = this.puedeProgramar || roles.includes('RRHH SUCURSAL');
    this.puedeAprobar = esAdmin || roles.includes('RRHH APROBAR');
    this.puedePagar = esAdmin || roles.includes('RRHH PAGAR');
    // La marca Revisado es de RRHH GESTIONAR (igual que el servidor).
    this.puedeRevisar = esAdmin || roles.includes('RRHH GESTIONAR');
    this.operacionControl.valueChanges.pipe(untilDestroyed(this)).subscribe(v => this.filtrarOperaciones(v));
    const id = this.data?.tabData?.id ?? this.data?.tabData?.data?.id;
    if (id != null) {
      this.recargar(id);
    }
    this.cajaVirtualService.onGetActivas()
      .pipe(untilDestroyed(this))
      .subscribe((res: CajaVirtual[]) => { this.cajas = (res || []); });
    // De fondo: la tabla se pinta sin esperarla y se reagrupa al llegar.
    this.liquidacionService.onGetAgrupacionCredito()
      .pipe(untilDestroyed(this))
      .subscribe({ next: res => { this.agrupacion = res ?? null; this.pintarMoneda(); }, error: () => {} });
  }

  /** Trae cabecera + items desde el backend por id. */
  private recargar(id?: number) {
    const liqId = id ?? this.liq?.id;
    if (liqId == null) { return; }
    this.liquidacionService.onGetById(liqId).pipe(untilDestroyed(this)).subscribe({
      next: (res: LiquidacionSueldo) => {
        if (res != null) {
          this.liq = res;
          this.netoNegativo = (this.liq?.totalNeto ?? 0) < 0;
          this.pintarMoneda();
          this.cargarProgramados();
        }
      },
      error: () => this.avisar('No se pudo cargar la liquidación: el servidor no responde. Cerrá y volvé a abrirla.')
    });
    this.cargarItems(liqId);
  }

  cargarItems(id?: number) {
    const liqId = id ?? this.liq?.id;
    if (liqId == null) { return; }
    const pedido = ++this.itemsPedido;
    this.liquidacionService.onGetItems(liqId).pipe(untilDestroyed(this)).subscribe({
      next: res => {
        if (pedido !== this.itemsPedido) { return; }
        if (res == null) { this.itemsNoCargados(); return; }
        this.itemsCrudos = res;
        this.pintarMoneda();
        this.itemsCargados = true;
        this.itemsFallo = false;
      },
      error: () => { if (pedido === this.itemsPedido) { this.itemsNoCargados(); } }
    });
  }

  /**
   * La cabecera, los items y la agrupacion llegan por separado (y en cualquier orden): cada llegada vuelve a
   * armar las filas desde los items crudos, con el simbolo y el texto de origen contra la moneda de la liquidacion.
   */
  private pintarMoneda() {
    const doc = this.liq?.moneda;
    this.simbolo = simboloMoneda(doc);
    this.digitos = digitosMoneda(doc);
    this.items.data = filasItems(this.itemsCrudos, this.agrupacion, this.cuotasAbiertas)
      .map(it => ({ ...it, origenMoneda: origenMonedaTexto(it, doc) }));
  }

  /** Abre o cierra la fila de compras a credito. */
  onToggleCuotas() {
    this.cuotasAbiertas = !this.cuotasAbiertas;
    this.pintarMoneda();
  }

  private itemsNoCargados() {
    this.itemsCargados = false;
    this.itemsFallo = true;
    this.avisar('No se pudieron cargar los ítems de la liquidación: no se puede aprobar hasta reintentar.');
  }

  private avisarConceptosNoCargados() {
    this.conceptosNoCargados = true;
    // Si el panel de alta ya estaba abierto, se cierra: sin catalogo no hay operacion que elegir.
    if (this.mostrarAgregar && this.editandoItemId == null) { this.mostrarAgregar = false; }
    this.avisar('No se pudieron cargar los conceptos: no se pueden agregar ítems manuales. '
      + 'Reabrí la liquidación para reintentar.');
  }

  private avisar(texto: string) {
    this.notificacion.notification$.next({ texto, color: NotificacionColor.warn, duracion: 5 });
  }


  private cargarProgramados() {
    const funcionarioId = this.liq?.funcionario?.id;
    if (funcionarioId == null) { return; }
    this.liquidacionService.onGetItemsProgramados(funcionarioId, 'PENDIENTE')
      .pipe(untilDestroyed(this)).subscribe({
        next: res => { this.programados.data = res || []; },
        error: () => this.avisar('No se pudieron cargar los ítems programados del funcionario.')
      });
  }

  onAnularProgramado(p: any) {
    this.dialogosService.confirm(
      'Anular item programado',
      '¿Anular "' + (p.descripcion || '') + '" programado para ' + p.periodo + '?',
      'Si ya está en el borrador de ese periodo, se saca de ahí.', null, true, 'Sí', 'No'
    ).pipe(untilDestroyed(this)).subscribe(r => {
      if (r === true) {
        this.liquidacionService.onAnularItemProgramado(p.id).pipe(untilDestroyed(this))
          .subscribe({ next: res => { if (res != null) { this.recargar(); } }, error: () => {} });
      }
    });
  }

  private aplicar(res: any) {
    if (res != null) {
      this.liq = res;
      this.netoNegativo = (this.liq?.totalNeto ?? 0) < 0;
      this.pintarMoneda();
      this.cargarItems();
    }
  }

  // En todas las acciones de este diálogo, el aviso de error (negocio o red) ya lo muestra
  // GenericCrudService.onSaveCustom: el `error` solo evita la excepción no capturada.
  onRegenerar() {
    this.liquidacionService.onGenerarBorrador(this.liq.funcionario?.id, this.liq.periodo, this.liq.moneda?.id)
      .pipe(untilDestroyed(this)).subscribe({ next: res => this.aplicar(res), error: () => {} });
  }

  /** Abre el panel en modo edición con los valores del item (todo es negociable). */
  onEditarItemInit(it: LiquidacionItem) {
    this.editandoItemId = it.id;
    this.descripcionControl.setValue(it.descripcion);
    this.montoControl.setValue(it.monto);
    this.tipoControl.setValue(it.tipo);
    this.mostrarAgregar = true;
  }

  /** Guarda el panel: edición si hay editandoItemId, alta si no. */
  onGuardarItem() {
    if (this.montoControl.value == null || this.montoControl.value < 0) { return; }
    // En alta, la operacion define el signo. Sin ella el backend cae al camino viejo y
    // confia en el tipo que mande el cliente, que en alta esta clavado en DESCUENTO: un
    // bono cargado sin elegir operacion se restaria del sueldo en vez de sumarse.
    if (this.editandoItemId == null && !this.sinCatalogo && this.conceptoControl.value == null) {
      this.notificacion.notification$.next({
        texto: 'Elegí la operación: define si el ítem suma o resta',
        color: NotificacionColor.warn, duracion: 4
      });
      return;
    }
    // Otro periodo: el item queda programado y entra solo en la liquidacion de ese mes. Vacio = el de
    // esta liquidacion. El rango (posterior y hasta 12 meses) lo valida el backend con un mensaje claro.
    if (this.editandoItemId == null && this.periodoControl.invalid) {
      this.notificacion.notification$.next({
        texto: 'Periodo inválido: escribilo como 2026-11 o 11/2026',
        color: NotificacionColor.warn, duracion: 4
      });
      return;
    }
    // Las compras a credito ya se descuentan solas, una por cuota: cargarlas a mano las cobra dos veces y
    // deja las ventas sin cerrar (#764).
    if (this.editandoItemId == null && pareceCompraACredito(this.descripcionControl.value, this.agrupacion, this.itemsCrudos)) {
      this.dialogosService.confirm(
        'Compras a crédito',
        'Las compras a crédito del convenio ya se descuentan solas en esta liquidación, y al pagarla se cierran las ventas.',
        'Si cargás «' + (this.descripcionControl.value || '').trim().toUpperCase() + '» a mano, se descuenta dos veces. ¿Agregarlo igual?',
        null, true, 'Sí', 'No'
      ).pipe(untilDestroyed(this)).subscribe(r => { if (r === true) { this.guardarItem(); } });
      return;
    }
    this.guardarItem();
  }

  private guardarItem() {
    const periodo = normalizarPeriodo(this.periodoControl.value) ?? this.liq.periodo;
    const programar = this.editandoItemId == null && periodo !== this.liq.periodo;
    const obs = this.editandoItemId != null
      ? this.liquidacionService.onEditarItem(this.editandoItemId, this.descripcionControl.value,
          this.montoControl.value, this.tipoControl.value, this.mainService.usuarioActual?.id)
      : programar
        // El verde es el «Programado: …» de abajo (#501)
        ? this.liquidacionService.onProgramarItem(this.liq.id, periodo, this.descripcionControl.value,
            this.montoControl.value, this.tipoControl.value, this.conceptoControl.value, true, { avisarExito: false })
        : this.liquidacionService.onAgregarItem(this.liq.id, this.descripcionControl.value,
            this.montoControl.value, this.tipoControl.value, this.conceptoControl.value);
    obs.pipe(untilDestroyed(this)).subscribe({
      next: res => {
        if (res != null) {
          if (programar) {
            this.notificacion.notification$.next({
              texto: 'Programado: se aplicará en la liquidación de ' + periodo,
              color: NotificacionColor.success, duracion: 4
            });
          }
          this.editandoItemId = null;
          this.descripcionControl.reset(); this.montoControl.setValue(0);
          this.conceptoControl.reset(); this.signoConcepto = ''; this.mostrarAgregar = false;
          this.limpiarOperacion();
          this.recargar();
        }
      },
      error: () => {}
    });
  }

  /**
   * Número: primero la operación con ese número (queda elegida), después las que empiezan igual (1 → 10…).
   * Texto: las que lo contienen en el nombre; queda elegida si el nombre coincide entero.
   * Un objeto es una opción elegida de la lista.
   */
  private filtrarOperaciones(valor: any) {
    if (valor && typeof valor === 'object') {
      this.conceptosFiltrados = this.conceptos;
      this.elegirOperacion(valor);
      return;
    }
    const t = (valor || '').toString().trim().toUpperCase();
    if (!t) {
      this.conceptosFiltrados = this.conceptos;
      this.elegirOperacion(null);
      return;
    }
    let elegida = null;
    if (/^\d+$/.test(t)) {
      const exacta = this.conceptos.filter(c => c.numero === +t);
      const empiezan = this.conceptos.filter(c => c.numero != null && c.numero !== +t && String(c.numero).startsWith(t));
      this.conceptosFiltrados = [...exacta, ...empiezan];
      elegida = exacta[0] ?? null;
      // Número que no es el comienzo de otro (con 1..8, cualquiera): se completa el campo en el acto.
      // Si hay más largos que empiezan igual (1 y 12), espera Enter o salir del campo.
      if (elegida && empiezan.length === 0) {
        this.operacionControl.setValue(elegida);
        // El autocomplete reabre la lista al cambiar el valor: se cierra en el ciclo siguiente.
        setTimeout(() => this.operacionTrigger?.closePanel());
        return;
      }
    } else {
      this.conceptosFiltrados = this.conceptos.filter(c => (c.descripcion || '').toUpperCase().includes(t));
      elegida = this.conceptosFiltrados.find(c => (c.descripcion || '').toUpperCase() === t) ?? null;
    }
    this.elegirOperacion(elegida, this.conceptosFiltrados.length === 0);
  }

  /**
   * Al salir del campo con texto escrito: si ya quedó elegida una operación (número exacto o nombre
   * completo), se muestra; si no, y lo escrito deja una sola opción, se elige esa.
   */
  onOperacionBlur() {
    const texto = this.operacionControl.value;
    if (typeof texto !== 'string' || texto.trim() === '') { return; }
    const elegida = this.conceptos.find(c => c.id === this.conceptoControl.value)
      ?? (this.conceptosFiltrados.length === 1 ? this.conceptosFiltrados[0] : null);
    if (elegida) { this.operacionControl.setValue(elegida); }
  }

  private elegirOperacion(c: any, inexistente = false) {
    this.conceptoControl.setValue(c ? c.id : null);
    this.signoConcepto = c ? (c.esHaber ? 'Suma al total (HABER)' : 'Resta del total (DESCUENTO)') : '';
    this.operacionInexistente = inexistente;
  }

  private limpiarOperacion() {
    this.operacionControl.setValue('', { emitEvent: false });
    this.conceptosFiltrados = this.conceptos;
    this.operacionInexistente = false;
  }

  onEliminarItem(it: LiquidacionItem) {
    // Los items automaticos tambien se pueden eliminar (el backend nunca lo impidio,
    // solo exige BORRADOR). Ojo: "Regenerar" los vuelve a crear, porque generarBorrador
    // solo preserva los manuales — igual que ya pasa con la edicion de un automatico.
    const aviso = esCuotaCredito(it)
      ? 'Es una compra a crédito: si la eliminás, esta liquidación no va a cerrar esa venta al pagarse.'
      : it.manual
        ? null
        : 'Es un item automatico: si volvés a generar el borrador, se recalcula y reaparece.';
    this.dialogosService.confirm(
      'Eliminar item',
      '¿Eliminar "' + (it.descripcion || '') + '" de la liquidación?',
      aviso, null, true, 'Sí', 'No'
    ).pipe(untilDestroyed(this)).subscribe(r => {
      if (r === true) {
        this.liquidacionService.onEliminarItem(it.id)
          .pipe(untilDestroyed(this))
          .subscribe({ next: res => { if (res != null) { this.recargar(); } }, error: () => {} });
      }
    });
  }

  onAprobar() {
    this.liquidacionService.onAprobar(this.liq.id, this.mainService.usuarioActual?.id)
      .pipe(untilDestroyed(this)).subscribe({ next: res => this.aplicar(res), error: () => {} });
  }

  onVolverBorrador() {
    this.liquidacionService.onVolverBorrador(this.liq.id)
      .pipe(untilDestroyed(this)).subscribe({ next: res => this.aplicar(res), error: () => {} });
  }

  /** Aprobada por el sistema el día 1 y sin la marca de RRHH: no se puede pagar todavía. */
  get requiereRevision(): boolean {
    return this.liq?.estado === 'APROBADA' && this.liq?.aprobacionAutomatica === true && !this.liq?.revisadoEn;
  }

  onMarcarRevisada(revisada: boolean) {
    this.liquidacionService.onMarcarRevisada(this.liq.id, revisada)
      .pipe(untilDestroyed(this)).subscribe({ next: res => this.aplicar(res), error: () => {} });
  }

  onPagar() {
    if (this.cajaControl.value == null) {
      this.notificacion.notification$.next({ texto: 'Seleccione la Caja Mayor', color: NotificacionColor.warn, duracion: 3 });
      return;
    }
    this.dialogosService.confirm(
      'Pagar liquidación',
      '¿Pagar el neto de ' + (this.liq.totalNeto || 0) + ' desde la Caja Mayor?',
      null, null, true, 'Sí', 'No'
    ).pipe(untilDestroyed(this)).subscribe(r => {
      if (r === true) {
        this.liquidacionService.onPagar(this.liq.id, this.cajaControl.value)
          .pipe(untilDestroyed(this)).subscribe({ next: res => this.aplicar(res), error: () => {} });
      }
    });
  }

  onAnular() {
    this.dialogosService.confirm(
      'Anular liquidación',
      '¿Anular esta liquidación pagada? Se generará el contra-asiento y se revertirán los efectos.',
      null, null, true, 'Sí', 'No'
    ).pipe(
      // Si se pagó con cheques, se anulan con su pago: su motivo de la lista se pide acá (#807). null = no se anula.
      switchMap(r => r === true
        ? this.chequeAnulacion.motivoParaChequesDe({ liquidacionId: this.liq.id }, 'Se anulan con el pago de la liquidación.')
        : of(null)),
      untilDestroyed(this),
    ).subscribe((motivoCheques: MotivoCheques | null) => {
      if (!motivoCheques) return;
      this.liquidacionService.onAnular(this.liq.id, motivoCheques.anulacion)
        .pipe(untilDestroyed(this)).subscribe({ next: res => {
          this.aplicar(res);
          if (res) this.chequeAnulacion.imprimirComprobantes(motivoCheques.cheques);
        }, error: () => {} });
    });
  }

  onImprimirRecibo() {
    this.liquidacionService.onImprimirRecibo(this.liq.id).pipe(untilDestroyed(this)).subscribe((base64: string) => {
      if (!base64) {
        this.notificacion.notification$.next({ texto: 'No se pudo generar el recibo', color: NotificacionColor.warn, duracion: 3 });
        return;
      }
      // Todos los PDF se ven en el visor integrado (tab "Reportes"), no en window.open.
      this.reporteService.onAdd(
        'Recibo ' + this.liq.periodo + ' - ' + (this.liq.funcionario?.persona?.nombre || this.liq.id), base64);
      this.tabService.addTab(new Tab(ReportesComponent, 'Reportes', null, null));
    });
  }

  /** Recibo de un solo item: PDF o ticket, con el dialogo oficial de impresion. */
  onReciboItem(it: LiquidacionItem) {
    this.impresionService.imprimir(
      'Recibo ' + (it.descripcion || it.codigo || it.id) + ' - ' + (this.liq.funcionario?.persona?.nombre || this.liq.id),
      (anchoMm, escpos) => this.liquidacionService.onImprimirReciboItem(it.id, anchoMm, escpos));
  }

  onToggleAgregar() {
    this.mostrarAgregar = !this.mostrarAgregar;
    if (!this.mostrarAgregar) { this.editandoItemId = null; this.descripcionControl.reset(); this.montoControl.setValue(0); }
    else { this.editandoItemId = null; this.descripcionControl.reset(); this.montoControl.setValue(0);
      this.tipoControl.setValue('DESCUENTO'); this.conceptoControl.reset(); this.signoConcepto = '';
      this.limpiarOperacion();
      this.periodoControl.setValue(this.liq?.periodo); }
  }

  onCerrar() {
    // Cierra esta tab. El titulo se arma igual que al abrirla desde la lista.
    if (this.liq != null) {
      const idx = this.tabService.getIndexByName('Liquidación ' + this.liq.id);
      if (idx != null && idx > -1) { this.tabService.removeTab(idx); }
    }
  }
}
