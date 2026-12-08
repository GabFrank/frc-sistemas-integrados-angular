import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { from, of } from 'rxjs';
import { concatMap, map, switchMap, toArray } from 'rxjs/operators';
import { ElectronService } from '../../../../commons/core/electron/electron.service';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { ConfiguracionService } from '../../../../shared/services/configuracion.service';
import { ImpresionPosService } from '../../../../shared/services/impresion-pos/impresion-pos.service';
import { ROLES } from '../../../personas/roles/roles.enum';
import { ComboDialogComponent, ComboDialogData } from '../combo-dialog/combo-dialog.component';
import { ComboVentasDialogComponent } from '../combo-ventas-dialog/combo-ventas-dialog.component';
import { Combo } from '../combo.model';
import { ComboService } from '../combo.service';

/** Fila ya resuelta: el template no llama funciones (regla del repo). */
interface FilaCombo {
  combo: Combo;
  sucursales: string;
  items: number;
  /** Suma a precio principal de hoy. */
  suma: number;
  /** El precio propio ya no rebaja: la suma de hoy es menor o igual (el PDV cobra la suma). */
  precioSinEfecto: boolean;
}

@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-list-combo',
  templateUrl: './list-combo.component.html',
  styleUrls: ['./list-combo.component.scss'],
})
export class ListComboComponent implements OnInit {
  displayedColumns = ['id', 'codigo', 'descripcion', 'items', 'precio', 'sucursales', 'activo', 'usuario', 'acciones'];
  textoControl = new FormControl<string>(null);
  soloActivosControl = new FormControl<boolean>(true);
  copiasControl = new FormControl<number>(1);
  puedeEditar = false;
  imprimiendo = false;

  pag = new PaginacionLista<FilaCombo>({
    cargar: (page, size) => this.service.onFiltrar(this.armarParams(page, size)).pipe(
      map((res) => res && { getTotalElements: res.getTotalElements ?? 0, getContent: this.aFilas(res.getContent ?? []) })
    ),
    pageSize: 15,
    alFallar: () => this.notificacion.openWarn('No se pudieron cargar los combos: volvé a intentar.', 5),
  });

  constructor(
    private service: ComboService,
    private matDialog: MatDialog,
    private mainService: MainService,
    private notificacion: NotificacionSnackbarService,
    private configService: ConfiguracionService,
    private impresionPos: ImpresionPosService,
    private electronService: ElectronService
  ) {}

  ngOnInit(): void {
    this.puedeEditar = this.mainService.tieneAlgunRol([ROLES.EDITAR_PRODUCTOS]);
    this.onFilter();
  }

  private armarParams(page: number, size: number): any {
    const params: any = { page, size };
    if (this.textoControl.value?.trim()) params.texto = this.textoControl.value.trim();
    if (this.soloActivosControl.value) params.activo = true;
    return params;
  }

  private aFilas(combos: Combo[]): FilaCombo[] {
    return combos.map((combo) => ({
      combo,
      sucursales: combo.todasSucursales !== false
        ? 'TODAS'
        : (combo.sucursales ?? []).map((s) => s.nombre).join(', ').toUpperCase() || 'NINGUNA',
      items: combo.comboItens?.length ?? 0,
      ...ListComboComponent.precios(combo),
    }));
  }

  private static precios(combo: Combo): { suma: number; precioSinEfecto: boolean } {
    const suma = (combo.comboItens ?? []).reduce(
      (s, i) => s + (i.presentacion?.precioPrincipal?.precio ?? 0) * (+i.cantidad || 0), 0);
    return { suma, precioSinEfecto: combo.precio != null && suma <= combo.precio };
  }

  /** Filtrar vuelve siempre a la página 1. */
  onFilter(): void {
    this.pag.filtrar();
  }

  onLimpiarFiltros(): void {
    this.textoControl.setValue(null);
    this.soloActivosControl.setValue(true);
    this.onFilter();
  }

  onNuevo(): void {
    this.abrir(null);
  }

  onAbrir(fila: FilaCombo): void {
    this.abrir(fila.combo);
  }

  private abrir(combo: Combo): void {
    const data: ComboDialogData = { combo, puedeEditar: this.puedeEditar };
    this.matDialog
      .open(ComboDialogComponent, { data, width: '900px', maxWidth: '95vw', disableClose: true })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((guardado) => {
        if (guardado != null) this.pag.recargar();
      });
  }

  onBorrar(fila: FilaCombo): void {
    if (!this.puedeEditar) return;
    this.service.onBorrar(fila.combo).pipe(untilDestroyed(this)).subscribe((ok) => {
      if (ok) this.pag.recargar();
    });
  }

  /** Cuántos combos se vendieron por sucursal (por defecto, en el mes en curso). */
  onVentas(fila: FilaCombo): void {
    this.matDialog.open(ComboVentasDialogComponent, { data: fila.combo, width: '820px', maxWidth: '95vw' });
  }

  /** El central arma el ticket (productos, totales y código de barras) y sale N veces por la impresora USB local. */
  onImprimir(fila: FilaCombo): void {
    if (!this.electronService.isElectron) {
      this.notificacion.openWarn('Imprimir el ticket solo funciona en la aplicación de escritorio.', 4);
      return;
    }
    if (!this.configService.getConfig()?.impresoraLocal) {
      this.notificacion.openWarn('Esta PC no tiene impresora USB local (Configuración > Imprimir desde esta PC > CONFIGURAR).', 6);
      return;
    }
    const copias = Math.min(Math.max(Math.floor(+this.copiasControl.value || 1), 1), 50);
    const combo = fila.combo;
    this.imprimiendo = true;
    this.service
      .onTicket(combo.id, this.impresionPos.local)
      .pipe(
        switchMap((base64) =>
          base64
            ? from(Array.from({ length: copias })).pipe(
                concatMap(() => this.impresionPos.imprimir(base64, 'El ticket del combo', false)),
                toArray()
              )
            : of([] as boolean[])
        ),
        untilDestroyed(this)
      )
      .subscribe({
        next: (salieron) => {
          this.imprimiendo = false;
          const ok = salieron.filter((s) => s).length;
          if (ok === copias) {
            this.notificacion.openSucess(`Ticket ${combo.codigo} impreso (${copias})`, 3);
          } else if (!salieron.length) {
            this.notificacion.openWarn('El servidor no devolvió el ticket del combo.', 6);
          } else {
            this.notificacion.openWarn(`Salieron ${ok} de ${copias} tickets: revisá la impresora.`, 6);
          }
        },
        error: (e) => {
          this.imprimiendo = false;
          this.notificacion.openWarn(`No se pudo armar el ticket del combo: ${e?.message || 'el servidor no responde'}.`, 6);
        },
      });
  }
}
