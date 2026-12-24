import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { UntilDestroy } from '@ngneat/until-destroy';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { Moneda } from '../../moneda/moneda.model';
import { CajaVirtual, ConteoCajaVirtual, formatoDe } from '../caja-virtual.model';
import { CajaVirtualService } from '../caja-virtual.service';

export interface HistorialConteosDialogData {
  cajaVirtual: CajaVirtual;
  moneda: Moneda;
  /** Color de la card que abrió el diálogo. */
  color?: string;
}

/** Fila con lo que se muestra ya calculado: no se llaman funciones desde el HTML. */
interface ConteoRow extends ConteoCajaVirtual {
  _usuario: string;
  _resultado: string;
  _color: string;
  _ajuste: string;
}

/** Conteos de efectivo guardados de una moneda de la caja (franco-system-backend-servidor#815). Solo lectura. */
@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-historial-conteos-dialog',
  templateUrl: './historial-conteos-dialog.component.html',
  styleUrls: ['./historial-conteos-dialog.component.scss']
})
export class HistorialConteosDialogComponent implements OnInit {

  displayedColumns = ['creadoEn', 'usuario', 'saldoSistema', 'contado', 'diferencia', 'ajuste', 'billetes'];
  dataSource = new MatTableDataSource<ConteoRow>([]);
  /** El conteo cuyos billetes se están viendo. */
  abierto: ConteoRow | null = null;
  formato = '1.0-2';

  pag: PaginacionLista<ConteoCajaVirtual> = new PaginacionLista<ConteoCajaVirtual>({
    cargar: (page, size) => this.cajaVirtualService.onGetConteos(this.data.cajaVirtual.id, this.data.moneda.id, page, size),
    pageSize: 10,
    pageSizeOptions: [10, 20, 50],
    alCargar: res => {
      this.abierto = null;
      this.dataSource.data = (res.getContent ?? []).map(c => this.toRow(c));
    },
  });

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: HistorialConteosDialogData,
    private cajaVirtualService: CajaVirtualService,
  ) {}

  ngOnInit(): void {
    this.formato = formatoDe(this.data.moneda);
    this.pag.recargar();
  }

  onVerBilletes(row: ConteoRow) {
    this.abierto = this.abierto === row ? null : row;
  }

  private toRow(c: ConteoCajaVirtual): ConteoRow {
    return {
      ...c,
      _usuario: c.usuario?.persona?.nombre || c.usuario?.nickname || '-',
      _resultado: !c.diferencia ? 'Sin diferencia' : (c.diferencia > 0 ? 'Sobrante' : 'Faltante'),
      _color: !c.diferencia ? '#81c784' : (c.diferencia > 0 ? '#64b5f6' : '#ff8a80'),
      _ajuste: c.movimientoId == null ? 'Sin ajuste' : (c.ajusteAnulado ? 'Ajuste anulado' : 'Ajustado'),
    };
  }
}
