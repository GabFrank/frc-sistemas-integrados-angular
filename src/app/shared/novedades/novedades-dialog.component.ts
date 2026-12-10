import { Component, Inject } from "@angular/core";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Novedades } from "./novedades.model";

interface Fila {
  tipo: "nuevo" | "corregido";
  modulo: string;
  texto: string;
}

/** Qué trae la versión recién instalada; lo abre el layout a los ADMIN, una vez por versión. */
@Component({
  selector: "app-novedades-dialog",
  templateUrl: "./novedades-dialog.component.html",
  styleUrls: ["./novedades-dialog.component.scss"],
})
export class NovedadesDialogComponent {
  nuevas: Fila[];
  corregidas: Fila[];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: Novedades,
    public dialogRef: MatDialogRef<NovedadesDialogComponent>
  ) {
    this.nuevas = data.nuevo.map((i) => fila("nuevo", i));
    this.corregidas = data.corregido.map((i) => fila("corregido", i));
  }
}

/** «caja: reporte pdf de las ventas» → módulo «caja», texto «Reporte pdf de las ventas». */
function fila(tipo: Fila["tipo"], item: string): Fila {
  const m = item.match(/^([\w-]+):\s*(.+)$/);
  const texto = m ? m[2] : item;
  return { tipo, modulo: m ? m[1] : "", texto: texto.charAt(0).toUpperCase() + texto.slice(1) };
}
