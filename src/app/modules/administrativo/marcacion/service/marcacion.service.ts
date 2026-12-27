import { formatDate } from '@angular/common';
import { Injectable } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { UntilDestroy } from '@ngneat/until-destroy';

import { GenericCrudService, PROPAGAR_ERROR_DE_RED } from '../../../../generics/generic-crud.service';
import { MainService } from '../../../../main.service';
import { PageInfo } from '../../../../app.component';

import { Marcacion, MarcacionInput } from '../models/marcacion.model';
import { Jornada, JornadaHistorial, JornadaHistorialFiltro } from '../models/jornada.model';
import { EstadoMarcacionUsuario } from '../models/estado-marcacion.model';
import { TipoMarcacion } from '../enums/tipo-marcacion.enum';

import { GetMarcacionGQL } from '../graphql/getMarcacion';
import { GetMarcacionesGQL } from '../graphql/getMarcaciones';
import { GetMarcacionesPorUsuarioGQL } from '../graphql/getMarcacionesPorUsuario';
import { SaveMarcacionGQL } from '../graphql/saveMarcacion';
import { DeleteMarcacionGQL } from '../graphql/deleteMarcacion';
import { GetJornadaGQL } from '../graphql/getJornada';
import { GetJornadasGQL } from '../graphql/getJornadas';
import { GetJornadasHistorialGQL } from '../graphql/getJornadasHistorial';
import { GetJornadasPorUsuarioGQL } from '../graphql/getJornadasPorUsuario';
import { GetEstadoMarcacionUsuarioGQL } from '../graphql/getEstadoMarcacionUsuario';
import { ImprimirReporteMarcacionesGQL } from '../graphql/imprimirReporteMarcaciones';
import { AjustarJornadaA8HorasGQL } from '../graphql/ajustarJornadaA8Horas';
import { GuardarObservacionJornadaGQL } from '../graphql/guardarObservacionJornada';
import { ReporteService } from '../../../reportes/reporte.service';
import { TabService } from '../../../../layouts/tab/tab.service';
import { HoraServidorService, ZONA_OFFSET_PARAGUAY } from '../../../../shared/services/hora-servidor.service';
import { Tab } from '../../../../layouts/tab/tab.model';
import { ReportesComponent } from '../../../reportes/reportes/reportes.component';
import { ListMarcacionComponent } from '../pages/list-marcacion/list-marcacion.component';

export interface MarcacionContexto {
  usuarioId?: number;
  sucursalId: number;
  latitud?: number;
  longitud?: number;
  precisionGps?: number;
  distanciaSucursalMetros?: number;
  deviceId?: string;
  deviceInfo?: string;
  embedding?: number[];
  esSalidaAlmuerzo?: boolean;
}

@UntilDestroy({ checkProperties: true })
@Injectable({
  providedIn: 'root'
})
export class MarcacionService {

  constructor(
    private genericCrudService: GenericCrudService,
    private mainService: MainService,
    private getMarcacion: GetMarcacionGQL,
    private getMarcaciones: GetMarcacionesGQL,
    private getMarcacionesPorUsuario: GetMarcacionesPorUsuarioGQL,
    private saveMarcacion: SaveMarcacionGQL,
    private deleteMarcacion: DeleteMarcacionGQL,
    private getJornada: GetJornadaGQL,
    private getJornadas: GetJornadasGQL,
    private getJornadasHistorial: GetJornadasHistorialGQL,
    private getJornadasPorUsuario: GetJornadasPorUsuarioGQL,
    private getEstadoMarcacionUsuario: GetEstadoMarcacionUsuarioGQL,
    private imprimirReporteMarcaciones: ImprimirReporteMarcacionesGQL,
    private ajustarJornadaA8Horas: AjustarJornadaA8HorasGQL,
    private guardarObservacionJornada: GuardarObservacionJornadaGQL,
    private reporteService: ReporteService,
    private tabService: TabService,
    private horaServidorService: HoraServidorService
  ) { }

  onGetMarcacion(id: number, sucursalId: number, servidor = true): Observable<Marcacion> {
    return this.genericCrudService.onGetById(this.getMarcacion, id, null, { sucursalId }, servidor);
  }

  onGetMarcaciones(fechaInicio?: string, fechaFin?: string, page?: number, size?: number, servidor = true): Observable<PageInfo<Marcacion>> {
    return this.genericCrudService.onCustomQuery(
      this.getMarcaciones,
      { fechaInicio, fechaFin, page, size },
      servidor
    );
  }

  onGetMarcacionesPorUsuario(usuarioId: number, fechaInicio?: string, fechaFin?: string, page?: number, size?: number, servidor = true, errorConf?: any): Observable<PageInfo<Marcacion>> {
    return this.genericCrudService.onCustomQuery(
      this.getMarcacionesPorUsuario,
      { usuarioId, fechaInicio, fechaFin, page, size },
      servidor,
      errorConf
    );
  }

  onAjustarJornadaA8Horas(id: number, sucursalId: number, observacion?: string, servidor = true): Observable<Jornada> {
    return this.genericCrudService.onCustomMutation(this.ajustarJornadaA8Horas, { id, sucursalId, observacion }, servidor);
  }

  onGuardarObservacionJornada(id: number, sucursalId: number, observacion: string, servidor = true): Observable<Jornada> {
    return this.genericCrudService.onCustomMutation(this.guardarObservacionJornada, { id, sucursalId, observacion }, servidor);
  }

  onSaveMarcacion(input: MarcacionInput, servidor = true, errorConf?: any): Observable<Marcacion> {
    if (!input.id && !input.usuarioId) {
      input.usuarioId = this.mainService.usuarioActual?.id;
    }
    return this.genericCrudService.onSave(this.saveMarcacion, input, null, null, servidor, errorConf);
  }

  onGetJornada(id: number, sucursalId: number, servidor = true): Observable<Jornada> {
    return this.genericCrudService.onGetById(this.getJornada, id, null, { sucursalId }, servidor);
  }

  onGetJornadas(fechaInicio?: string, fechaFin?: string, page?: number, size?: number, servidor = true): Observable<Jornada[]> {
    return this.genericCrudService.onCustomQuery(this.getJornadas, { fechaInicio, fechaFin, page, size }, servidor);
  }

  /** Una página del historial, ya filtrada y con el resumen: todo lo resuelve el central. */
  onGetJornadasHistorial(filtro: JornadaHistorialFiltro, page: number, size: number, servidor = true): Observable<JornadaHistorial> {
    return this.genericCrudService.onCustomQuery(this.getJornadasHistorial, { ...filtro, page, size }, servidor);
  }

  onGetJornadasPorUsuario(usuarioId: number, fechaInicio?: string, fechaFin?: string, servidor = true): Observable<Jornada[]> {
    return this.genericCrudService.onCustomQuery(
      this.getJornadasPorUsuario,
      { usuarioId, fechaInicio, fechaFin },
      servidor
    );
  }

  onGetEstadoMarcacionUsuario(usuarioId: number, servidor = true): Observable<EstadoMarcacionUsuario> {
    // Su único suscriptor (marcar-horario) maneja el error; mismo corte que la consulta de marcaciones
    // que va antes. Sin esto, el botón de marcar quedaba bloqueado hasta 300 s (#390).
    return this.genericCrudService.onCustomQuery(
      this.getEstadoMarcacionUsuario,
      { usuarioId },
      servidor,
      PROPAGAR_ERROR_DE_RED,
      undefined,
      { timeoutMs: 5000, silenciarAvisoTimeout: true }
    );
  }


  onRegistrarEntrada(contexto: MarcacionContexto, servidor = true): Observable<Marcacion> {
    const input = new MarcacionInput();
    input.usuarioId = contexto.usuarioId || this.mainService.usuarioActual?.id;
    input.tipo = TipoMarcacion.ENTRADA;
    input.sucursalEntradaId = contexto.sucursalId;
    input.sucursalId = contexto.sucursalId;
    input.fechaEntrada = this.toLocalIsoString(this.horaServidorService.obtenerHoraActual());
    input.latitud = contexto.latitud;
    input.longitud = contexto.longitud;
    input.precisionGps = contexto.precisionGps;
    input.distanciaSucursalMetros = contexto.distanciaSucursalMetros;
    input.deviceId = contexto.deviceId;
    input.deviceInfo = contexto.deviceInfo;
    input.embedding = contexto.embedding;

    return this.onSaveMarcacion(input, servidor, { networkError: { propagate: true, show: false } });
  }

  onRegistrarSalida(
    contexto: MarcacionContexto,
    servidor = true
  ): Observable<Marcacion> {
    const input = new MarcacionInput();
    input.usuarioId = contexto.usuarioId;
    input.tipo = TipoMarcacion.SALIDA;
    input.sucursalSalidaId = contexto.sucursalId;
    input.sucursalId = contexto.sucursalId;
    input.fechaSalida = this.toLocalIsoString(this.horaServidorService.obtenerHoraActual());
    input.latitud = contexto.latitud;
    input.longitud = contexto.longitud;
    input.precisionGps = contexto.precisionGps;
    input.distanciaSucursalMetros = contexto.distanciaSucursalMetros;
    if (contexto.esSalidaAlmuerzo != null) {
      input.esSalidaAlmuerzo = contexto.esSalidaAlmuerzo;
    }

    return this.onSaveMarcacion(input, servidor, { networkError: { propagate: true, show: false } });
  }

  private toLocalIsoString(date: Date): string {
    return formatDate(date, "yyyy-MM-dd'T'HH:mm:ss.SSS", 'en-US', ZONA_OFFSET_PARAGUAY);
  }

  /** PDF de todas las jornadas que cumplen el filtro, el mismo de {@link onGetJornadasHistorial}. */
  onImprimirReporteMarcaciones(filtro: JornadaHistorialFiltro, servidor = true) {
    this.genericCrudService.onCustomQuery(this.imprimirReporteMarcaciones, {
      ...filtro,
      usuarioResponsableId: this.mainService.usuarioActual?.id
    }, servidor).subscribe(res => {
      if (res != null) {
        this.reporteService.onAdd('Reporte de Marcaciones', res);
        this.tabService.addTab(new Tab(ReportesComponent, 'Reportes', null, ListMarcacionComponent));
      }
    });
  }
}
