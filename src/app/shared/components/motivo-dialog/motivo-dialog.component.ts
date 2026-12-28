import { Component, Inject } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

export interface MotivoDialogData {
  titulo: string;
  mensaje: string;
  /** Texto secundario: qué pasa al confirmar. */
  detalle?: string;
  etiqueta?: string;
  botonConfirmar: string;
  /** Cabecera roja. Default: true (cancelar/devolver deshacen un documento). */
  peligro?: boolean;
  /** Deja confirmar sin escribir: cierra con ''. */
  opcional?: boolean;
  /** Letras como máximo. Default: sin límite. */
  maximo?: number;
  /** Para un texto que lee otra persona: cierra como se escribió. */
  sinMayusculas?: boolean;
}

/**
 * Pide un motivo (obligatorio, salvo `opcional`) antes de una acción que cambia el estado de un documento
 * (cancelar, devolver). Cierra con el motivo en mayúsculas (salvo `sinMayusculas`), o con null si el usuario vuelve atrás.
 */
@Component({
  selector: 'app-motivo-dialog',
  templateUrl: './motivo-dialog.component.html',
  styleUrls: ['./motivo-dialog.component.scss'],
})
export class MotivoDialogComponent {
  // El pattern rechaza un motivo hecho solo de espacios.
  motivoControl = new FormControl('', [Validators.required, Validators.pattern(/\S/)]);
  etiqueta: string;

  constructor(
    private dialogRef: MatDialogRef<MotivoDialogComponent, string | null>,
    @Inject(MAT_DIALOG_DATA) public data: MotivoDialogData,
  ) {
    this.etiqueta = data.etiqueta || 'Motivo';
    if (data.opcional) this.motivoControl.clearValidators();
    if (data.maximo) this.motivoControl.addValidators(Validators.maxLength(data.maximo));
    this.motivoControl.updateValueAndValidity();
    this.tono = data.peligro === false ? 'normal' : 'peligro';
  }

  tono: 'normal' | 'peligro' = 'peligro';

  onConfirmar(): void {
    if (this.motivoControl.invalid) return;
    const texto = (this.motivoControl.value || '').trim();
    this.dialogRef.close(this.data.sinMayusculas ? texto : texto.toUpperCase());
  }

  onVolver(): void {
    this.dialogRef.close(null);
  }
}
