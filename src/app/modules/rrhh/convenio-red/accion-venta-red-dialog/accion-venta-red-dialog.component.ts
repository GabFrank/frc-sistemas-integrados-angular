import { Component, Inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AccionVentaRed, MOTIVOS_RECLAMO, VentaRed } from '../convenio-red.model';

export interface AccionVentaRedData {
  accion: AccionVentaRed;
  venta: VentaRed;
}

/** Lo que devuelve el diálogo al confirmar; null si se cancela. */
export interface AccionVentaRedResultado {
  motivo?: string;
  nota?: string;
  monto?: string;
  evidencia?: string;
  funcionarioId?: number;
}

const TITULOS: Record<AccionVentaRed, string> = {
  RECLAMAR: 'Reclamar la compra',
  RETIRAR_RECLAMO: 'Retirar el reclamo',
  NO_DESCONTAR: 'No descontar al funcionario',
  VINCULAR: 'Asignar a un funcionario',
  CORREGIR: 'Corregir el monto',
  RECHAZAR_RECLAMO: 'Rechazar el reclamo',
};

const AYUDAS: Record<AccionVentaRed, string> = {
  RECLAMAR: 'Mientras esté en reclamo no se descuenta. La otra empresa puede corregirla, anularla o rechazar el reclamo.',
  RETIRAR_RECLAMO: 'La compra vuelve a quedar vigente y entra en el próximo descuento.',
  NO_DESCONTAR: 'La empresa asume la compra: no se descuenta al funcionario, pero la deuda con la otra empresa se mantiene. ATENCIÓN: no se puede deshacer desde el sistema; si fue un error, avisá al administrador del convenio.',
  VINCULAR: 'Indicá el número de funcionario al que corresponde esta compra.',
  CORREGIR: 'El monto nuevo se avisa a la otra empresa en el momento.',
  RECHAZAR_RECLAMO: 'Indicá el respaldo (ticket firmado, comprobante). La compra vuelve a quedar vigente.',
};

@Component({
  selector: 'app-accion-venta-red-dialog',
  templateUrl: './accion-venta-red-dialog.component.html',
})
export class AccionVentaRedDialogComponent {
  motivos = MOTIVOS_RECLAMO;
  titulo: string;
  ayuda: string;
  form = new FormGroup({
    motivo: new FormControl(null),
    nota: new FormControl(null),
    monto: new FormControl(null),
    evidencia: new FormControl(null),
    funcionarioId: new FormControl(null),
  });

  constructor(
    private dialogRef: MatDialogRef<AccionVentaRedDialogComponent, AccionVentaRedResultado>,
    @Inject(MAT_DIALOG_DATA) public data: AccionVentaRedData
  ) {
    this.titulo = TITULOS[data.accion];
    this.ayuda = AYUDAS[data.accion];
    const c = this.form.controls;
    switch (data.accion) {
      case 'RECLAMAR': c.motivo.setValidators(Validators.required); break;
      case 'NO_DESCONTAR': c.motivo.setValidators([Validators.required, Validators.minLength(5)]); break;
      case 'CORREGIR':
        c.monto.setValidators([Validators.required, Validators.pattern(/^\d+(\.\d{1,2})?$/)]);
        c.motivo.setValidators([Validators.required, Validators.minLength(5)]);
        break;
      case 'RECHAZAR_RECLAMO': c.evidencia.setValidators([Validators.required, Validators.minLength(5)]); break;
      case 'VINCULAR': c.funcionarioId.setValidators([Validators.required, Validators.min(1)]); break;
    }
  }

  confirmar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.value;
    this.dialogRef.close({
      motivo: v.motivo ? String(v.motivo).trim() : undefined,
      nota: v.nota ? String(v.nota).trim() : undefined,
      monto: v.monto != null ? String(v.monto).trim() : undefined,
      evidencia: v.evidencia ? String(v.evidencia).trim() : undefined,
      funcionarioId: v.funcionarioId != null ? +v.funcionarioId : undefined,
    });
  }

  cancelar(): void {
    this.dialogRef.close(null);
  }
}
