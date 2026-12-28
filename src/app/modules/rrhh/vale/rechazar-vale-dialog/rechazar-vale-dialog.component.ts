import { Component, Inject } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { digitosMoneda } from '../../liquidacion/moneda-item';
import { Vale } from '../vale.model';
import { ValeService } from '../vale.service';

export interface RechazarValeDialogData {
  vale: Vale;
}

/** Rechaza un vale sin pagar (#794). El motivo lo lee el funcionario en su teléfono. */
@UntilDestroy()
@Component({
  selector: 'app-rechazar-vale-dialog',
  templateUrl: './rechazar-vale-dialog.component.html',
  styleUrls: ['./rechazar-vale-dialog.component.scss']
})
export class RechazarValeDialogComponent {

  vale: Vale;
  digitos = '1.0-0';
  enviando = false;
  // El patrón pide algo que no sea espacio: «required» solo da por bueno « ».
  motivoControl = new FormControl('', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]);

  constructor(
    @Inject(MAT_DIALOG_DATA) data: RechazarValeDialogData,
    private dialogRef: MatDialogRef<RechazarValeDialogComponent>,
    private valeService: ValeService
  ) {
    this.vale = data.vale;
    this.digitos = this.vale?.digitos ?? digitosMoneda(this.vale?.moneda);
  }

  onCancelar() {
    this.dialogRef.close(null);
  }

  onRechazar() {
    if (this.motivoControl.invalid || this.enviando) { return; }
    this.enviando = true;
    // El aviso de error (negocio o red) ya lo muestra GenericCrudService.onSaveCustom.
    this.valeService.onRechazar(this.vale.id, this.motivoControl.value.trim())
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
