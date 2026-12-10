import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { GrupoConvenio } from '../grupo-convenio.model';
import { GrupoConvenioService } from '../grupo-convenio.service';
import { EditGrupoConvenioDialogComponent } from '../edit-grupo-convenio-dialog/edit-grupo-convenio-dialog.component';

/** Lista de grupos de convenio (#735): alta, edición y baja (con clientes, queda inactivo). */
@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-list-grupo-convenio',
  templateUrl: './list-grupo-convenio.component.html',
  styleUrls: ['./list-grupo-convenio.component.scss'],
})
export class ListGrupoConvenioComponent implements OnInit {

  titulo = 'Grupos de convenio';

  textoControl = new FormControl<string | null>(null);
  /** null = todos, true = activos, false = inactivos. */
  estadoControl = new FormControl<boolean | null>(null);

  displayedColumns = ['nombre', 'descripcion', 'tope', 'limite', 'clientes', 'activo', 'acciones'];

  pag = new PaginacionLista<GrupoConvenio>({
    cargar: (page, size) => this.service.onSearch(this.textoControl.value, this.estadoControl.value, page, size),
    pageSize: 25,
    alFallar: () => this.notificacion.openAlgoSalioMal('Error al cargar los grupos de convenio'),
  });

  constructor(
    private service: GrupoConvenioService,
    private dialog: MatDialog,
    private dialogos: DialogosService,
    private notificacion: NotificacionSnackbarService
  ) {}

  ngOnInit(): void {
    this.pag.filtrar();
  }

  onFilter(): void {
    this.pag.filtrar();
  }

  onResetFiltro(): void {
    this.textoControl.setValue(null);
    this.estadoControl.setValue(null);
    this.pag.filtrar();
  }

  onAdd(): void {
    this.abrir(undefined);
  }

  onEditar(grupo: GrupoConvenio): void {
    this.abrir(grupo);
  }

  private abrir(grupo?: GrupoConvenio): void {
    this.dialog
      .open(EditGrupoConvenioDialogComponent, { width: '560px', data: { grupo } })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        if (res?.saved) this.pag.recargar();
      });
  }

  onEliminar(grupo: GrupoConvenio): void {
    if (grupo?.id == null) return;
    this.dialogos
      .confirm('Atención!!', `¿Eliminar el grupo ${grupo.nombre}?`, 'Si tiene clientes, queda inactivo en lugar de borrarse.')
      .pipe(untilDestroyed(this))
      .subscribe((ok) => {
        if (ok !== true) return;
        this.service.onDelete(grupo.id).pipe(untilDestroyed(this)).subscribe({
          next: (borrado) => {
            if (borrado === false) this.notificacion.openWarn('El grupo tiene clientes: quedó inactivo.', 5);
            else if (borrado === true) this.notificacion.openSucess('Grupo eliminado.');
            this.pag.recargar();
          },
          error: () => this.pag.recargar(),
        });
      });
  }
}
