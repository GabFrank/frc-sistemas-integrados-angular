import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { filter, map, switchMap } from 'rxjs/operators';
import { PageInfo } from '../../../../app.component';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { MotivoDialogComponent, MotivoDialogData } from '../../../../shared/components/motivo-dialog/motivo-dialog.component';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { ROLES } from '../../../personas/roles/roles.enum';
import { ESTADOS_SOLICITUD, SolicitudFuncionario, TIPOS_SOLICITUD } from '../solicitud-funcionario.model';
import { SolicitudFuncionarioService } from '../solicitud-funcionario.service';

/** Fila con lo que muestra la tabla ya calculado (nada de funciones en el template). */
interface FilaSolicitud {
  solicitud: SolicitudFuncionario;
  funcionario: string;
  tipo: string;
  estado: string;
  aparte?: string;
  pendiente: boolean;
}

/** Bandeja de los pedidos que los funcionarios cargan desde la app. Responder solo avisa: no cambia nada más. */
@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-list-solicitud-funcionario',
  templateUrl: './list-solicitud-funcionario.component.html',
  styleUrls: ['./list-solicitud-funcionario.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListSolicitudFuncionarioComponent implements OnInit {
  displayedColumns = ['id', 'creadoEn', 'funcionario', 'tipo', 'detalle', 'estado', 'resueltoPor'];

  // mat-select toma null como «sin elegir»: 'TODOS' se traduce recién al consultar.
  estadoControl = new FormControl<string>('PENDIENTE');
  tipoControl = new FormControl<string>('TODOS');
  estados = [
    { valor: 'PENDIENTE', nombre: 'Pendientes' },
    { valor: 'APROBADA', nombre: 'Aprobados' },
    { valor: 'RECHAZADA', nombre: 'Rechazados' },
    { valor: 'TODOS', nombre: 'Todos' },
  ];
  tipos = [{ valor: 'TODOS', nombre: 'Todos' }, ...TIPOS_SOLICITUD];

  pag = new PaginacionLista<FilaSolicitud>({
    cargar: (page, size) => this.service.onGetPage(
      this.filtro(this.estadoControl.value), this.filtro(this.tipoControl.value), page, size).pipe(
      map((res: PageInfo<SolicitudFuncionario>) => res && {
        getTotalElements: res.getTotalElements,
        getContent: (res.getContent || []).map((s) => this.aFila(s)),
      })
    ),
    pageSize: 25,
  });

  constructor(
    private service: SolicitudFuncionarioService,
    private dialog: MatDialog,
    private notificacion: NotificacionSnackbarService,
    private mainService: MainService,
  ) { }

  ngOnInit(): void {
    if (this.mainService.tieneAlgunRol([ROLES.RRHH_GESTIONAR, ROLES.RRHH_APROBAR])) {
      this.displayedColumns = [...this.displayedColumns, 'acciones'];
    }
    this.pag.recargar();
  }

  onFiltrar(): void {
    this.pag.filtrar();
  }

  onResetFiltro(): void {
    this.estadoControl.setValue('PENDIENTE');
    this.tipoControl.setValue('TODOS');
    this.onFiltrar();
  }

  onAprobar(fila: FilaSolicitud): void {
    this.responder(fila, true, {
      titulo: `Aprobar pedido N° ${fila.solicitud.id}`,
      mensaje: `${fila.tipo} de ${fila.funcionario}`,
      detalle: fila.aparte,
      etiqueta: 'Respuesta para el funcionario (opcional)',
      botonConfirmar: 'Aprobar',
      peligro: false,
      opcional: true,
    });
  }

  onRechazar(fila: FilaSolicitud): void {
    this.responder(fila, false, {
      titulo: `Rechazar pedido N° ${fila.solicitud.id}`,
      mensaje: `${fila.tipo} de ${fila.funcionario}`,
      detalle: 'El funcionario lee el motivo en la app.',
      botonConfirmar: 'Rechazar',
    });
  }

  private responder(fila: FilaSolicitud, aprobar: boolean, data: MotivoDialogData): void {
    this.dialog.open(MotivoDialogComponent, {
      data: { ...data, maximo: 500, sinMayusculas: true }, width: '520px', maxWidth: '95vw',
    }).afterClosed().pipe(
      untilDestroyed(this),
      // Aprobar sin escribir nada devuelve '': solo volver atrás es null o undefined.
      filter((respuesta: string | null | undefined) => respuesta != null),
      switchMap((respuesta: string) => this.service.onResponder(fila.solicitud.id, aprobar, respuesta)),
    ).subscribe({
      next: () => {
        this.notificacion.openSucess(`Pedido ${fila.solicitud.id} ${aprobar ? 'aprobado' : 'rechazado'}`);
        this.pag.recargar();
      },
      // Lo más probable es que otra persona ya lo haya respondido: se muestra cómo quedó.
      error: () => this.pag.recargar(),
    });
  }

  private filtro(valor: string | null): string | null {
    return valor === 'TODOS' ? null : valor;
  }

  private aFila(s: SolicitudFuncionario): FilaSolicitud {
    const tipo = TIPOS_SOLICITUD.find((t) => t.valor === s.tipo);
    return {
      solicitud: s,
      funcionario: s.funcionario?.persona?.nombre || '—',
      tipo: tipo?.nombre || s.tipo,
      estado: ESTADOS_SOLICITUD[s.estado] || s.estado,
      aparte: tipo?.aparte,
      pendiente: s.estado === 'PENDIENTE',
    };
  }
}
