import { Component, Inject, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { CajaVirtual } from '../caja-virtual.model';
import { CajaSinRetiro, formatMontosRetiro, nombreCajaSinRetiro } from '../../retiro/retiro.model';
import { RetiroService } from '../../retiro/retiro.service';
import { Moneda } from '../../moneda/moneda.model';
import { MonedaService } from '../../moneda/moneda.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { NotificacionColor, NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';

export interface IngresarCajaSinRetiroDialogData {
  cajaVirtual: CajaVirtual;
  caja: CajaSinRetiro;
}

/** Las monedas del retiro (Gs, R$, US$): las mismas que muestra el aviso de lo ingresado. */
const MONEDAS_DEL_RETIRO = [1, 2, 3];

interface FilaMonto { moneda: Moneda; control: FormControl<number>; opciones: any; }

/**
 * Carga los montos que llegaron de una caja del PDV que cerró sin retiros (por ejemplo, sin luz en la sucursal).
 * Cierra con true si el central los ingresó; un rechazo lo avisa el servicio y el diálogo queda abierto.
 */
@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-ingresar-caja-sin-retiro-dialog',
  templateUrl: './ingresar-caja-sin-retiro-dialog.component.html',
  styleUrls: ['./ingresar-caja-sin-retiro-dialog.component.scss']
})
export class IngresarCajaSinRetiroDialogComponent implements OnInit {

  static readonly TOPE_OBSERVACION = 200;

  titulo = '';
  filas: FilaMonto[] = [];
  observacionControl = new FormControl('');
  isSaving = false;
  /** La pregunta de confirmación está abierta: un doble clic no abre otra. */
  private confirmando = false;

  constructor(
    private dialogRef: MatDialogRef<IngresarCajaSinRetiroDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: IngresarCajaSinRetiroDialogData,
    private retiroService: RetiroService,
    private monedaService: MonedaService,
    private dialogosService: DialogosService,
    private notificacion: NotificacionSnackbarService,
  ) {}

  ngOnInit(): void {
    this.titulo = nombreCajaSinRetiro(this.data.caja);
    this.monedaService.onGetAll().pipe(untilDestroyed(this)).subscribe(res => {
      if (res == null) {
        this.notificacion.openWarn('No se pudieron cargar las monedas: cerrá y volvé a abrir.', 5);
        return;
      }
      this.filas = res.filter(m => MONEDAS_DEL_RETIRO.includes(Number(m.id)))
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map(m => ({
          moneda: m,
          control: new FormControl<number>(null),
          opciones: this.monedaService.currencyOptionsMontoPositivo(m, { allowZero: true }),
        }));
      this.filas.forEach(f => f.control.valueChanges.pipe(untilDestroyed(this))
        .subscribe(() => this.hayMontos = this.montos().length > 0));
    });
  }

  /** Lo que se manda: solo las monedas con monto. */
  montos(): { monedaId: number; monto: number }[] {
    return this.filas
      .filter(f => (f.control.value || 0) > 0)
      .map(f => ({ monedaId: Number(f.moneda.id), monto: f.control.value }));
  }

  /** Hay algo para ingresar: lo recalcula cada cambio de monto (el template no llama funciones). */
  hayMontos = false;

  onIngresar() {
    const montos = this.montos();
    if (this.isSaving || this.confirmando || !montos.length) return;
    this.confirmando = true;
    const porId = new Map(montos.map(m => [m.monedaId, m.monto]));
    const resumen = formatMontosRetiro({ retiroGs: porId.get(1), retiroRs: porId.get(2), retiroDs: porId.get(3) });
    const obs = (this.observacionControl.value || '').trim().slice(0, IngresarCajaSinRetiroDialogComponent.TOPE_OBSERVACION);
    this.dialogosService.confirm(
      'Ingresar caja sin retiro',
      `¿Ingresar ${resumen} a ${this.data.cajaVirtual?.nombre}?`,
      'Si la sucursal estuvo sin luz o sin red, el retiro puede no haber llegado todavía: confirmalo con la sucursal.',
      null, true, 'Sí, ingresar', 'No',
    ).pipe(
      switchMap(ok => {
        this.confirmando = false;
        if (ok !== true) return of(null);
        this.isSaving = true;
        return this.retiroService.onIngresarCajaSinRetiro(this.data.caja.cajaId, this.data.caja.sucursalId,
          this.data.cajaVirtual.id, montos, obs || null);
      }),
      untilDestroyed(this),
    ).subscribe({
      next: res => {
        if (!this.isSaving) return;
        this.isSaving = false;
        if (res == null) return;
        this.notificacion.notification$.next({
          texto: `${this.titulo} ingresada a ${this.data.cajaVirtual?.nombre}`, color: NotificacionColor.success, duracion: 3,
        });
        this.dialogRef.close(true);
      },
      // El motivo del rechazo ya lo avisó onSaveCustom; el diálogo queda abierto para corregir.
      error: () => { this.isSaving = false; },
    });
  }

  onCancel() {
    this.dialogRef.close(null);
  }
}
