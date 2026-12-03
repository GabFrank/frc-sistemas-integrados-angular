import { inject, Injectable, Injector } from "@angular/core";
import { Query } from "apollo-angular";
import { UsuarioPorIdGQL } from "./graphql/usuarioPorId";
import { UsuarioLoginGQL } from "./graphql/usuarioLogin";
import { Usuario } from "./usuario.model";
import { UsuarioSearchGQL } from "./graphql/usuarioSearch";
import {
  NotificacionColor,
  NotificacionSnackbarService,
} from "../../../notificacion-snackbar.service";
import { UsuarioInput } from "./usuario-input.model";
import { SaveUsuarioGQL } from "./graphql/saveUsuario";

import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { forkJoin, Observable, of } from "rxjs";
import { esServidorSinConsultasResumen, PersonaResumenGQL, UsuarioPorEmbeddingResumenGQL, UsuarioResumenPorPersonaIdGQL } from "./graphql/consultasResumen";
import { PersonaPorIdGQL } from "../persona/graphql/personaPorId";
import { catchError, defaultIfEmpty, map } from "rxjs/operators";
import { candidatosNickname } from "../../../commons/core/utils/nicknameUtils";
import { DeleteUsuarioGQL } from "./graphql/deleteUsuario";
import {
  ContextoConsulta,
  GenericCrudService,
  LECTURA_ESTRICTA,
  PROPAGAR_ERROR_DE_RED,
  QueryError,
  TIMEOUT_CONSULTA_DE_FONDO_MS,
} from "../../../generics/generic-crud.service";
import { VerificarUsuarioGQL } from "./graphql/verificarUsuario";
import { UsuariosGQL } from "./graphql/usuariosQuery";
import { UsuarioPorPersonaIdGQL } from "./graphql/usuarioPorPersonaId";
import { SaveInicioSesionGQL } from "./graphql/saveInicioSesion";
import { InicioSesion, InicioSesionInput } from "../../configuracion/models/inicio-sesion.model";

import { GetUsuarioImagesGQL } from "./graphql/getUsuarioImages";
import { SaveUsuarioImageGQL } from "./graphql/saveUsuarioImage";
import { UsuarioPorEmbeddingGQL } from "./graphql/usuarioPorEmbedding";
import { FrameFacial, TieneRegistroFacialGQL, VerificacionRostro, VerificarRostroGQL } from "./graphql/verificacionFacial";
import { IncorporarEmbeddingMarcacionGQL } from "./graphql/incorporarEmbeddingMarcacion";
import { IncorporarEmbeddingMarcacionResult } from '../../administrativo/marcacion/models/incorporar-embedding-result.model';
import { UsuariosSearchPaginatedGQL } from "./graphql/usuarioSearchPaginated";
import { UsuariosSearchPaginatedPorRolesGQL } from "./graphql/usuarioSearchPaginatedPorRoles";
import { UsuariosSearchPaginatedConFiltrosGQL } from "./graphql/usuarioSearchPaginatedConFiltros";
import { PageInfo } from "../../../app.component";
import { ConfiguracionService } from "../../../shared/services/configuracion.service";

/** Sugerencias de nickname: 15 s como mucho y sin avisos (nadie las está esperando). */
const CONTEXTO_SUGERENCIAS: ContextoConsulta = { timeoutMs: 15000, silenciarAvisoTimeout: true, sinAviso: true };
/** Verificación facial de marcar horario: corta a los 8 s y sin avisos (la cámara muestra el estado y reintenta). */
const CONTEXTO_VERIFICACION_FACIAL: ContextoConsulta = { timeoutMs: 8000, silenciarAvisoTimeout: true, sinAviso: true };

@UntilDestroy({ checkProperties: true })
@Injectable({
  providedIn: "root",
})
export class UsuarioService {

  private genericService: GenericCrudService

  constructor(
    private getUsuario: UsuarioPorIdGQL,
    private getUsuarioLogin: UsuarioLoginGQL,
    private getUsuarioPorPersonaId: UsuarioPorPersonaIdGQL,
    private saveUsuario: SaveUsuarioGQL,
    private searchUsuario: UsuarioSearchGQL,
    private notificacionBar: NotificacionSnackbarService,
    private deleteUsuario: DeleteUsuarioGQL,
    private injector: Injector,
    private verificarUsuario: VerificarUsuarioGQL,
    private getUsuarios: UsuariosGQL,
    private saveInicioSesion: SaveInicioSesionGQL,
    private getUsuarioImages: GetUsuarioImagesGQL,
    private saveUsuarioImage: SaveUsuarioImageGQL,
    private getUsuarioPorEmbedding: UsuarioPorEmbeddingGQL,
    private incorporarEmbeddingMarcacion: IncorporarEmbeddingMarcacionGQL,
    private tieneRegistroFacialGQL: TieneRegistroFacialGQL,
    private verificarRostroGQL: VerificarRostroGQL,
    private usuariosSearchPaginatedGQL: UsuariosSearchPaginatedGQL,
    private usuariosSearchPaginatedPorRolesGQL: UsuariosSearchPaginatedPorRolesGQL,
    private usuariosSearchPaginatedConFiltrosGQL: UsuariosSearchPaginatedConFiltrosGQL

  ) {
    setTimeout(() => this.genericService = injector.get(GenericCrudService));
  }

  onGetUsuarios(page, servidor: boolean = true): Observable<Usuario[]> {
    return this.genericService.onGetAll(this.getUsuarios, page, null, servidor)
  }

  /** `errorConf` y `contexto` son para el arranque (#390); sin ellos queda como antes. */
  onGetUsuario(id: number, servidor: boolean = true, errorConf?: QueryError, contexto?: ContextoConsulta): Observable<any> {
    return this.genericService.onCustomQuery(this.getUsuario, { id }, servidor, errorConf, undefined, contexto);
  }

  // Usa la query de login (sin `persona.embeddingFacial`) para ser compatible
  // con servidores en `release/beta` que aun no tienen ese campo en el schema.
  // Su único suscriptor (login.service) maneja el error de red: sin esto el login quedaba esperando (#390).
  onGetUsuarioParaLogin(id: number, servidor: boolean = true): Observable<any> {
    return this.genericService.onCustomQuery(this.getUsuarioLogin, { id }, servidor, PROPAGAR_ERROR_DE_RED, undefined, {
      timeoutMs: TIMEOUT_CONSULTA_DE_FONDO_MS,
      silenciarAvisoTimeout: true,
    });
  }

  private usuarioResumenPorPersonaIdGQL = inject(UsuarioResumenPorPersonaIdGQL);
  private personaResumenGQL = inject(PersonaResumenGQL);
  private personaPorIdGQL = inject(PersonaPorIdGQL);
  private usuarioPorEmbeddingResumenGQL = inject(UsuarioPorEmbeddingResumenGQL);

  /**
   * Una consulta acotada (`consultasResumen`) con la de antes de respaldo: solo si el servidor todavía no la tiene
   * (error de esquema). Cualquier otro error, como lo pida `errorConf`.
   */
  onConsultaResumen(nueva: Query, anterior: Query, data: any, servidor = true, errorConf?: QueryError,
                    contexto?: ContextoConsulta): Observable<any> {
    return this.genericService.onCustomQueryConRespaldo(nueva, anterior, esServidorSinConsultasResumen, data, servidor,
      errorConf, true, contexto);
  }

  /** El usuario de una persona, solo lo de elegir (id, nickname, nombre). */
  onGetUsuarioResumenPorPersonaId(id: number, servidor = true, errorConf?: QueryError): Observable<any> {
    return this.onConsultaResumen(this.usuarioResumenPorPersonaIdGQL, this.getUsuarioPorPersonaId, { id }, servidor, errorConf);
  }

  /** Una persona, solo lo de elegir (id, nombre, apodo). */
  onGetPersonaResumen(id: number, servidor = true): Observable<any> {
    return this.onConsultaResumen(this.personaResumenGQL, this.personaPorIdGQL, { id }, servidor);
  }

  onGetUsuarioPorPersonaId(id: number, servidor: boolean = true, errorConf?: any): Observable<any> {
    return this.genericService.onCustomQuery(this.getUsuarioPorPersonaId, { id }, servidor, errorConf)
  }

  onSeachUsuario(texto: string, servidor: boolean = true): Observable<Usuario[]> {
    return this.genericService.onGetByTexto(this.searchUsuario, texto, servidor)
  }

  /** `opciones.avisarExito = false` en un paso intermedio: el verde lo da el último paso o la pantalla (#501). */
  onSaveUsuario(input: UsuarioInput, servidor: boolean = true, opciones?: { avisarExito?: boolean }): Observable<any> {
    return this.genericService.onSave(this.saveUsuario, input, null, null, servidor, undefined, undefined, opciones)
  }

  onDeleteUsuario(id, servidor: boolean = true): Observable<boolean> {
    return this.genericService.onDelete(this.deleteUsuario, id, "¿Eliminar usuario?", null, true, servidor, "¿Está seguro que desea eliminar este usuario?");
  }

  onDeleteUsuarioSinDialogo(id, servidor: boolean = true): Observable<boolean> {
    return this.genericService.onDelete(this.deleteUsuario, id, null, null, false, servidor)
  }

  onVerificarUsuario(texto, servidor: boolean = true): Observable<boolean> {
    return this.genericService.onGetByTexto(this.verificarUsuario, texto, servidor)
  }

  /**
   * Hasta 4 nicknames libres «nombre + apellido» del nombre completo de la persona. Nunca falla ni avisa:
   * el aviso de «ya existe» lo da quien llama, y lo que no se pudo verificar no se sugiere.
   */
  onSugerirNicknames(nombreCompleto: string, excluir: string[]): Observable<string[]> {
    const candidatos = candidatosNickname(nombreCompleto, excluir);
    if (candidatos.length == 0) return of([]);
    // Sin «Buscando…» (es una ayuda: no bloquea el diálogo) y sin avisos; LECTURA_ESTRICTA hace que siempre
    // termine (con un errorConf sin propagate, forkJoin quedaría esperando).
    return forkJoin(candidatos.map(c =>
      this.genericService.onCustomQuery(this.verificarUsuario, { texto: c }, true, LECTURA_ESTRICTA, true, CONTEXTO_SUGERENCIAS).pipe(
        catchError(() => of(true)),
        defaultIfEmpty(true)
      )
    )).pipe(map(tomados => candidatos.filter((_, i) => tomados[i] === false).slice(0, 4)));
  }

  /**
   * Guarda el inicio de sesion. Cuando no se indica `servidor` el destino se
   * resuelve desde la configuracion: en una filial (`isLocal`) se escribe local
   * y la replica logica lo sube al central.
   *
   * Es importante que apertura y cierre de sesion vayan al mismo destino: la
   * fila usa PK compuesta (id, sucursal_id) y el id lo asigna la filial, asi
   * que si el cierre escribe directo en el central se adelanta al INSERT que
   * viaja por replica y la suscripcion se cae por duplicate key.
   */
  onSaveInicioSesion(entity: InicioSesionInput, servidor?: boolean): Observable<InicioSesion> {
    const destino = servidor ?? !this.injector.get(ConfiguracionService).getConfig()?.isLocal;
    // Registrar la sesión no es un guardado del usuario: sin el aviso «verificá antes de repetir» del
    // genérico. El error llega a quien llama (login y logout ya lo manejan; el logout se colgaba sin red) (#390).
    return this.genericService.onSave(this.saveInicioSesion, entity, null, null, destino, PROPAGAR_ERROR_DE_RED);
  }

  onGetUsuarioImages(id: number, type: string, servidor: boolean = true, errorConf?: any): Observable<string[]> {
    return this.genericService.onCustomQuery(this.getUsuarioImages, { id, type }, servidor, errorConf);
  }

  onSaveUsuarioImage(
    id: number,
    type: string,
    image: string,
    embedding: number[],
    servidor: boolean = true,
    embeddingGaleriaJson?: string
  ): Observable<boolean> {
    return this.genericService.onCustomMutation(
      this.saveUsuarioImage,
      { id, type, image, embedding, embeddingGaleriaJson },
      servidor
    );
  }

  onGetUsuarioPorEmbedding(embedding: number[], excludeIds: number[] = [], servidor: boolean = true): Observable<any> {
    // El error llega a quien llama (los dos tienen catch): así se distingue el tope de intentos de un «sin coincidencia».
    return this.onConsultaResumen(this.usuarioPorEmbeddingResumenGQL, this.getUsuarioPorEmbedding, { embedding, excludeIds },
      servidor, LECTURA_ESTRICTA, CONTEXTO_VERIFICACION_FACIAL);
  }

  /**
   * Las dos van con `LECTURA_ESTRICTA` y sin aviso del genérico: el error llega a quien llama, que distingue un central
   * que todavía no las tiene (cae al flujo anterior) de un corte (reintenta). Un null no se confunde con «no».
   */
  onTieneRegistroFacial(usuarioId: number): Observable<boolean> {
    return this.genericService.onCustomQuery(this.tieneRegistroFacialGQL, { usuarioId }, true, LECTURA_ESTRICTA, true,
      CONTEXTO_VERIFICACION_FACIAL);
  }

  onVerificarRostro(usuarioId: number, frames: FrameFacial[]): Observable<VerificacionRostro> {
    return this.genericService.onCustomQuery(this.verificarRostroGQL, { usuarioId, frames }, true, LECTURA_ESTRICTA, true,
      CONTEXTO_VERIFICACION_FACIAL);
  }

  onIncorporarEmbeddingMarcacion(
    usuarioId: number,
    embedding: number[],
    score: number,
    servidor: boolean = true
  ): Observable<IncorporarEmbeddingMarcacionResult> {
    return this.genericService.onCustomMutation(
      this.incorporarEmbeddingMarcacion,
      { usuarioId, embedding, score },
      servidor,
      true
    );
  }

  onSearchUsuarioPaginated(texto: string, page: number, size: number, servidor: boolean = true): Observable<PageInfo<Usuario>> {
    return this.genericService.onCustomQuery(this.usuariosSearchPaginatedGQL, { texto, page, size }, servidor);
  }

  onSearchUsuarioPaginatedPorRoles(texto: string, page: number, size: number, roleIds: number[], servidor: boolean = true): Observable<PageInfo<Usuario>> {
    return this.genericService.onCustomQuery(this.usuariosSearchPaginatedPorRolesGQL, { texto, page, size, roleIds }, servidor);
  }

  // roleIds va despues de servidor para no correr el 4to parametro que comparte con ClienteService/SucursalService.
  // Sin roles se usa la query de siempre: la de roles no existe en centrales viejos.
  // activo: null/undefined = todos, true = solo activos, false = solo inactivos.
  // Sin estado se usan las queries de siempre: usuarioSearchPaginatedConFiltros no existe en centrales viejos.
  onSearchConFiltros(texto: string, pageIndex: number, pageSize: number, servidor: boolean = true, roleIds?: number[], activo?: boolean): Observable<PageInfo<Usuario>> {
    if (activo != null) {
      return this.genericService.onCustomQuery(this.usuariosSearchPaginatedConFiltrosGQL,
        { texto, page: pageIndex, size: pageSize, roleIds: roleIds?.length > 0 ? roleIds : null, activo }, servidor);
    }
    if (roleIds?.length > 0) {
      return this.onSearchUsuarioPaginatedPorRoles(texto, pageIndex, pageSize, roleIds, servidor);
    }
    return this.onSearchUsuarioPaginated(texto, pageIndex, pageSize, servidor);
  }
}
