import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { map } from 'rxjs/operators';
import { dateToString } from '../../../../commons/core/utils/dateUtils';
import { digitosMoneda } from '../../liquidacion/moneda-item';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService, NotificacionColor } from '../../../../notificacion-snackbar.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { ReportesRrhhService } from '../../reportes/reportes-rrhh.service';
import { ImpresionService } from '../../../../shared/components/imprimir/impresion.service';
import { Vale } from '../vale.model';
import { ValeService } from '../vale.service';
import { EditValeDialogComponent } from '../edit-vale-dialog/edit-vale-dialog.component';
import { ConfirmarValeDialogComponent } from '../confirmar-vale-dialog/confirmar-vale-dialog.component';
import { CambiarMontoValeDialogComponent } from '../cambiar-monto-vale-dialog/cambiar-monto-vale-dialog.component';
import { RechazarValeDialogComponent } from '../rechazar-vale-dialog/rechazar-vale-dialog.component';
import { ValeCuotasDialogComponent } from '../vale-cuotas-dialog/vale-cuotas-dialog.component';


@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-list-vale',
  templateUrl: './list-vale.component.html',
  styleUrls: ['./list-vale.component.scss']
})
export class ListValeComponent implements OnInit {

  displayedColumns = ['fecha', 'funcionario', 'motivo', 'monto', 'cuotas', 'pendiente', 'moneda', 'esAdelanto', 'estado', 'acciones'];

  funcionarioControl = new FormControl(null);
  estadoControl = new FormControl(null);
  desdeControl = new FormControl(null);
  hastaControl = new FormControl(null);

  estadoOpciones = ['SOLICITADO', 'CONFIRMADO', 'ANULADO', 'DESCONTADO'];

  /** Paginada en el central (#772): gana la última página pedida; si falla, vuelve a la anterior. */
  // R$ 100 se lee 100,00: cada fila con los decimales de su moneda.
  pag = new PaginacionLista<Vale>({
    cargar: (page, size) => this.valeService.onGetPage(
      page,
      size,
      this.funcionarioControl.value,
      this.estadoControl.value,
      dateToString(this.desdeControl.value, 'yyyy-MM-dd'),
      dateToString(this.hastaControl.value, 'yyyy-MM-dd')
    ).pipe(
      map(res => res && { getTotalElements: res.getTotalElements, getContent: (res.getContent || []).map(v => ({
        ...v, digitos: digitosMoneda(v.moneda), bajado: v.montoSolicitado > v.monto
      })) })
    ),
    pageSize: 25,
  });

  // Gating por rol: el backend exige RRHH APROBAR para confirmar y RRHH GESTIONAR
  // para crear/anular. Se calculan una sola vez para no llamar funciones desde el HTML.
  puedeAprobar = false;
  puedeGestionar = false;
  puedeRechazar = false;

  constructor(
    private valeService: ValeService,
    public mainService: MainService,
    private dialog: MatDialog,
    private dialogosService: DialogosService,
    private notificacion: NotificacionSnackbarService,
    private reportesRrhhService: ReportesRrhhService,
    private impresionService: ImpresionService
  ) { }

  onVerRecibo(row: Vale) {
    this.impresionService.imprimir('Recibo vale ' + row.id,
      (anchoMm, escpos) => this.reportesRrhhService.onReciboVale(row.id, anchoMm, escpos));
  }

  ngOnInit(): void {
    this.puedeAprobar = this.mainService.tieneAlgunRol(['RRHH APROBAR']);
    this.puedeGestionar = this.mainService.tieneAlgunRol(['RRHH GESTIONAR']);
    this.puedeRechazar = this.puedeAprobar || this.puedeGestionar;
    this.buscar();
  }

  // Un filtro nuevo arranca en la página 1: la página actual puede no existir en el resultado filtrado.
  onFiltrar() {
    this.pag.filtrar();
  }

  /** Repite la página a la vista (al abrir, tras guardar o borrar). */
  buscar() {
    this.pag.recargar();
  }

  onFuncionarioSelected(id: number) {
    this.funcionarioControl.setValue(id);
    this.onFiltrar();
  }

  onResetFiltro() {
    this.funcionarioControl.setValue(null);
    this.estadoControl.setValue(null);
    this.desdeControl.setValue(null);
    this.hastaControl.setValue(null);
    this.onFiltrar();
  }


  onNuevo() {
    this.dialog.open(EditValeDialogComponent, {
      data: { funcionarioId: this.funcionarioControl.value },
      width: '560px', disableClose: true
    }).afterClosed().pipe(untilDestroyed(this)).subscribe(res => { if (res != null) this.buscar(); });
  }

  onConfirmar(vale: Vale) {
    this.dialog.open(ConfirmarValeDialogComponent, { data: { vale }, width: '480px', disableClose: true })
      .afterClosed().pipe(untilDestroyed(this)).subscribe(res => { if (res != null) this.buscar(); });
  }

  onCambiarMonto(vale: Vale) {
    this.dialog.open(CambiarMontoValeDialogComponent, { data: { vale }, width: '480px', disableClose: true })
      .afterClosed().pipe(untilDestroyed(this)).subscribe(res => { if (res != null) this.buscar(); });
  }

  onRechazar(vale: Vale) {
    this.dialog.open(RechazarValeDialogComponent, { data: { vale }, width: '480px', disableClose: true })
      .afterClosed().pipe(untilDestroyed(this)).subscribe(res => { if (res != null) this.buscar(); });
  }

  onVerCuotas(vale: Vale) {
    this.dialog.open(ValeCuotasDialogComponent, { data: { vale }, width: '640px' });
  }

  onAnular(vale: Vale) {
    this.dialogosService.confirm(
      'Anular vale', '¿Desea anular este vale?',
      null, null, true, 'Sí', 'No'
    ).pipe(untilDestroyed(this)).subscribe(res => {
      if (res === true) {
        // El aviso de error (negocio o red) ya lo muestra GenericCrudService.onSaveCustom.
        this.valeService.onAnular(vale.id).pipe(untilDestroyed(this))
          .subscribe({ next: ok => { if (ok) this.buscar(); }, error: () => {} });
      }
    });
  }
}
