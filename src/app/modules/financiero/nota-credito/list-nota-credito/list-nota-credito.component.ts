import { Component, OnInit } from '@angular/core';
import { claveNota, numerosConSerie } from '../../../../commons/core/utils/serieSifenUtils';
import { TimbradoService } from '../../timbrado/timbrado.service';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { FormControl } from '@angular/forms';
import { MatTableDataSource } from '@angular/material/table';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { MainService } from '../../../../main.service';
import { ROLES } from '../../../personas/roles/roles.enum';
import { NotaCredito } from '../nota-credito.model';
import { NotaCreditoService } from '../nota-credito.service';
import { Sucursal } from '../../../empresarial/sucursal/sucursal.model';
import { SucursalService } from '../../../empresarial/sucursal/sucursal.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { avisoResultadoSifen, ResultadoSifen } from '../../documento-electronico/aviso-resultado-sifen';
import { ImpresionService } from '../../../../shared/components/imprimir/impresion.service';
import { MatDialog } from '@angular/material/dialog';
import {
  SearchListDialogComponent,
  SearchListtDialogData
} from '../../../../shared/components/search-list-dialog/search-list-dialog.component';
import { FacturasParaNotaCreditoGQL } from '../graphql/facturasParaNotaCredito';
import { AddNotaCreditoDialogComponent } from '../add-nota-credito-dialog/add-nota-credito-dialog.component';
import { dateToString } from '../../../../commons/core/utils/dateUtils';

/** Lista de notas de crédito electrónicas. Permisos en flags de ngOnInit, nunca en el HTML. */
@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-list-nota-credito',
  templateUrl: './list-nota-credito.component.html',
  styleUrls: ['./list-nota-credito.component.scss']
})
export class ListNotaCreditoComponent implements OnInit {


  dataSource = new MatTableDataSource<NotaCredito>([]);
  displayedColumns = ['numero', 'fecha', 'factura', 'cliente', 'motivo', 'total', 'estadoDe', 'acciones'];

  sucursalIdControl = new FormControl(null);
  fechaDesdeControl = new FormControl(null);
  fechaHastaControl = new FormControl(null);

  sucursales: Sucursal[] = [];
  /** Notas de crédito paginadas en el central (#772): cada página con los filtros a la vista. */
  pag: PaginacionLista<NotaCredito> = new PaginacionLista<NotaCredito>({
    cargar: (page, size) => this.service.onGetPorFiltro(
      this.sucursalIdControl.value,
      this.fechaDesdeControl.value ? dateToString(this.fechaDesdeControl.value) : null,
      this.fechaHastaControl.value ? dateToString(this.fechaHastaControl.value) : null,
      page,
      size
    ),
    pageSize: 15,
    pageSizeOptions: [10, 15, 30, 50],
    alCargar: (res) => {
      this.dataSource.data = res.getContent ?? [];
      this.cargarEstados();
      this.cargarNumeros();
    },
    alFallar: (filtroNuevo) => {
      if (filtroNuevo) this.dataSource.data = [];
    },
  });

  estadoDePorNota: { [notaId: number]: string } = {};
  cdcPorNota: { [notaId: number]: string } = {};
  /** Número con la serie real (#875), por {@link claveNota}: el id de la nota se repite entre sucursales. */
  numeroPorNota: { [clave: string]: string } = {};
  private cargaNumeros = 0;

  puedeEmitir = false;
  puedeAnular = false;

  constructor(
    private service: NotaCreditoService,
    private sucursalService: SucursalService,
    private mainService: MainService,
    private dialogosService: DialogosService,
    private notificacionService: NotificacionSnackbarService,
    private impresionService: ImpresionService,
    private matDialog: MatDialog,
    private facturasParaNotaCreditoGQL: FacturasParaNotaCreditoGQL,
    private timbradoService: TimbradoService
  ) {}

  ngOnInit(): void {
    this.puedeEmitir = this.mainService.tieneAlgunRol([ROLES.FACTURACION_EMITIR, ROLES.ADMIN]);
    // Mismo rol que emitir: quien emite puede anular lo que emitió. Se deja el flag aparte porque
    // son botones distintos y la separación puede volver si algún día se parten los roles.
    this.puedeAnular = this.puedeEmitir;

    this.sucursalService.onGetAllSucursales(true).pipe(untilDestroyed(this)).subscribe(res => {
      this.sucursales = res ?? [];
    });

    // Sucursal en «Todas» (null) y rango de ayer a hoy, igual que la lista de remisiones.
    this.sucursalIdControl.setValue(null);
    const hoy = new Date();
    const ayer = new Date();
    ayer.setDate(hoy.getDate() - 1);
    this.fechaDesdeControl.setValue(ayer);
    this.fechaHastaControl.setValue(hoy);
    this.buscar();
  }

  /**
   * Alta desde la lista: se elige la factura con un buscador en vez de entrar por su menú.
   * El central devuelve solo candidatas reales, y el buscador muestra cliente, RUC, fecha y
   * total para que el operador confirme que eligió bien: una NC aprobada es irreversible.
   */
  onAdicionar(): void {
    // Con el filtro en «Todas»: desde una sucursal se busca en la propia; desde el central
    // (SERVIDOR, sucursal 0), que no tiene facturas, en todas. La nota la emite siempre la
    // sucursal de la factura elegida.
    // El id llega como texto ("0"): se compara el número, un "0" es verdadero en un if.
    const actual = Number(this.mainService.sucursalActual?.id);
    const sucursalId = this.sucursalIdControl.value ?? (actual > 0 ? actual : null);
    const data: SearchListtDialogData = {
      titulo: 'Buscar factura legal',
      tableData: [
        { id: 'sucursal', nombre: 'Sucursal', width: '20%' },
        { id: 'numeroFactura', nombre: 'Factura', width: '10%' },
        { id: 'fecha', nombre: 'Fecha', width: '15%' },
        { id: 'cliente', nombre: 'Cliente', width: '25%' },
        { id: 'ruc', nombre: 'RUC', width: '15%' },
        { id: 'total', nombre: 'Total', width: '15%' }
      ],
      query: this.facturasParaNotaCreditoGQL,
      queryData: { sucursalId, page: 0, size: 15 },
      searchFieldName: 'numero',
      search: true,
      textHint: 'Número exacto de la factura…',
      // Sin fallbackToLocal: esta query solo existe en el central, el filial no la tiene.
      fallbackToLocal: false
    };
    this.matDialog.open(SearchListDialogComponent, {
      data,
      height: '80vh',
      width: '70vw',
      panelClass: 'search-dialog-dark'
    }).afterClosed().pipe(untilDestroyed(this)).subscribe((factura: any) => {
      if (factura == null) return;
      this.matDialog.open(AddNotaCreditoDialogComponent, {
        width: '520px',
        data: {
          facturaLegalId: factura.facturaLegalId,
          sucursalId: factura.sucursalId,
          numeroFactura: factura.numeroFactura,
          sucursal: factura.sucursal,
          cliente: factura.cliente,
          totalFactura: factura.total,
          moneda: factura.moneda
        }
      }).afterClosed().pipe(untilDestroyed(this)).subscribe(res => {
        if (res) this.buscar();
      });
    });
  }

  /** Un filtro nuevo arranca en la página 1. */
  onFiltrar(): void {
    this.pag.filtrar();
  }

  /** Repite la página a la vista (después de emitir, reenviar o anular). */
  buscar(): void {
    this.pag.recargar();
  }

  onEnviar(nota: NotaCredito): void {
    this.service.onGenerarYEnviar(nota.id, nota.sucursalId).pipe(untilDestroyed(this)).subscribe(de => this.avisarYBuscar(de));
  }

  onReenviar(nota: NotaCredito): void {
    this.service.onReenviar(nota.id, nota.sucursalId).pipe(untilDestroyed(this)).subscribe(de => this.avisarYBuscar(de));
  }

  /** Sin documento, la mutation falló y el genérico ya avisó el error. */
  private avisarYBuscar(de: ResultadoSifen): void {
    if (de) {
      this.notificacionService.notification$.next(avisoResultadoSifen(de, 'Nota de crédito'));
    }
    this.buscar();
  }

  onImprimir(nota: NotaCredito): void {
    // El nombre es también el del archivo al descargar el PDF: «Nota de crédito» dejaba todos
    // los KuDE con el mismo nombre en la carpeta de descargas. Con el número se distinguen.
    this.impresionService.imprimir(
      this.nombreArchivo(nota),
      () => this.service.onImprimir(nota.id, nota.sucursalId),
      true
    );
  }

  private nombreArchivo(nota: NotaCredito): string {
    const numero = this.numeroPorNota[claveNota(nota)];
    return numero ? `KuDE-NC-${numero}` : 'KuDE-NC';
  }

  onAnular(nota: NotaCredito): void {
    this.dialogosService.confirm(
      'Anular nota de crédito',
      `Se va a cancelar ante SIFEN la nota ${this.numeroPorNota[claveNota(nota)] || nota.numeroNotaCredito}.`,
      '¿Confirmás?'
    ).pipe(untilDestroyed(this)).subscribe(confirmado => {
      if (confirmado) {
        this.service.onAnular(nota.id, nota.sucursalId).pipe(untilDestroyed(this)).subscribe(() => this.buscar());
      }
    });
  }

  /** Serie real de cada nota (#875), una vez por página: el template no llama funciones. */
  private cargarNumeros(): void {
    const carga = ++this.cargaNumeros;
    this.numeroPorNota = {};
    numerosConSerie(this.dataSource.data ?? [], n => n.numeroNotaCredito,
      (id, sucursalId) => this.timbradoService.onGetSerie(id, sucursalId))
      .pipe(untilDestroyed(this))
      .subscribe(numeros => {
        // La respuesta de una página o un filtro anterior no pisa la actual.
        if (carga === this.cargaNumeros) this.numeroPorNota = numeros;
      });
  }

  private cargarEstados(): void {
    (this.dataSource.data ?? []).forEach(nota => {
      this.service.onGetDocumentoElectronico(nota.id, nota.sucursalId)
        .pipe(untilDestroyed(this))
        .subscribe(de => {
          this.estadoDePorNota[nota.id] = de?.estado ?? 'SIN ENVIAR';
          this.cdcPorNota[nota.id] = de?.cdc ?? '';
        });
    });
  }
}
