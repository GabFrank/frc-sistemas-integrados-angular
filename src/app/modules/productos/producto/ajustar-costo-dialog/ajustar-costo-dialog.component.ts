import { Component, Inject, OnInit, ViewChild, ElementRef } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { NotificacionColor, NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { CargandoDialogService } from '../../../../shared/components/cargando-dialog/cargando-dialog.service';
import { MainService } from '../../../../main.service';
import { Producto } from '../producto.model';
import { CostoPorProductoService, CostoPorProductoInput, CostoEnCosteo } from '../../../operaciones/costo-por-producto/costo-por-producto.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { erroresDeRechazo } from '../../../../commons/core/utils/graphqlErrorUtils';
import { esTimeoutDeLink } from '../../../../shared/services/timeout-link';
import { MonedaModuloService } from '../../../../shared/services/moneda-modulo.service';
import { Moneda } from '../../../financiero/moneda/moneda.model';
import { ModuloMoneda } from '../../../financiero/moneda/configuracion-moneda-modulo/configuracion-moneda-modulo.model';
import { redondearMonto } from '../../precio-por-sucursal/precio-moneda.util';
import { combineLatest } from 'rxjs';

export interface AjustarCostoDialogData {
  producto: Producto;
}

@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-ajustar-costo-dialog',
  templateUrl: './ajustar-costo-dialog.component.html',
  styleUrls: ['./ajustar-costo-dialog.component.scss']
})
export class AjustarCostoDialogComponent implements OnInit {

  @ViewChild('costoInput', { static: false }) costoInput: ElementRef;

  formGroup: FormGroup;
  costoControl = new FormControl(null, [Validators.required, Validators.min(0)]);
  observacionControl = new FormControl();

  costoActual: number = 0;
  ultimoPrecioCompra: number = 0;
  // Moneda/cotización de la última compra, para el tooltip de moneda original en "Última compra".
  costoMoneda: any = null;
  costoCotizacion: number | null = null;
  isLoadingCosto = false;
  diferenciaCosto: number = 0;
  /** Moneda de la empresa: en ella se ingresa y se guarda el costo. «Gs.» mientras no se resuelva. */
  monedaEmpresa: Moneda | null = null;
  simboloEmpresa = 'Gs.';
  stepCosto = '1';
  /** Referencia en la moneda de costeo; null si el central no la da o es la de la empresa. */
  costoCosteo: CostoEnCosteo | null = null;
  variacionPorcentual: number = 0;

  /**
   * El nuevo costo se carga en la moneda de costeo (#836). Se decide una vez: se prende cuando el central
   * da la cotización con el input sin tocar y no se apaga, para no reinterpretar en otra moneda un número
   * ya cargado. Si COSTOS cambia con el diálogo abierto, el central rechaza el guardado.
   */
  modoCosteo = false;
  monedaCosteoAjuste: Moneda | null = null;
  /** Gs por unidad de la moneda de costeo con que el central convierte el ajuste (aproximada: la recalcula al guardar). */
  cotizacionAjuste: number | null = null;
  /** Símbolo de la moneda en que se carga el nuevo costo. */
  simboloCosto = 'Gs.';
  /** Costo medio y última compra contra los que se compara el nuevo, en la moneda en que se carga. */
  costoReferencia = 0;
  ultimoReferencia = 0;
  /** Equivalentes en la moneda de la empresa, en modo costeo. */
  diferenciaEmpresa = 0;
  nuevoCostoEmpresa = 0;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: AjustarCostoDialogData,
    private dialogRef: MatDialogRef<AjustarCostoDialogComponent>,
    private costoPorProductoService: CostoPorProductoService,
    private notificacionService: NotificacionSnackbarService,
    private cargandoService: CargandoDialogService,
    private dialogosService: DialogosService,
    private mainService: MainService,
    private monedaModuloService: MonedaModuloService
  ) {}

  ngOnInit(): void {
    this.createForm();
    this.cargarCostoActual();
    this.monedaModuloService.empresa$.pipe(untilDestroyed(this)).subscribe((m) => {
      this.monedaEmpresa = m;
      if (m) {
        this.simboloEmpresa = (m.denominacion || '').toUpperCase().includes('GUARANI') ? 'Gs.' : (m.simbolo || 'Gs.');
        // En la moneda de costeo el valor, el step y el símbolo son los suyos: empresa$ re-emite y los pisaría
        if (this.modoCosteo) return;
        this.simboloCosto = this.simboloEmpresa;
        this.stepCosto = m.decimales > 0 ? (1 / Math.pow(10, m.decimales)).toFixed(m.decimales) : '1';
        // A los decimales de la empresa, como se muestra: el input arrancaba con 5161.1111111111 (#712)
        if (this.costoControl.pristine) {
          this.costoActual = redondearMonto(this.costoActual, m.decimales) ?? 0;
          this.costoReferencia = this.costoActual;
          this.costoControl.setValue(this.costoActual);
        }
      }
    });
    this.cargarCostoCosteo();
  }

  private cargarCostoCosteo(): void {
    if (!this.data.producto?.id) return;
    // El costeo guardado queda aunque COSTOS se desactive o cambie de moneda: solo se muestra si es la vigente (#712)
    combineLatest([
      this.costoPorProductoService.getCostoEnCosteo(this.data.producto.id),
      this.monedaModuloService.monedaDe(ModuloMoneda.COSTOS),
      this.costoPorProductoService.getCotizacionAjusteCosto(this.data.producto.id),
    ])
      .pipe(untilDestroyed(this))
      .subscribe(([costo, monedaCostos, cotizacion]) => {
        this.costoCosteo = costo
          && String(costo.moneda?.id) === String(monedaCostos.id)
          && !this.monedaModuloService.esMonedaEmpresa(costo.moneda) ? costo : null;
        this.activarModoCosteo(cotizacion);
      });
  }

  /** Pasa a cargar en la moneda de costeo si el central la soporta y el usuario todavía no escribió (#836). */
  private activarModoCosteo(cotizacion: number | null): void {
    if (this.modoCosteo || !this.costoCosteo || !(cotizacion > 0) || !this.costoControl.pristine) return;
    const moneda = this.costoCosteo.moneda;
    // Como lo guarda el central (CosteoMoneda.DECIMALES_COSTO): los de la moneda y nunca menos de 4
    const decimales = Math.max(moneda?.decimales ?? 2, 4);
    this.modoCosteo = true;
    this.monedaCosteoAjuste = moneda;
    this.cotizacionAjuste = cotizacion;
    this.simboloCosto = moneda?.simbolo || moneda?.denominacion || '';
    this.stepCosto = (1 / Math.pow(10, decimales)).toFixed(decimales);
    this.costoReferencia = redondearMonto(this.costoCosteo.costoMedio ?? 0, decimales) ?? 0;
    this.ultimoReferencia = this.costoCosteo.ultimoPrecioCompra ?? 0;
    this.costoControl.setValue(this.costoReferencia);
  }

  createForm(): void {
    this.formGroup = new FormGroup({
      costo: this.costoControl,
      observacion: this.observacionControl
    });

    this.costoControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => {
      this.calcularDiferenciaCosto();
      this.calcularVariacionPorcentualTemplate();
    });
  }

  cargarCostoActual(): void {
    if (!this.data.producto?.id) return;

    this.isLoadingCosto = true;
    
    this.costoActual = this.data.producto.costo?.costoMedio || 0;
    this.ultimoPrecioCompra = this.data.producto.costo?.ultimoPrecioCompra || 0;
    this.costoMoneda = this.data.producto.costo?.moneda || null;
    this.costoCotizacion = this.data.producto.costo?.cotizacion ?? null;

    this.costoReferencia = this.costoActual;
    this.ultimoReferencia = this.ultimoPrecioCompra;
    this.costoControl.setValue(this.costoActual);
    this.isLoadingCosto = false;
    
    this.calcularDiferenciaCosto();
    this.calcularVariacionPorcentualTemplate();
    
    setTimeout(() => {
      if (this.costoInput) {
        this.costoInput.nativeElement.focus();
        this.costoInput.nativeElement.select();
      }
    }, 100);
  }

  onGuardar(): void {
    if (this.formGroup.invalid) {
      this.notificacionService.openWarn('Por favor complete todos los campos requeridos');
      return;
    }

    const nuevoCosto = this.costoControl.value;

    if (nuevoCosto === this.costoReferencia) {
      this.notificacionService.openWarn('No hay diferencia en el costo para ajustar');
      return;
    }

    this.validarVariacionCosto(nuevoCosto).then(continuar => {
      if (continuar) {
        this.ejecutarGuardado(nuevoCosto);
      }
    });
  }

  validarVariacionCosto(costoIngresado: number): Promise<boolean> {
    return new Promise((resolve) => {
      if (!costoIngresado || (!this.costoReferencia && !this.ultimoReferencia)) {
        resolve(true);
        return;
      }
      
      const variacionVsMedio = this.calcularVariacionPorcentual(costoIngresado, this.costoReferencia);
      const variacionVsUltimo = this.calcularVariacionPorcentual(costoIngresado, this.ultimoReferencia);
      const variacionMaxima = Math.max(Math.abs(variacionVsMedio), Math.abs(variacionVsUltimo));
      
      if (variacionMaxima > 75) {
        const referencias = this.construirMensajeReferencias(this.costoReferencia, this.ultimoReferencia, variacionVsMedio, variacionVsUltimo);
        const equivalente = this.modoCosteo
          ? ` (≈ ${(costoIngresado * this.cotizacionAjuste).toLocaleString('es-PY', { maximumFractionDigits: 0 })} ${this.simboloEmpresa})`
          : '';
        
        this.dialogosService.confirm(
          "Atención!!",
          `Costo ingresado: ${this.formatoCosto(costoIngresado)} ${this.simboloCosto}${equivalente}`,
          "¿Está seguro de que desea guardar este costo?",
          [referencias],
          true,
          "Guardar de todas formas", 
          "Revisar costo"
        ).subscribe(resolve);
        return;
      }
      
      resolve(true);
    });
  }

  /** En la moneda de costeo hasta 4 decimales (0,4014 US$, no 0,401); en Gs, como siempre. */
  private formatoCosto(valor: number): string {
    return this.modoCosteo ? valor.toLocaleString('es-PY', { maximumFractionDigits: 4 }) : valor.toLocaleString();
  }

  calcularVariacionPorcentual(costoActual: number, costoReferencia: number): number {
    if (!costoReferencia || costoReferencia === 0) return 0;
    return ((costoActual - costoReferencia) / costoReferencia) * 100;
  }

  construirMensajeReferencias(costoMedio: number, ultimoPrecioCompra: number, varMedio: number, varUltimo: number): string {
    const referencias = [];
    
    if (costoMedio) {
      referencias.push(`Costo actual: ${this.formatoCosto(costoMedio)} ${this.simboloCosto} (${varMedio > 0 ? '+' : ''}${varMedio.toFixed(0)}%)`);
    }
    
    if (ultimoPrecioCompra && ultimoPrecioCompra !== costoMedio) {
      referencias.push(`Última compra: ${this.formatoCosto(ultimoPrecioCompra)} ${this.simboloCosto} (${varUltimo > 0 ? '+' : ''}${varUltimo.toFixed(0)}%)`);
    }
    
    return referencias.join(' | ');
  }

  ejecutarGuardado(nuevoCosto: number): void {
    if (!this.data.producto?.id) {
      this.notificacionService.openWarn('Error: No se encontró el producto');
      return;
    }

    if (!this.mainService.usuarioActual?.id) {
      this.notificacionService.openWarn('Error: No se encontró el usuario actual');
      return;
    }

    const { requestId } = this.cargandoService.openDialog();

    const costoPorProductoInput: CostoPorProductoInput = this.modoCosteo
      ? {
        productoId: this.data.producto.id,
        sucursalId: null,
        // Aproximados: el central los recalcula con la cotización del momento de guardar
        costoMedio: nuevoCosto * this.cotizacionAjuste,
        ultimoPrecioCompra: nuevoCosto * this.cotizacionAjuste,
        usuarioId: this.mainService.usuarioActual.id,
        monedaId: Number(this.monedaCosteoAjuste.id),
        cotizacion: this.cotizacionAjuste,
        costoMedioCosteo: nuevoCosto,
        monedaCosteoId: Number(this.monedaCosteoAjuste.id)
      }
      : {
        productoId: this.data.producto.id,
        sucursalId: null,
        costoMedio: nuevoCosto,
        ultimoPrecioCompra: nuevoCosto,
        usuarioId: this.mainService.usuarioActual.id,
        // El costo se ingresa en la moneda de la empresa; si no se resolvió, el guaraní de siempre
        monedaId: this.monedaEmpresa?.id ?? 1,
        cotizacion: 1
      };

    this.costoPorProductoService.onSaveCostoPorProducto(costoPorProductoInput)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (costoGuardado) => {
          this.cargandoService.closeDialog(requestId);
          this.notificacionService.openGuardadoConExito();
          this.dialogRef.close(true);
        },
        error: (error) => {
          this.cargandoService.closeDialog(requestId);
          // En un rechazo el genérico ya mostró el motivo y no se guardó: el diálogo queda (#488)
          if (erroresDeRechazo(error) != null) {
            return;
          }
          // Sin respuesta pudo guardarse: reintentar duplicaría la fila de costo, así que se cierra y la lista recarga
          if (!esTimeoutDeLink(error)) {
            this.notificacionService.openWarn('No se pudo confirmar si se guardó el ajuste de costo: revisá antes de repetir.', 8);
          }
          this.dialogRef.close(true);
        }
      });
  }

  onCancelar(): void {
    this.dialogRef.close(false);
  }

  calcularDiferenciaCosto(): void {
    const nuevoCosto = this.costoControl.value || 0;
    this.diferenciaCosto = nuevoCosto - this.costoReferencia;
    const cotizacion = this.modoCosteo ? this.cotizacionAjuste : 1;
    this.diferenciaEmpresa = this.diferenciaCosto * cotizacion;
    this.nuevoCostoEmpresa = nuevoCosto * cotizacion;
  }

  calcularVariacionPorcentualTemplate(): void {
    if (!this.costoReferencia || this.costoReferencia === 0) {
      this.variacionPorcentual = 0;
      return;
    }
    this.variacionPorcentual = ((this.costoControl.value || 0) - this.costoReferencia) / this.costoReferencia * 100;
  }
} 