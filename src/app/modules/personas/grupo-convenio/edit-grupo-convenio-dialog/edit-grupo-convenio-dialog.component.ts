import { Component, Inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { ROLES } from '../../roles/roles.enum';
import { GrupoConvenio } from '../grupo-convenio.model';
import { GrupoConvenioService } from '../grupo-convenio.service';

export interface EditGrupoConvenioData {
  grupo?: GrupoConvenio;
}

/**
 * Alta y edición de un grupo de convenio (#735). El tope pide TESORERIA GESTIONAR y el límite, ADMIN: el central lo
 * exige igual; acá solo se deshabilitan los campos para no ofrecer lo que va a rechazar.
 */
@UntilDestroy()
@Component({
  selector: 'app-edit-grupo-convenio-dialog',
  templateUrl: './edit-grupo-convenio-dialog.component.html',
  styleUrls: ['./edit-grupo-convenio-dialog.component.scss'],
})
export class EditGrupoConvenioDialogComponent {

  form = new FormGroup({
    nombre: new FormControl<string>('', [Validators.required, Validators.maxLength(100)]),
    descripcion: new FormControl<string | null>(null),
    descuentoTopePorcentaje: new FormControl<number | null>(null, [Validators.min(0.01), Validators.max(100)]),
    limiteCredito: new FormControl<number | null>(null, [Validators.min(1)]),
    activo: new FormControl<boolean>(true),
  });
  guardando = false;
  readonly esEdicion: boolean;

  constructor(
    private dialogRef: MatDialogRef<EditGrupoConvenioDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: EditGrupoConvenioData,
    private service: GrupoConvenioService,
    private mainService: MainService,
    private notificacion: NotificacionSnackbarService
  ) {
    const g = data?.grupo;
    this.esEdicion = g?.id != null;
    if (g) {
      this.form.patchValue({
        nombre: g.nombre ?? '',
        descripcion: g.descripcion ?? null,
        descuentoTopePorcentaje: g.descuentoTopePorcentaje ?? null,
        limiteCredito: g.limiteCredito ?? null,
        activo: g.activo !== false,
      });
    }
    const roles = this.mainService.usuarioActual?.roles ?? [];
    const admin = roles.includes(ROLES.ADMIN);
    if (!admin && !roles.includes(ROLES.TESORERIA_GESTIONAR)) this.form.controls.descuentoTopePorcentaje.disable();
    if (!admin) this.form.controls.limiteCredito.disable();
  }

  get titulo(): string {
    return this.esEdicion ? 'Editar grupo de convenio' : 'Nuevo grupo de convenio';
  }

  cancelar(): void {
    this.dialogRef.close();
  }

  guardar(): void {
    if (this.form.invalid || this.guardando) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const grupo = Object.assign(new GrupoConvenio(), this.data?.grupo ?? {}, {
      nombre: v.nombre?.trim(),
      descripcion: v.descripcion?.trim() || null,
      descuentoTopePorcentaje: vacioANull(v.descuentoTopePorcentaje),
      limiteCredito: vacioANull(v.limiteCredito),
      activo: v.activo,
    });
    this.guardando = true;
    this.service.onSave(grupo.toInput()).pipe(untilDestroyed(this)).subscribe({
      next: (res) => {
        this.guardando = false;
        if (res == null) return;
        this.notificacion.openGuardadoConExito();
        this.dialogRef.close({ saved: true });
      },
      // El motivo ya lo mostró el servicio genérico; el diálogo queda abierto para corregir.
      error: () => (this.guardando = false),
    });
  }
}

function vacioANull(v: number | string | null | undefined): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}
