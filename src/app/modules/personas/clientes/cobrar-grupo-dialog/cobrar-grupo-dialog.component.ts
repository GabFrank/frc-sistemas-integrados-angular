import { Component, Inject, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { SelectionModel } from '@angular/cdk/collections';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { avisoTrasMutacion, erroresDeRechazo } from '../../../../commons/core/utils/graphqlErrorUtils';
import { VentaCreditoService } from '../../../financiero/venta-credito/venta-credito.service';
import { CobroConvenioCliente } from '../../../financiero/venta-credito/graphql/cobroConvenioGrupo';
import { GrupoConvenio } from '../../grupo-convenio/grupo-convenio.model';

export interface CobrarGrupoDialogData {
  grupo: GrupoConvenio;
}

/** Resultado: `cobrado` = el central confirmó; `sinConfirmar` = se cortó y pudo cobrarse (la lista relee). */
export interface CobrarGrupoDialogResult {
  cobrado?: boolean;
  sinConfirmar?: boolean;
}

/**
 * Cobro por grupo de convenio (#735): lo mismo que "Cobrar todo" de la lista de clientes, para los clientes del
 * grupo, con vista previa. No mueve caja ni tesorería. Después se ofrece el reporte combinado de siempre.
 */
@UntilDestroy()
@Component({
  selector: 'app-cobrar-grupo-dialog',
  templateUrl: './cobrar-grupo-dialog.component.html',
  styleUrls: ['./cobrar-grupo-dialog.component.scss'],
})
export class CobrarGrupoDialogComponent implements OnInit {

  /** Apagada = solo los que tienen este grupo como principal. */
  incluirSecundariosControl = new FormControl<boolean>(false);
  filas: CobroConvenioCliente[] = [];
  seleccion = new SelectionModel<number>(true, []);
  cargando = false;
  cobrando = false;
  /** Falló la vista previa: no se puede cobrar sobre lo que no se vio. */
  errorAlCargar = false;
  displayedColumns = ['select', 'nombre', 'documento', 'cantidadVentas', 'deuda'];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: CobrarGrupoDialogData,
    private dialogRef: MatDialogRef<CobrarGrupoDialogComponent, CobrarGrupoDialogResult>,
    private ventaCreditoService: VentaCreditoService,
    private dialogos: DialogosService,
    private notificacion: NotificacionSnackbarService,
    private mainService: MainService
  ) {}

  ngOnInit(): void {
    this.cargar();
    this.incluirSecundariosControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.cargar());
  }

  private get soloPrincipal(): boolean {
    return !this.incluirSecundariosControl.value;
  }

  cargar(): void {
    this.cargando = true;
    this.errorAlCargar = false;
    const solo = this.soloPrincipal;
    this.ventaCreditoService.onCobroConvenioPreview(this.data.grupo.id, solo).pipe(untilDestroyed(this)).subscribe({
      next: (res) => {
        if (solo !== this.soloPrincipal) return; // llegó la de un filtro anterior
        this.cargando = false;
        if (res == null) {
          this.errorAlCargar = true;
          this.filas = [];
        } else {
          this.filas = res;
        }
        this.seleccion.clear();
        this.seleccion.select(...this.filas.map((f) => +f.clienteId));
      },
      error: () => {
        this.cargando = false;
        this.errorAlCargar = true;
        this.filas = [];
        this.seleccion.clear();
      },
    });
  }

  get todosTildados(): boolean {
    return this.filas.length > 0 && this.seleccion.selected.length === this.filas.length;
  }

  alternarTodos(): void {
    if (this.todosTildados) this.seleccion.clear();
    else this.seleccion.select(...this.filas.map((f) => +f.clienteId));
  }

  get total(): number {
    return this.filas.filter((f) => this.seleccion.isSelected(+f.clienteId)).reduce((s, f) => s + (f.deuda ?? 0), 0);
  }

  cancelar(): void {
    this.dialogRef.close();
  }

  cobrar(): void {
    const ids = this.seleccion.selected;
    if (ids.length === 0 || this.cobrando || this.cargando) return;
    this.dialogos
      .confirm('Atención!!', `¿Cobrar las ventas de ${ids.length} cliente(s) del grupo ${this.data.grupo.nombre}?`,
        'Este proceso marcará las ventas como finalizadas')
      .pipe(untilDestroyed(this))
      .subscribe((ok) => {
        if (ok !== true) return;
        this.cobrando = true;
        this.ventaCreditoService.onCobrarConvenioPorGrupo(this.data.grupo.id, ids, this.soloPrincipal)
          .pipe(untilDestroyed(this))
          .subscribe({
            next: (res) => {
              this.cobrando = false;
              if (res == null) return; // rechazo: el motivo ya lo mostró el genérico
              this.notificacion.openSucess(`Se cobraron las ventas de ${res.length} cliente(s).`, 3);
              this.ofrecerImprimir(res);
            },
            error: (err) => {
              this.cobrando = false;
              if (erroresDeRechazo(err) != null) return;
              const aviso = avisoTrasMutacion(err, 'se cobraron las ventas');
              if (aviso != null) this.notificacion.openWarn(aviso, 8);
              this.dialogRef.close({ sinConfirmar: true });
            },
          });
      });
  }

  private ofrecerImprimir(cobrados: CobroConvenioCliente[]): void {
    const conVentas = cobrados.filter((c) => (c.ventas ?? []).length > 0);
    if (conVentas.length === 0) {
      this.dialogRef.close({ cobrado: true });
      return;
    }
    this.dialogos
      .confirm('Cobro realizado', '¿Imprimir el recibo de lo cobrado?', '')
      .pipe(untilDestroyed(this))
      .subscribe((ok) => {
        if (ok === true) {
          this.ventaCreditoService.onImprimirReporteCobroMultiplesClientes(
            conVentas.map((c) => ({
              clienteId: c.clienteId,
              ventaCreditoInputList: c.ventas.map((v) => ({ id: v.id, sucursalId: v.sucursalId })),
            })),
            this.mainService.usuarioActual.id
          );
        }
        this.dialogRef.close({ cobrado: true });
      });
  }
}
