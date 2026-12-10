import { Component, Inject } from "@angular/core";
import { FormControl } from "@angular/forms";
import { MAT_DIALOG_DATA } from "@angular/material/dialog";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { dateToString } from "../../../../commons/core/utils/dateUtils";
import { PROPAGAR_ERROR_DE_RED, TIMEOUT_CONSULTA_DE_FONDO_MS } from "../../../../generics/generic-crud.constantes";
import { SucursalService } from "../../../empresarial/sucursal/sucursal.service";
import { Combo, ComboVentasSucursal } from "../combo.model";
import { ComboService } from "../combo.service";

/** Cuántos combos se vendieron por sucursal en un rango de fechas (por defecto, el mes en curso). */
@UntilDestroy()
@Component({
  selector: "app-combo-ventas-dialog",
  templateUrl: "./combo-ventas-dialog.component.html",
  styleUrls: ["./combo-ventas-dialog.component.scss"],
})
export class ComboVentasDialogComponent {
  desdeControl = new FormControl<Date>(null);
  hastaControl = new FormControl<Date>(null);
  /** null = todas. Filtra las filas ya traídas: el reporte viene separado por sucursal. */
  sucursalControl = new FormControl<number>(null);
  /** Opciones del filtro: las sucursales activas; si no cargan, las que tienen ventas. */
  sucursales: { id: number; nombre: string }[] = [];
  private sucursalesCargadas = false;
  /** Todo lo que devolvió el central para el rango; `filas` es lo que se muestra. */
  private todas: ComboVentasSucursal[] = null;
  filas: ComboVentasSucursal[] = null;
  totalCombos = 0;
  totalTickets = 0;
  totalGs = 0;
  cargando = false;
  error: string = null;

  constructor(
    @Inject(MAT_DIALOG_DATA) public combo: Combo,
    private service: ComboService,
    private sucursalService: SucursalService
  ) {
    const hoy = new Date();
    this.desdeControl.setValue(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
    this.hastaControl.setValue(hoy);
    this.cargarSucursales();
    this.buscar();
  }

  private cargarSucursales(): void {
    this.sucursalService
      .onGetAllSucursales(true, PROPAGAR_ERROR_DE_RED, { timeoutMs: TIMEOUT_CONSULTA_DE_FONDO_MS, silenciarAvisoTimeout: true })
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (res) => {
          if (res == null) return;
          this.sucursalesCargadas = true;
          this.sucursales = res
            .filter((s) => Number(s.id) !== 0)
            .map((s) => ({ id: Number(s.id), nombre: s.nombre }));
        },
        error: () => {},
      });
  }

  /** Muestra la sucursal elegida (o todas) y recalcula los totales. */
  aplicarFiltro(): void {
    const suc = this.sucursalControl.value;
    this.filas = this.todas == null ? null : this.todas.filter((f) => suc == null || Number(f.sucursalId) === suc);
    this.totalCombos = (this.filas ?? []).reduce((s, f) => s + (f.combos ?? 0), 0);
    this.totalTickets = (this.filas ?? []).reduce((s, f) => s + (f.tickets ?? 0), 0);
    this.totalGs = (this.filas ?? []).reduce((s, f) => s + (f.total ?? 0), 0);
  }

  buscar(): void {
    const desde = this.desdeControl.value;
    const hasta = this.hastaControl.value ?? desde;
    if (desde == null) {
      this.error = "Elegí desde qué fecha.";
      return;
    }
    this.cargando = true;
    this.error = null;
    this.service
      .onVentas(this.combo.id, dateToString(desde, "yyyy-MM-dd"), dateToString(hasta, "yyyy-MM-dd"))
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (filas) => {
          this.cargando = false;
          this.todas = filas ?? [];
          if (!this.sucursalesCargadas) {
            this.sucursales = this.todas.map((f) => ({ id: Number(f.sucursalId), nombre: f.sucursal }));
          }
          this.aplicarFiltro();
        },
        error: (e) => {
          this.cargando = false;
          this.todas = null;
          this.filas = null;
          // El central explica el rechazo (fechas, permiso); un error de red no trae mensaje útil.
          const mensaje: string = e?.graphQLErrors?.[0]?.message ?? e?.message ?? "";
          this.error = e?.graphQLErrors?.length
            ? mensaje.replace(/^Exception while fetching data \([^)]*\) : /, "")
            : "No se pudo consultar: el servidor no responde. Intentá de nuevo.";
        },
      });
  }
}
