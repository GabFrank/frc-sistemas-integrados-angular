import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { MainService } from '../../../../main.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { Cargo } from '../cargo.model';
import { CargoService } from '../cargo.service';
import { EditCargoDialogComponent } from '../edit-cargo-dialog/edit-cargo-dialog.component';
import { NotificacionesCargoDialogComponent } from '../notificaciones-cargo-dialog/notificaciones-cargo-dialog.component';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { BuscadorService } from '../../../../shared/services/buscador.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { filter, switchMap } from 'rxjs/operators';

/**
 * ABM de cargos. El backend ya existia entero (CargoGraphQL); lo que faltaba era esta
 * pantalla, asi que los cargos solo se podian crear tocando la base.
 */
@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-list-cargo',
  templateUrl: './list-cargo.component.html'
})
export class ListCargoComponent implements OnInit {

  displayedColumns = ['nombre', 'descripcion', 'sueldoBase', 'supervisadoPor', 'acciones'];
  textoControl = new FormControl(null);

  pag = new PaginacionLista<Cargo>({
    cargar: (page, size) => this.cargoService.onGetAllWithPage(page, size, this.textoControl.value || null),
    pageSize: 25,
  });

  constructor(
    private cargoService: CargoService,
    public mainService: MainService,
    private dialog: MatDialog,
    private dialogosService: DialogosService,
    private buscadorService: BuscadorService,
    private notificacionSnackbar: NotificacionSnackbarService
  ) { }

  ngOnInit(): void {
    this.onFiltrar();
  }

  /** Un filtro nuevo vuelve a la primera pagina: la actual puede no existir con menos resultados. */
  onFiltrar() {
    this.pag.filtrar();
  }

  onResetFiltro() {
    this.textoControl.setValue(null);
    this.onFiltrar();
  }

  onNuevo() {
    this.dialog.open(EditCargoDialogComponent, { width: '520px', disableClose: true })
      .afterClosed().pipe(untilDestroyed(this)).subscribe(res => { if (res != null) this.pag.recargar(); });
  }

  /**
   * El mismo cargo a varios funcionarios: buscador generico con casillas (la seleccion se mantiene al
   * buscar y paginar) y confirmacion, que avisa cuantos ya tienen otro cargo y lo van a perder.
   */
  onAsignarCargo(cargo: Cargo) {
    this.buscadorService.abrir('funcionario', {
      titulo: 'Asignar el cargo ' + cargo.nombre,
      soloActivos: true,
      multiple: true,
      labelAceptar: 'Asignar'
    }).pipe(
      filter((elegidos: any[]) => Array.isArray(elegidos) && elegidos.length > 0),
      switchMap((elegidos: any[]) => {
        const conOtroCargo = elegidos.filter(f => f?.cargo?.id != null && f.cargo.id !== cargo.id).length;
        const mensaje = 'Se asigna el cargo ' + cargo.nombre + ' a ' + elegidos.length
          + (elegidos.length === 1 ? ' funcionario.' : ' funcionarios.');
        const detalle = conOtroCargo > 0
          ? conOtroCargo + (conOtroCargo === 1 ? ' ya tiene otro cargo, que se reemplaza.' : ' ya tienen otro cargo, que se reemplaza.')
          : null;
        return this.dialogosService.confirm('Asignar cargo', mensaje, detalle, null, true, 'Asignar', 'Cancelar').pipe(
          filter(res => res === true),
          switchMap(() => this.cargoService.onAsignarCargoFuncionarios(cargo.id, elegidos.map(f => f.id)))
        );
      }),
      untilDestroyed(this)
    ).subscribe(cambiados => {
      if (cambiados != null) {
        this.notificacionSnackbar.openSucess(cambiados === 0
          ? 'Todos ya tenían el cargo ' + cargo.nombre
          : 'Cargo asignado a ' + cambiados + (cambiados === 1 ? ' funcionario' : ' funcionarios'));
      }
    });
  }

  /** Avisos push que recibe quien tenga este cargo (con rol opcional). */
  onNotificaciones(cargo: Cargo) {
    this.dialog.open(NotificacionesCargoDialogComponent, { data: { cargo }, width: '60%' });
  }

  onEditar(cargo: Cargo) {
    this.dialog.open(EditCargoDialogComponent, { data: { cargo }, width: '520px', disableClose: true })
      .afterClosed().pipe(untilDestroyed(this)).subscribe(res => { if (res != null) this.pag.recargar(); });
  }

  onEliminar(cargo: Cargo) {
    this.dialogosService.confirm(
      'Eliminar cargo', '¿Desea eliminar el cargo ' + cargo.nombre + '?',
      'Si hay funcionarios con este cargo, historico o subcargos, el backend lo rechaza y te lo dice.',
      null, true, 'Sí', 'No'
    ).pipe(untilDestroyed(this)).subscribe(res => {
      if (res === true) {
        this.cargoService.onDelete(cargo.id)
          .pipe(untilDestroyed(this)).subscribe(ok => { if (ok) this.pag.recargar(); });
      }
    });
  }
}
