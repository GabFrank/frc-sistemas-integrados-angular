import { Component, Inject, OnInit } from '@angular/core';
import { esRechazoDelServidor } from '../../../../commons/core/utils/graphqlErrorUtils';
import { DateAdapter } from '@angular/material/core';
import { FechaPyDateAdapter } from '../../../../shared/utils/fecha-py-date-adapter';
import { FormControl } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { dateToString, stringToLocalDate } from '../../../../commons/core/utils/dateUtils';
import { CurrencyMask } from '../../../../commons/core/utils/numbersUtils';
import { MotivoEgreso } from '../liquidacion-final.model';
import { LiquidacionFinalService } from '../liquidacion-final.service';
import { NotificacionColor, NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';

export interface LiquidacionFinalGenerarDialogData {
  funcionarioId: number;
  nombre?: string;
  monedaId?: number;
  // Prefill (al regenerar desde la tab):
  motivo?: string;
  fecha?: any;
  preavisoOtorgado?: boolean;
  salarioBase?: number;
  diasVacaciones?: number;
}

/**
 * Diálogo de parámetros del finiquito antes de generar. Precarga los valores
 * auto-calculados (preview) y deja editar TODO antes de generar: fecha ingreso/egreso,
 * salario base, preaviso (otorgado + días), vacaciones, aguinaldo, base de IPS, y qué
 * obligaciones cobrar (vales/convenios/préstamos/penalizaciones). Genera el borrador y
 * cierra devolviéndolo; el legajo/tab abre el detalle editable.
 */
@UntilDestroy()
@Component({
  selector: 'app-liquidacion-final-generar-dialog',
  templateUrl: './liquidacion-final-generar-dialog.component.html',
  styleUrls: ['./liquidacion-final-generar-dialog.component.scss'],
  // dd/mm/aaaa tipeado: el NativeDateAdapter lo leería como mes/día.
  providers: [{ provide: DateAdapter, useClass: FechaPyDateAdapter }],
})
export class LiquidacionFinalGenerarDialogComponent implements OnInit {

  motivos: MotivoEgreso[] = ['RENUNCIA', 'DESPIDO_JUSTIFICADO', 'DESPIDO_INJUSTIFICADO', 'MUTUO_ACUERDO', 'JUBILACION', 'FALLECIMIENTO', 'OTRO'];

  motivoControl = new FormControl('DESPIDO_INJUSTIFICADO');
  fechaEgresoControl = new FormControl(new Date());
  fechaIngresoControl = new FormControl(null);
  salarioBaseControl = new FormControl(null);
  diasTrabajadosMesControl = new FormControl(null);
  preavisoOtorgadoControl = new FormControl(false);
  preavisoDiasControl = new FormControl(null);
  diasVacacionesControl = new FormControl(null);
  aguinaldoControl = new FormControl(null);
  ipsBaseControl = new FormControl(null);
  descontarIpsControl = new FormControl(true);
  cobrarValesControl = new FormControl(true);
  cobrarConveniosControl = new FormControl(true);
  cobrarPrestamosControl = new FormControl(true);
  descontarPenalizacionesControl = new FormControl(true);

  antiguedadTexto = '';
  /** Egreso del finiquito que ya cobró (reincorporado); null si no hay. */
  finiquitoAnterior: string = null;
  /** Motivo por el que el central no deja calcularlo; se lee en el diálogo. */
  rechazo: string = null;
  cargandoPreview = false;
  /**
   * El ultimo calculo no llego (central sin responder o error de negocio): los campos quedarian
   * vacios o con valores de otra fecha, asi que «Generar» se deshabilita hasta que uno salga bien.
   */
  previewFallo = false;
  /** Numero del ultimo calculo pedido: la respuesta de uno anterior (cambio de fecha rapido) se descarta. */
  private previewPedido = 0;
  generando = false;
  currencyMask = new CurrencyMask();   // formato Gs: sin decimales, miles con "."

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: LiquidacionFinalGenerarDialogData,
    private dialogRef: MatDialogRef<LiquidacionFinalGenerarDialogComponent>,
    private service: LiquidacionFinalService,
    private notificacion: NotificacionSnackbarService
  ) {
    if (data?.motivo != null) { this.motivoControl.setValue(data.motivo); }
    if (data?.fecha != null) { this.fechaEgresoControl.setValue(stringToLocalDate(data.fecha)); }
    if (data?.preavisoOtorgado != null) { this.preavisoOtorgadoControl.setValue(data.preavisoOtorgado); }
  }

  ngOnInit(): void {
    this.cargarPreview(true);
  }

  /** Trae los valores auto y precarga los campos. aplicaPrefill=true respeta los
   *  valores del prefill (regenerar) por sobre el preview. */
  private cargarPreview(aplicaPrefill: boolean) {
    this.cargandoPreview = true;
    this.previewFallo = false;
    this.rechazo = null;
    const pedido = ++this.previewPedido;
    const fecha = dateToString(this.fechaEgresoControl.value);
    this.service.onPreview(this.data.funcionarioId, fecha).pipe(untilDestroyed(this)).subscribe({
      next: (p: any) => {
        if (pedido !== this.previewPedido) { return; }
        this.cargandoPreview = false;
        if (p == null) { this.previewNoCalculado(); return; }
        this.antiguedadTexto = (p.antiguedadAnios || 0) + ' años (' + (p.antiguedadDias || 0) + ' días)';
        this.finiquitoAnterior = p.fechaFiniquitoAnterior;
        this.fechaIngresoControl.setValue(p.fechaIngreso ? stringToLocalDate(p.fechaIngreso) : null);
        this.salarioBaseControl.setValue(p.salarioPromedio);
        this.diasTrabajadosMesControl.setValue(p.diasTrabajadosMes);
        this.diasVacacionesControl.setValue(p.diasVacacionesNoGozadas);
        this.aguinaldoControl.setValue(p.aguinaldoProporcional);
        this.preavisoDiasControl.setValue(p.preavisoDias);
        this.ipsBaseControl.setValue(p.ipsBase);
        // Descontar IPS por defecto según ipsActivo del funcionario (null/true = sí).
        this.descontarIpsControl.setValue(p.ipsActivo !== false);
        if (aplicaPrefill) {
          if (this.data?.salarioBase != null) { this.salarioBaseControl.setValue(this.data.salarioBase); }
          if (this.data?.diasVacaciones != null) { this.diasVacacionesControl.setValue(this.data.diasVacaciones); }
        }
      },
      error: (e: any) => {
        if (pedido !== this.previewPedido) { return; }
        this.cargandoPreview = false;
        if (esRechazoDelServidor(e?.errors)) { this.previewFallo = true; this.rechazo = e.message; return; }
        this.previewNoCalculado();
      }
    });
  }

  private previewNoCalculado() {
    this.previewFallo = true;
    this.notificacion.notification$.next({
      texto: 'No se pudo calcular el finiquito. Cambiá la fecha o reabrí para reintentar.',
      color: NotificacionColor.warn, duracion: 5
    });
  }

  /** Al cambiar la fecha de egreso se recalculan los defaults derivados (antigüedad,
   *  aguinaldo, preaviso). */
  onFechaEgresoChange() {
    this.cargarPreview(false);
  }

  private num(control: FormControl): number {
    const v = control.value;
    return v != null && v !== '' ? Number(v) : null;
  }

  onGenerar() {
    this.generando = true;
    const input = {
      funcionarioId: this.data.funcionarioId,
      motivoEgreso: this.motivoControl.value,
      fechaEgreso: dateToString(this.fechaEgresoControl.value),
      monedaId: this.data.monedaId,
      fechaIngreso: this.fechaIngresoControl.value ? dateToString(this.fechaIngresoControl.value) : null,
      salarioBase: this.num(this.salarioBaseControl),
      diasTrabajadosMes: this.num(this.diasTrabajadosMesControl),
      preavisoOtorgado: this.preavisoOtorgadoControl.value,
      preavisoDias: this.num(this.preavisoDiasControl),
      diasVacaciones: this.num(this.diasVacacionesControl),
      aguinaldo: this.num(this.aguinaldoControl),
      ipsBase: this.num(this.ipsBaseControl),
      descontarIps: this.descontarIpsControl.value,
      cobrarVales: this.cobrarValesControl.value,
      cobrarConvenios: this.cobrarConveniosControl.value,
      cobrarPrestamos: this.cobrarPrestamosControl.value,
      descontarPenalizaciones: this.descontarPenalizacionesControl.value
    };
    this.service.onGenerar(input).pipe(untilDestroyed(this)).subscribe({
      next: res => {
        this.generando = false;
        if (res != null) { this.dialogRef.close(res); }
      },
      // Si el backend rechaza, el botón tiene que volver a habilitarse para reintentar.
      error: () => { this.generando = false; },
    });
  }

  onCancelar() { this.dialogRef.close(); }
}
