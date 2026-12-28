import { Component, Inject, OnInit } from '@angular/core';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { from, of } from 'rxjs';
import { catchError, concatMap, filter, finalize, switchMap, toArray } from 'rxjs/operators';
import { SearchListDialogComponent, SearchListtDialogData } from '../../../../shared/components/search-list-dialog/search-list-dialog.component';
import { RoleService } from '../../../configuracion/roles/role.service';
import { Cargo } from '../cargo.model';
import { CargoService, NotificacionCargo } from '../cargo.service';

export interface NotificacionesCargoDialogData {
  cargo: Cargo;
}

/** Fila del buscador de roles que significa "cualquier rol". */
const SIN_ROL = { id: 0, nombre: 'Sin rol (todos los del cargo)' };

/**
 * Avisos push que recibe quien tenga este cargo en su legajo (y el rol, si la
 * linea lo pide). Las notificaciones personales no se configuran aca.
 */
@UntilDestroy()
@Component({
  selector: 'app-notificaciones-cargo-dialog',
  templateUrl: './notificaciones-cargo-dialog.component.html',
  styleUrls: ['./notificaciones-cargo-dialog.component.scss']
})
export class NotificacionesCargoDialogComponent implements OnInit {

  cargo: Cargo;
  lineas: NotificacionCargo[] = [];
  displayedColumns = ['nombre', 'rol', 'acciones'];
  cargando = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) data: NotificacionesCargoDialogData,
    private dialogRef: MatDialogRef<NotificacionesCargoDialogComponent>,
    private cargoService: CargoService,
    private roleService: RoleService,
    private matDialog: MatDialog
  ) {
    this.cargo = data.cargo;
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar() {
    this.cargoService.onGetNotificacionesCargo(this.cargo.id)
      .pipe(untilDestroyed(this))
      .subscribe(res => this.lineas = res ?? []);
  }

  /** Paso 1: elegir uno o varios avisos. Paso 2: el rol (opcional). Una linea por aviso. */
  onAgregar() {
    this.cargoService.onGetTiposNotificacionAsignables().pipe(
      switchMap(tipos => this.elegir({
        titulo: 'Notificaciones para ' + this.cargo.nombre,
        multiple: true,
        labelAceptar: 'Siguiente',
        query: null,
        tableData: [{ id: 'nombre', nombre: 'Notificación', width: '100%' }],
        inicialData: (tipos ?? []).map(t => ({ id: t.tipo, nombre: t.nombre }))
      })),
      filter((elegidos: any[]) => elegidos?.length > 0),
      switchMap(elegidos => this.roleService.onGetRoles().pipe(
        switchMap(roles => this.elegir({
          titulo: 'Rol requerido (opcional)',
          query: null,
          tableData: [{ id: 'nombre', nombre: 'Rol', width: '100%' }],
          inicialData: [SIN_ROL, ...(roles ?? [])]
        })),
        filter(rol => rol != null),
        switchMap((rol: any) => this.agregarTodos(elegidos.map(e => e.id), rol.id || null))
      )),
      untilDestroyed(this)
    ).subscribe(() => this.cargar());
  }

  /**
   * Una mutation por aviso, en orden. Si una falla (por ejemplo, ya estaba
   * asignada) el central ya mostro el motivo y se sigue con las demas.
   */
  private agregarTodos(tipos: string[], roleId: number | null) {
    this.cargando = true;
    return from(tipos).pipe(
      concatMap(tipo => this.cargoService.onAgregarNotificacionCargo(this.cargo.id, tipo, roleId)
        .pipe(catchError(() => of(null)))),
      toArray(),
      finalize(() => this.cargando = false)
    );
  }

  onQuitar(linea: NotificacionCargo) {
    this.cargoService.onQuitarNotificacionCargo(linea.id)
      .pipe(untilDestroyed(this))
      .subscribe(() => this.cargar());
  }

  onCerrar() {
    this.dialogRef.close();
  }

  private elegir(data: SearchListtDialogData) {
    return this.matDialog.open(SearchListDialogComponent, { data, height: '80vh', width: '50vw', restoreFocus: true })
      .afterClosed();
  }
}
