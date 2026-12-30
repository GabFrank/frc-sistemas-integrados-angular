import { Component, Input, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { finalize, of, switchMap } from 'rxjs';
import { ConvenioRedService } from '../convenio-red.service';
import { avisoLimite, filtrarLimites, LimiteRed } from '../convenio-red.model';
import { EditarLimiteRedDialogComponent } from '../editar-limite-red-dialog/editar-limite-red-dialog.component';

/** Empleadora: crédito de cada funcionario propio en las empresas de la red, y su cambio uno por uno (#830). */
@UntilDestroy()
@Component({
  selector: 'app-limites-red',
  templateUrl: './limites-red.component.html',
  styleUrls: ['./limites-red.component.scss'],
})
export class LimitesRedComponent implements OnInit {
  @Input() puedeEditar = false;
  todas: LimiteRed[] = [];
  limites = new MatTableDataSource<LimiteRed>([]);
  empresas: { id: number; nombre: string }[] = [];
  columnas: string[] = [];
  texto = '';
  empresaParId: number = null;
  cargando = false;
  error = '';
  aviso: string = null;

  constructor(private service: ConvenioRedService, private dialog: MatDialog) { }

  ngOnInit(): void {
    this.columnas = ['funcionario', 'empresa', 'credito', 'asignado', 'pendiente'];
    if (this.puedeEditar) { this.columnas.push('acciones'); }
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.service.onGetLimites().pipe(finalize(() => this.cargando = false), untilDestroyed(this)).subscribe({
      next: res => {
        this.todas = res?.filas || [];
        this.aviso = res?.aviso || null;
        this.empresas = Array.from(new Map(this.todas.map(l => [l.empresa_par_id, l.empresa] as [number, string])))
          .map(([id, nombre]) => ({ id, nombre }));
        this.filtrar();
      },
      error: e => this.error = 'No se pudo leer el crédito de los funcionarios' + (e?.message ? ': ' + e.message : '.'),
    });
  }

  filtrar(): void {
    this.limites.data = filtrarLimites(this.todas, this.texto, this.empresaParId);
  }

  textoAviso(l: LimiteRed): string {
    return avisoLimite(l);
  }

  editar(l: LimiteRed): void {
    this.dialog.open(EditarLimiteRedDialogComponent, { width: '440px', data: l }).afterClosed().pipe(
      switchMap((monto: number) => monto == null ? of(null) : this.service.onAsignarLimite(l.empresa_par_id, l.funcionario_id, monto)),
      untilDestroyed(this)
    ).subscribe(ok => {
      if (ok) { this.cargar(); }
    });
  }
}
