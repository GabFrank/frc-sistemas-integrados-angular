import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { from } from 'rxjs';
import { concatMap, map, toArray } from 'rxjs/operators';
import { ElectronService } from '../../../../commons/core/electron/electron.service';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { ConfiguracionService } from '../../../../shared/services/configuracion.service';
import { ThermalPrinterService } from '../../../configuracion/thermal-printer/thermal-printer.service';
import { ROLES } from '../../../personas/roles/roles.enum';
import { ComboDialogComponent, ComboDialogData } from '../combo-dialog/combo-dialog.component';
import { Combo } from '../combo.model';
import { ComboService } from '../combo.service';

/** Fila ya resuelta: el template no llama funciones (regla del repo). */
interface FilaCombo {
  combo: Combo;
  sucursales: string;
  items: number;
}

@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-list-combo',
  templateUrl: './list-combo.component.html',
  styleUrls: ['./list-combo.component.scss'],
})
export class ListComboComponent implements OnInit {
  displayedColumns = ['id', 'codigo', 'descripcion', 'items', 'sucursales', 'activo', 'usuario', 'acciones'];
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
    private thermalPrinterService: ThermalPrinterService,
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
    }));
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

  /** El ticket que va en la canasta: código de barras y descripción, por la impresora de tickets de esta PC. */
  onImprimir(fila: FilaCombo): void {
    if (!this.electronService.isElectron) {
      this.notificacion.openWarn('Imprimir el ticket solo funciona en la aplicación de escritorio.', 4);
      return;
    }
    const impresora = (this.configService.getConfig()?.printers?.ticket || '').trim();
    if (!impresora) {
      this.notificacion.openWarn('Esta PC no tiene impresora de tickets configurada (Configuración > Impresoras).', 5);
      return;
    }
    const copias = Math.min(Math.max(Math.floor(+this.copiasControl.value || 1), 1), 50);
    const combo = fila.combo;
    this.imprimiendo = true;
    from(Array.from({ length: copias }))
      .pipe(
        concatMap(() => this.thermalPrinterService.printBarcodeLabel(impresora, combo.codigo, 'CODE128', true, false, combo.descripcion)),
        toArray(),
        untilDestroyed(this)
      )
      .subscribe((resultados) => {
        this.imprimiendo = false;
        const fallo = resultados.find((r) => !r?.success);
        if (fallo) {
          this.notificacion.openWarn(`No se pudo imprimir el ticket: ${fallo.error || 'error desconocido'}`, 6);
        } else {
          this.notificacion.openSucess(`Ticket ${combo.codigo} impreso (${copias})`, 3);
        }
      });
  }
}
