import { Component, Inject } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { CurrencyMask } from '../../../../commons/core/utils/numbersUtils';
import { digitosMoneda } from '../../liquidacion/moneda-item';
import { Vale } from '../vale.model';
import { ValeService } from '../vale.service';

export interface CambiarMontoValeDialogData {
  vale: Vale;
}

/** RRHH aprueba menos de lo pedido desde la app (#794). Nunca más: el tope lo controla también el central. */
@UntilDestroy()
@Component({
  selector: 'app-cambiar-monto-vale-dialog',
  templateUrl: './cambiar-monto-vale-dialog.component.html',
  styleUrls: ['./cambiar-monto-vale-dialog.component.scss']
})
export class CambiarMontoValeDialogComponent {

  vale: Vale;
  digitos = '1.0-0';
  enviando = false;
  // Los vales pedidos desde la app son siempre en guaraníes.
  mascara = new CurrencyMask().currencyOptionsGuarani;
  montoControl: FormControl;

  constructor(
    @Inject(MAT_DIALOG_DATA) data: CambiarMontoValeDialogData,
    private dialogRef: MatDialogRef<CambiarMontoValeDialogComponent>,
    private valeService: ValeService
  ) {
    this.vale = data.vale;
    this.digitos = this.vale.digitos ?? digitosMoneda(this.vale.moneda);
    this.montoControl = new FormControl(this.vale.monto,
      [Validators.required, Validators.min(1), Validators.max(this.vale.montoSolicitado)]);
  }

  onCancelar() {
    this.dialogRef.close(null);
  }

  onGuardar() {
    if (this.montoControl.invalid || this.enviando) { return; }
    if (this.montoControl.value === this.vale.monto) { this.dialogRef.close(null); return; }
    this.enviando = true;
    // El aviso de error (negocio o red) ya lo muestra GenericCrudService.onSaveCustom.
    this.valeService.onCambiarMonto(this.vale.id, this.montoControl.value)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: res => {
          this.enviando = false;
          if (res != null) { this.dialogRef.close(res); }
        },
        error: () => { this.enviando = false; }
      });
  }
}
