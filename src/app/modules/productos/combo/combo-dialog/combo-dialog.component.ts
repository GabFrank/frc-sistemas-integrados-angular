import { Component, Inject, OnInit } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { PROPAGAR_ERROR_DE_RED, TIMEOUT_CONSULTA_DE_FONDO_MS } from '../../../../generics/generic-crud.service';
import { CurrencyMask } from '../../../../commons/core/utils/numbersUtils';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { Sucursal } from '../../../empresarial/sucursal/sucursal.model';
import { SucursalService } from '../../../empresarial/sucursal/sucursal.service';
import { Presentacion } from '../../presentacion/presentacion.model';
import {
  PdvSearchProductoData, PdvSearchProductoDialogComponent, PdvSearchProductoResponseData,
} from '../../producto/pdv-search-producto-dialog/pdv-search-producto-dialog.component';
import { Combo, ComboInput } from '../combo.model';
import { ComboService } from '../combo.service';

export interface ComboDialogData {
  combo?: Combo;
  puedeEditar: boolean;
}

/** Una línea del combo, ya resuelta para el template (sin funciones en el HTML). */
interface FilaCombo {
  presentacion: Presentacion;
  producto: string;
  presentacionTexto: string;
  balanza: boolean;
  precio: number;
  cantidad: FormControl<number>;
  /** precio × cantidad, recalculado al cambiar la cantidad. */
  subtotal: number;
}

@UntilDestroy()
@Component({
  selector: 'app-combo-dialog',
  templateUrl: './combo-dialog.component.html',
  styleUrls: ['./combo-dialog.component.scss'],
})
export class ComboDialogComponent implements OnInit {
  codigoControl = new FormControl<string>(null, [Validators.required, Validators.pattern(/^[0-9]+$/)]);
  descripcionControl = new FormControl<string>(null, Validators.required);
  activoControl = new FormControl<boolean>(true);
  todasControl = new FormControl<boolean>(true);
  sucursalesControl = new FormControl<number[]>([]);
  /** Precio propio en guaraníes; vacío = cobrar la suma. */
  precioControl = new FormControl<number>(null, [Validators.min(1)]);
  /** Guaraníes con separador de miles; vacío = null (se cobra la suma). */
  readonly mascaraPrecio = {
    ...new CurrencyMask().currencyOptionsGuarani,
    allowNegative: false,
    allowZero: false,
    nullable: true,
    align: 'left',
  };
  /** Rebaja frente a la suma a precio principal; null si no hay precio propio. */
  ahorro: number = null;
  /** Ahorro en % de la suma (entero); null si no rebaja. */
  ahorroPorcentaje: number = null;
  sucursales: Sucursal[] = [];
  sucursalesFallo = false;
  filas: FilaCombo[] = [];
  total = 0;
  titulo: string;
  guardando = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: ComboDialogData,
    private dialogRef: MatDialogRef<ComboDialogComponent>,
    private matDialog: MatDialog,
    private comboService: ComboService,
    private sucursalService: SucursalService,
    private notificacion: NotificacionSnackbarService
  ) {}

  ngOnInit(): void {
    const combo = this.data?.combo;
    this.titulo = combo?.id != null ? `Combo ${combo.codigo}` : 'Nuevo combo';
    if (combo != null) {
      this.codigoControl.setValue(combo.codigo);
      this.descripcionControl.setValue(combo.descripcion);
      this.activoControl.setValue(combo.activo !== false);
      this.precioControl.setValue(combo.precio ?? null);
      this.todasControl.setValue(combo.todasSucursales !== false);
      // El ID llega como texto, igual que en las opciones: mat-select compara con ===.
      this.sucursalesControl.setValue((combo.sucursales ?? []).map((s) => s.id));
      for (const item of combo.comboItens ?? []) {
        this.agregarFila(item.presentacion, item.presentacion?.precioPrincipal?.precio, item.cantidad);
      }
    }
    if (!this.data?.puedeEditar) {
      [this.codigoControl, this.descripcionControl, this.activoControl, this.todasControl, this.sucursalesControl,
        this.precioControl]
        .forEach((c) => c.disable());
      this.filas.forEach((f) => f.cantidad.disable());
    }
    this.cargarSucursales();
    this.precioControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.recalcular());
    this.recalcular();
  }

  cargarSucursales(): void {
    this.sucursalesFallo = false;
    this.sucursalService
      .onGetAllSucursales(true, PROPAGAR_ERROR_DE_RED, { timeoutMs: TIMEOUT_CONSULTA_DE_FONDO_MS, silenciarAvisoTimeout: true })
      .pipe(untilDestroyed(this))
      .subscribe({
        error: () => {
          this.sucursalesFallo = true;
          this.notificacion.openWarn('No se pudieron cargar las sucursales: usá «Reintentar».', 5);
        },
        next: (res) => {
          if (res == null) {
            this.sucursalesFallo = true;
            return;
          }
          this.sucursales = res.filter((s) => Number(s.id) !== 0);
        },
      });
  }

  onAgregarProducto(): void {
    const data: PdvSearchProductoData = { mostrarStock: false, mostrarOpciones: true, servidor: true };
    this.matDialog
      .open(PdvSearchProductoDialogComponent, { data, width: '90%', height: '85%' })
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((res: PdvSearchProductoResponseData) => {
        if (res?.presentacion == null || res.producto == null) return;
        if (this.filas.some((f) => f.presentacion.id == res.presentacion.id)) {
          this.notificacion.openWarn('Esa presentación ya está en el combo: cambiá su cantidad.', 4);
          return;
        }
        const presentacion = { ...res.presentacion, producto: res.producto } as Presentacion;
        const principal = res.presentacion.precios?.find((p) => p.principal && p.activo)?.precio;
        this.agregarFila(presentacion, principal ?? res.precio?.precio, res.cantidad || 1);
      });
  }

  private agregarFila(presentacion: Presentacion, precio: number, cantidad: number): void {
    if (presentacion == null) return;
    const producto = presentacion.producto;
    this.filas = [...this.filas, {
      presentacion,
      producto: producto?.descripcion,
      presentacionTexto: (presentacion.descripcion || `x${presentacion.cantidad ?? ''}`).toUpperCase(),
      balanza: producto?.balanza === true,
      precio: precio ?? null,
      cantidad: new FormControl<number>(cantidad, [Validators.required, Validators.min(0.001)]),
      subtotal: 0,
    }];
    this.recalcular();
  }

  onQuitar(fila: FilaCombo): void {
    this.filas = this.filas.filter((f) => f !== fila);
    this.recalcular();
  }

  /** Total informativo a precio principal: el PDV cobra cada ítem con el precio de su caja. */
  recalcular(): void {
    this.filas.forEach((f) => (f.subtotal = (f.precio ?? 0) * (+f.cantidad.value || 0)));
    this.total = this.filas.reduce((suma, f) => suma + f.subtotal, 0);
    const precio = this.precioControl.value;
    this.ahorro = precio != null && `${precio}` !== '' ? this.total - +precio : null;
    this.ahorroPorcentaje = this.ahorro > 0 && this.total > 0 ? Math.round((this.ahorro * 100) / this.total) : null;
  }

  onGuardar(): void {
    if (this.guardando || !this.data?.puedeEditar) return;
    const error = this.validar();
    if (error != null) {
      this.notificacion.openWarn(error, 5);
      return;
    }
    const todas = this.todasControl.value !== false;
    const input: ComboInput = {
      id: this.data?.combo?.id,
      codigo: this.codigoControl.value.trim().toUpperCase(),
      descripcion: this.descripcionControl.value.trim().toUpperCase(),
      activo: this.activoControl.value !== false,
      todasSucursales: todas,
      precio: this.precioIngresado(),
      items: this.filas.map((f) => ({ presentacionId: Number(f.presentacion.id), cantidad: +f.cantidad.value })),
      sucursalIds: todas ? [] : (this.sucursalesControl.value ?? []).map(Number),
    };
    this.guardando = true;
    this.comboService.onGuardar(input).pipe(untilDestroyed(this)).subscribe({
      next: (combo) => {
        this.guardando = false;
        this.dialogRef.close(combo);
      },
      // El rechazo del central (código repetido, cantidad no entera…) ya lo avisó el genérico.
      error: () => (this.guardando = false),
    });
  }

  /** Lo mismo que valida el central, para avisar sin ir y volver. */
  private validar(): string | null {
    if (this.codigoControl.invalid) return 'El código es obligatorio y solo puede tener números.';
    if (!this.descripcionControl.value?.trim()) return 'La descripción es obligatoria.';
    if (this.filas.length === 0) return 'Agregá al menos un producto.';
    const precio = this.precioIngresado();
    if (precio != null && !(precio > 0 && Number.isInteger(precio))) {
      return 'El precio del combo va en guaraníes, sin decimales y mayor a 0 (o vacío para cobrar la suma).';
    }
    for (const f of this.filas) {
      const cantidad = +f.cantidad.value;
      if (!(cantidad > 0)) return `La cantidad de ${f.producto} tiene que ser mayor a cero.`;
      if (!f.balanza && !Number.isInteger(cantidad)) return `La cantidad de ${f.producto} tiene que ser entera.`;
    }
    if (this.todasControl.value === false && !(this.sucursalesControl.value?.length > 0)) {
      return 'Elegí al menos una sucursal o marcá «Todas las sucursales».';
    }
    return null;
  }

  /** null si el campo está vacío. */
  private precioIngresado(): number | null {
    const v = this.precioControl.value;
    return v == null || `${v}`.trim() === '' ? null : +v;
  }

  onCerrar(): void {
    this.dialogRef.close(null);
  }
}
