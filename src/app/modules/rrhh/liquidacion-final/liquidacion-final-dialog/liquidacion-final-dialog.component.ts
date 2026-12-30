import { Component, Input, OnInit } from '@angular/core';
import { of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { ChequeAnulacionService, MotivoCheques } from '../../../financiero/cheque/cheque-anulacion.service';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { Tab } from '../../../../layouts/tab/tab.model';
import { TabService } from '../../../../layouts/tab/tab.service';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService, NotificacionColor } from '../../../../notificacion-snackbar.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { ReporteService } from '../../../reportes/reporte.service';
import { ReportesComponent } from '../../../reportes/reportes/reportes.component';
import { ImpresionService } from '../../../../shared/components/imprimir/impresion.service';
import { CajaVirtual } from '../../caja-virtual/caja-virtual.model';
import { CajaVirtualService } from '../../caja-virtual/caja-virtual.service';
import { LiquidacionFinal, LiquidacionFinalItem, MotivoEgreso } from '../liquidacion-final.model';
import { LiquidacionFinalService } from '../liquidacion-final.service';
import { LiquidacionFinalGenerarDialogComponent } from '../liquidacion-final-generar-dialog/liquidacion-final-generar-dialog.component';
import { dateToString, stringToLocalDate } from '../../../../commons/core/utils/dateUtils';
import { digitosMoneda, origenMonedaTexto, simboloMoneda } from '../../liquidacion/moneda-item';
import { AgrupacionCredito, esCuotaCredito, FilaItem, filasItems, pareceCompraACredito } from '../../liquidacion/compras-credito';
import { LiquidacionService } from '../../liquidacion/liquidacion.service';

/**
 * Liquidación final / finiquito. Se abre en una TAB (no diálogo) para tener espacio
 * para la tabla de ítems editables — "todo es negociable": cada ítem (auto o manual)
 * se puede editar/agregar/eliminar en BORRADOR, y el total sigue a la suma de ítems.
 * Recibe funcionarioId/nombre vía TabData.
 */
@UntilDestroy()
@Component({
  selector: 'app-liquidacion-final-dialog',
  templateUrl: './liquidacion-final-dialog.component.html',
  styleUrls: ['./liquidacion-final-dialog.component.scss']
})
export class LiquidacionFinalDialogComponent implements OnInit {

  /** Tab inyectado por TabContentComponent. tabData.data = { funcionarioId, nombre, monedaId }. */
  @Input() data: Tab;

  funcionarioId: number;
  nombre: string;
  monedaId: number;
  tituloTab: string;

  liq: LiquidacionFinal = null;
  /** Los no anulados, del mas nuevo al mas viejo: un reincorporado tiene uno por periodo trabajado. */
  finiquitos: LiquidacionFinal[] = [];
  finiquitoControl = new FormControl(null);
  /** Ya cobro y no hay otro en curso: se ofrece uno nuevo. Si corresponde lo decide el central. */
  puedeNuevo = false;

  // Gating por rol (UX; el backend valida). ADMIN por rol o nickname.
  puedeLiquidar = false;
  puedeVolverBorrador = false;
  puedeAprobar = false;
  puedePagar = false;
  // Eliminar un ítem programado anula el programado: es de RRHH LIQUIDAR (no del rol acotado).
  puedeEliminarProgramado = false;

  itemsColumns = ['descripcion', 'tipo', 'monto', 'origen', 'acciones'];
  items = new MatTableDataSource<FilaItem<LiquidacionFinalItem>>([]);
  /** Los items como vienen del servidor; la tabla muestra lo derivado en {@link ponerItems}. */
  private itemsCrudos: LiquidacionFinalItem[] = [];
  /** Agrupacion de las compras a credito (#764); null = desglosado (apagada, o no se pudo leer). */
  private agrupacion: AgrupacionCredito = null;
  /** La fila de compras a credito esta abierta (muestra cada cuota debajo). */
  cuotasAbiertas = false;
  /** Simbolo y digitos de la moneda del finiquito, para los montos del template. */
  simbolo = '';
  digitos = '1.0-0';

  cajas: CajaVirtual[] = [];
  cajaControl = new FormControl(null);

  // Panel dual alta/edición de ítem
  mostrarAgregar = false;
  editandoItemId: number = null;
  descripcionControl = new FormControl(null);
  montoControl = new FormControl(0);
  tipoControl = new FormControl('HABER');
  tipoOptions = ['HABER', 'DESCUENTO'];

  /**
   * La ultima consulta del finiquito fallo: lo que se ve puede estar viejo (por ejemplo, despues de
   * editar un item). Se conserva, pero Aprobar queda deshabilitado hasta «Reintentar»: el backend
   * aprueba por id con los montos que tenga, sin que nadie los haya visto (#390).
   */
  cargaFallo = false;
  /** Total negativo: el backend no lo deja aprobar ni pagar (issue #515). */
  totalNegativo = false;

  constructor(
    private tabService: TabService,
    private liquidacionFinalService: LiquidacionFinalService,
    private liquidacionService: LiquidacionService,
    private chequeAnulacion: ChequeAnulacionService,
    private cajaVirtualService: CajaVirtualService,
    private dialogosService: DialogosService,
    private reporteService: ReporteService,
    public mainService: MainService,
    private notificacion: NotificacionSnackbarService,
    private dialog: MatDialog,
    private impresionService: ImpresionService
  ) { }

  ngOnInit(): void {
    const d = this.data?.tabData?.data || {};
    this.funcionarioId = d.funcionarioId ?? this.data?.tabData?.id;
    this.nombre = d.nombre;
    this.monedaId = d.monedaId;
    this.tituloTab = 'Finiquito — ' + (this.nombre || this.funcionarioId);

    const roles = this.mainService.usuarioActual?.roles || [];
    const esAdmin = this.mainService.usuarioActual?.nickname === 'ADMIN' || roles.includes('ADMIN');
    // El rol acotado (RRHH SUCURSAL) genera y edita; volver a borrador sigue siendo de RRHH LIQUIDAR.
    this.puedeVolverBorrador = esAdmin || roles.includes('RRHH LIQUIDAR') || roles.includes('RRHH APROBAR');
    this.puedeLiquidar = esAdmin || roles.includes('RRHH LIQUIDAR') || roles.includes('RRHH SUCURSAL');
    this.puedeAprobar = esAdmin || roles.includes('RRHH APROBAR');
    this.puedePagar = esAdmin || roles.includes('RRHH PAGAR');
    this.puedeEliminarProgramado = esAdmin || roles.includes('RRHH LIQUIDAR');

    this.finiquitoControl.valueChanges.pipe(untilDestroyed(this)).subscribe(id => {
      const elegido = this.finiquitos.find(l => l.id === id);
      if (elegido == null) { return; }
      this.editandoItemId = null; this.mostrarAgregar = false; this.cuotasAbiertas = false;
      this.setLiq(elegido);
    });
    this.recargar();
    this.cajaVirtualService.onGetActivas().pipe(untilDestroyed(this))
      .subscribe((res: CajaVirtual[]) => { this.cajas = (res || []); });
    // De fondo: la tabla se pinta sin esperarla y se reagrupa al llegar.
    this.liquidacionService.onGetAgrupacionCredito().pipe(untilDestroyed(this))
      .subscribe({ next: res => { this.agrupacion = res ?? null; this.ponerItems(this.itemsCrudos); }, error: () => {} });
  }

  private recargarItems() {
    if (this.liq?.id == null) { return; }
    this.liquidacionFinalService.onGetItems(this.liq.id)
      .pipe(untilDestroyed(this)).subscribe(res => this.ponerItems(res));
  }

  /** Carga (o recarga, para el total recalculado) cabecera + items. Si falla se conserva lo que habia. */
  recargar() {
    this.liquidacionFinalService.onGetPorFuncionario(this.funcionarioId).pipe(untilDestroyed(this))
      .subscribe({
        next: (res: LiquidacionFinal[]) => {
          if (res == null) { this.finiquitoNoCargado(); return; }
          this.cargaFallo = false;
          this.finiquitos = res.filter(l => l.estado !== 'ANULADA');
          // Conserva el que se esta viendo; al abrir, el mas nuevo.
          const vigente = this.finiquitos.find(l => l.id === this.liq?.id) ?? this.finiquitos[0];
          if (vigente) { this.setLiq(vigente); }
        },
        error: () => this.finiquitoNoCargado()
      });
  }

  /**
   * Los items (agrupando las compras a credito si corresponde), con el simbolo del finiquito y el texto de
   * origen de los que vinieron de otra moneda. Guarda los crudos: la agrupacion llega aparte y rearma desde ahi.
   */
  private ponerItems(items: LiquidacionFinalItem[]) {
    this.itemsCrudos = items || [];
    const doc = this.liq?.moneda;
    this.simbolo = simboloMoneda(doc);
    this.digitos = digitosMoneda(doc);
    this.items.data = filasItems(this.itemsCrudos, this.agrupacion, this.cuotasAbiertas)
      .map(it => ({ ...it, origenMoneda: origenMonedaTexto(it, doc) }));
  }

  /** Abre o cierra la fila de compras a credito. */
  onToggleCuotas() {
    this.cuotasAbiertas = !this.cuotasAbiertas;
    this.ponerItems(this.itemsCrudos);
  }

  private finiquitoNoCargado() {
    this.cargaFallo = true;
    this.notificacion.notification$.next({
      texto: 'No se pudo consultar el finiquito. Usá «Reintentar».',
      color: NotificacionColor.warn, duracion: 5
    });
  }

  private aplicar(res: any) {
    // Lo que devuelve una accion ya esta fresco: Aprobar se habilita sin pasar por «Reintentar».
    if (res == null) { return; }
    const nuevo = !this.finiquitos.some(l => l.id === res.id);
    this.finiquitos = (nuevo ? [res, ...this.finiquitos] : this.finiquitos.map(l => l.id === res.id ? res : l))
      .filter(l => l.estado !== 'ANULADA');
    this.setLiq(res);
    this.cargaFallo = false;
  }

  /** La respuesta de generar puede venir sin los items recien creados: se releen del servidor. */
  private alGenerar(res: any) {
    if (res == null) { return; }
    this.aplicar(res);
    this.recargar();
  }

  private setLiq(liq: LiquidacionFinal) {
    this.liq = liq;
    this.ponerItems(liq.items);
    this.totalNegativo = (liq.totalLiquidado ?? 0) < 0;
    this.finiquitoControl.setValue(liq.id, { emitEvent: false });
    this.puedeNuevo = this.puedeLiquidar && this.finiquitos.length > 0 && this.finiquitos.every(l => l.estado === 'PAGADA');
  }

  /** Finiquito del periodo nuevo de un reincorporado: dialogo sin precargar nada del anterior. */
  onNuevo() {
    this.dialog.open(LiquidacionFinalGenerarDialogComponent, {
      data: { funcionarioId: this.funcionarioId, nombre: this.nombre, monedaId: this.monedaId },
      width: '640px', maxWidth: '95vw'
    }).afterClosed().pipe(untilDestroyed(this)).subscribe(res => this.alGenerar(res));
  }

  /** Regenerar reabre el diálogo de parámetros (prefilled) por si hay que cambiar
   *  motivo / preaviso / overrides antes de recalcular. */
  onRegenerar() {
    this.dialog.open(LiquidacionFinalGenerarDialogComponent, {
      data: {
        funcionarioId: this.funcionarioId,
        nombre: this.nombre,
        monedaId: this.monedaId,
        motivo: this.liq?.motivoEgreso,
        fecha: this.liq?.fechaEgreso,
        preavisoOtorgado: this.liq?.preavisoOtorgado,
        salarioBase: this.liq?.salarioPromedio,
        diasVacaciones: this.liq?.diasVacacionesNoGozadas
      },
      width: '640px', maxWidth: '95vw'
    }).afterClosed().pipe(untilDestroyed(this)).subscribe(res => this.alGenerar(res));
  }

  // --- Ítems editables ---
  onToggleAgregar() {
    this.mostrarAgregar = !this.mostrarAgregar;
    this.editandoItemId = null;
    this.descripcionControl.reset(); this.montoControl.setValue(0); this.tipoControl.setValue('HABER');
  }

  onEditarItemInit(it: LiquidacionFinalItem) {
    this.editandoItemId = it.id;
    this.descripcionControl.setValue(it.descripcion);
    this.montoControl.setValue(it.monto);
    this.tipoControl.setValue(it.tipo || 'HABER');
    this.mostrarAgregar = true;
  }

  onGuardarItem() {
    if (this.montoControl.value == null || this.montoControl.value < 0) { return; }
    // Las compras a credito ya se descuentan solas, una por cuota: cargarlas a mano las cobra dos veces y
    // deja las ventas sin cerrar (#764).
    if (this.editandoItemId == null && pareceCompraACredito(this.descripcionControl.value, this.agrupacion, this.itemsCrudos)) {
      this.dialogosService.confirm(
        'Compras a crédito',
        'Las compras a crédito del convenio ya se descuentan solas en este finiquito, y al pagarlo se cierran las ventas.',
        'Si cargás «' + (this.descripcionControl.value || '').trim().toUpperCase() + '» a mano, se descuenta dos veces. ¿Agregarlo igual?',
        null, true, 'Sí', 'No'
      ).pipe(untilDestroyed(this)).subscribe(r => { if (r === true) { this.guardarItem(); } });
      return;
    }
    this.guardarItem();
  }

  private guardarItem() {
    const obs = this.editandoItemId != null
      ? this.liquidacionFinalService.onEditarItem(this.editandoItemId, this.descripcionControl.value,
          this.montoControl.value, this.tipoControl.value, this.mainService.usuarioActual?.id)
      : this.liquidacionFinalService.onAgregarItem(this.liq.id, this.descripcionControl.value,
          this.montoControl.value, this.tipoControl.value);
    // En todas las acciones de este diálogo, el aviso de error (negocio o red) ya lo muestra
    // GenericCrudService.onSaveCustom: el `error` solo evita la excepción no capturada.
    obs.pipe(untilDestroyed(this)).subscribe({
      next: res => {
        if (res != null) {
          this.editandoItemId = null;
          this.descripcionControl.reset(); this.montoControl.setValue(0); this.mostrarAgregar = false;
          this.recargar();
        }
      },
      error: () => {}
    });
  }

  onEliminarItem(it: LiquidacionFinalItem) {
    if (esCuotaCredito(it)) {
      this.dialogosService.confirm(
        'Eliminar compra a crédito',
        '¿Eliminar «' + (it.descripcion || '') + '» del finiquito?',
        'Si la eliminás, este finiquito no va a cerrar esa venta al pagarse.',
        null, true, 'Eliminar', 'Cancelar'
      ).pipe(untilDestroyed(this)).subscribe(r => { if (r === true) this.eliminarItem(it.id); });
      return;
    }
    if (it.referenciaTipo !== 'ITEM_PROGRAMADO') {
      this.eliminarItem(it.id);
      return;
    }
    this.dialogosService.confirm(
      'Eliminar ítem programado',
      'Se quita «' + it.descripcion + '» (' + Number(it.monto || 0).toLocaleString('es-PY')
        + ') del finiquito y se anula el ítem programado: no vuelve al regenerar ni se puede reactivar.',
      null, null, true, 'Eliminar', 'Cancelar'
    ).pipe(untilDestroyed(this)).subscribe(r => {
      if (r === true) this.eliminarItem(it.id);
    });
  }

  private eliminarItem(itemId: number) {
    this.liquidacionFinalService.onEliminarItem(itemId)
      .pipe(untilDestroyed(this))
      .subscribe({ next: res => { if (res != null) { this.recargar(); } }, error: () => {} });
  }

  // --- Estados ---
  onAprobar() {
    this.liquidacionFinalService.onAprobar(this.liq.id, this.mainService.usuarioActual?.id)
      .pipe(untilDestroyed(this)).subscribe({ next: res => this.aplicar(res), error: () => {} });
  }

  onVolverBorrador() {
    this.liquidacionFinalService.onVolverBorrador(this.liq.id)
      .pipe(untilDestroyed(this)).subscribe({ next: res => this.aplicar(res), error: () => {} });
  }

  onPagar() {
    if (this.cajaControl.value == null) {
      this.notificacion.notification$.next({ texto: 'Seleccione la Caja Mayor', color: NotificacionColor.warn, duracion: 3 });
      return;
    }
    this.dialogosService.confirm(
      'Pagar liquidación final',
      '¿Pagar el finiquito de ' + (this.liq.totalLiquidado || 0) + ' desde la Caja Mayor? El funcionario quedará inactivo.',
      null, null, true, 'Sí', 'No'
    ).pipe(untilDestroyed(this)).subscribe(r => {
      if (r === true) {
        this.liquidacionFinalService.onPagar(this.liq.id, this.cajaControl.value)
          .pipe(untilDestroyed(this)).subscribe({ next: res => this.aplicar(res), error: () => {} });
      }
    });
  }

  onAnular() {
    this.dialogosService.confirm(
      'Anular liquidación final',
      '¿Anular el finiquito pagado con egreso ' + dateToString(stringToLocalDate(this.liq.fechaEgreso as any), 'dd/MM/yyyy') + '? Se generará el contra-asiento en la caja.',
      null, null, true, 'Sí', 'No'
    ).pipe(
      // Si se pagó con cheques, se anulan con su pago: su motivo de la lista se pide acá (#807). null = no se anula.
      switchMap(r => r === true
        ? this.chequeAnulacion.motivoParaChequesDe({ liquidacionFinalId: this.liq.id }, 'Se anulan con el pago de el finiquito.')
        : of(null)),
      untilDestroyed(this),
    ).subscribe((motivoCheques: MotivoCheques | null) => {
      if (!motivoCheques) return;
      this.liquidacionFinalService.onAnular(this.liq.id, motivoCheques.anulacion)
        .pipe(untilDestroyed(this)).subscribe({ next: res => {
          this.aplicar(res);
          if (res) this.chequeAnulacion.imprimirComprobantes(motivoCheques.cheques);
        }, error: () => {} });
    });
  }

  /** Recibo de un solo item del finiquito: PDF o ticket, con el dialogo oficial de impresion. */
  onReciboItem(it: LiquidacionFinalItem) {
    this.impresionService.imprimir('Recibo ' + (it.descripcion || it.concepto || it.id) + ' — ' + (this.nombre || this.liq.id),
      (anchoMm, escpos) => this.liquidacionFinalService.onImprimirReciboItem(it.id, anchoMm, escpos));
  }

  onImprimirRecibo() {
    this.impresionService.imprimir('Finiquito — ' + (this.nombre || this.liq.id),
      (anchoMm, escpos) => this.liquidacionFinalService.onImprimirRecibo(this.liq.id, anchoMm, escpos));
  }

  onCerrar() {
    const idx = this.tabService.getIndexByName(this.tituloTab);
    if (idx != null && idx > -1) { this.tabService.removeTab(idx); }
  }
}
