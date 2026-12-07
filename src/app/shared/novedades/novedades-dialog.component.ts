import { Component, Inject } from "@angular/core";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Novedades } from "./novedades.model";

/** Qué trae la versión recién instalada; lo abre el layout a los ADMIN, una vez por versión. */
@Component({
  selector: "app-novedades-dialog",
  templateUrl: "./novedades-dialog.component.html",
  styleUrls: ["./novedades-dialog.component.scss"],
})
export class NovedadesDialogComponent {
  constructor(
    @Inject(MAT_DIALOG_DATA) public data: Novedades,
    public dialogRef: MatDialogRef<NovedadesDialogComponent>
  ) {}
}
