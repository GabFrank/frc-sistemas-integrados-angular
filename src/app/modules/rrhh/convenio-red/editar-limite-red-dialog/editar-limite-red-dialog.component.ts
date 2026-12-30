import { Component, Inject } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { CurrencyMask } from '../../../../commons/core/utils/numbersUtils';
import { creditoVisible, LimiteRed } from '../convenio-red.model';

/** Pide el crédito nuevo de un funcionario en una empresa de la red. Devuelve el monto; null si se cancela. */
@Component({
  selector: 'app-editar-limite-red-dialog',
  templateUrl: './editar-limite-red-dialog.component.html',
})
export class EditarLimiteRedDialogComponent {
  mascara = new CurrencyMask();
  actual: number;
  pendiente: number;
  /** Arranca vacío: con la máscara de moneda, escribir sobre un monto precargado lo agregaba en vez de reemplazarlo. */
  monto = new FormControl<number>(null, [Validators.required, Validators.min(0)]);

  constructor(
    private dialogRef: MatDialogRef<EditarLimiteRedDialogComponent, number>,
    @Inject(MAT_DIALOG_DATA) public data: LimiteRed
  ) {
    this.actual = creditoVisible(data);
    this.pendiente = +data.pendiente || 0;
  }

  /** Igual al ya asignado no hay nada que mandar, salvo que el envío anterior haya fallado o allá figure otro monto. */
  get puedeGuardar(): boolean {
    if (this.monto.invalid || this.monto.value == null) { return false; }
    const d = this.data;
    const mismo = d.limite_asignado != null && +d.limite_asignado === this.monto.value;
    return !mismo || d.envio === 'ERROR' || (d.credito_actual != null && +d.credito_actual !== this.monto.value);
  }

  guardar(): void {
    if (this.puedeGuardar) { this.dialogRef.close(Math.round(this.monto.value)); }
  }

  cancelar(): void {
    this.dialogRef.close(null);
  }
}
