import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
} from "@angular/common/http";
import { Injectable } from "@angular/core";
import { MainService } from "../../main.service";
import { Usuario } from "../personas/usuarios/usuario.model";
import { UsuarioService } from "../personas/usuarios/usuario.service";
import { ConfiguracionService } from "../../shared/services/configuracion.service";
import { GraphqlConnectionService } from "../../shared/services/graphql-connection.service";

export interface LoginResponse {
  usuario?: Usuario;
  error?: HttpErrorResponse;
}

import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { Observable, of, Subscription, throwError } from "rxjs";
import { catchError, map, tap, timeout } from 'rxjs/operators';
import { DeviceDetectorService } from "ngx-device-detector";
import { generateUUID } from "../../commons/core/utils/string-utils";
import { ElectronService } from "../../commons/core/electron/electron.service";
import { InicioSesion } from "../configuracion/models/inicio-sesion.model";
import { TipoDispositivo } from "../configuracion/inicio-sesion/tipo-dispositivo.model";
import { NotificarInicioSesionGQL } from "../configuracion/inicio-sesion/graphql/notificarInicioSesion.gql";
import { urlsDeServidor } from '../../commons/core/utils/webEndpoints';

/** Validar credenciales no puede dejar el diálogo esperando para siempre si el servidor no contesta. */
const TIMEOUT_VERIFICAR_CREDENCIALES_MS = 10000;

@UntilDestroy({ checkProperties: true })
@Injectable({
  providedIn: "root",
})
export class LoginService {
  appVersion = null;

  httpOptions = {
    headers: new HttpHeaders({
      Accept: "application/json",
      "Content-Type": "application/json",
    }),
  };

  constructor(
    private http: HttpClient,
    private usuarioService: UsuarioService,
    public mainService: MainService,
    private deviceDetector: DeviceDetectorService,
    private electronService: ElectronService,
    private configService: ConfiguracionService,
    private notificarInicioSesionGQL: NotificarInicioSesionGQL,
    private graphqlConnection: GraphqlConnectionService
  ) { }

  private resolveTipoDispositivo(): TipoDispositivo {
    if (this.electronService.isElectron) {
      const platform = window.navigator.platform.toLowerCase();
      if (platform.includes("win")) {
        return TipoDispositivo.DESKTOP_WIN;
      }
      if (platform.includes("mac")) {
        return TipoDispositivo.DESKTOP_MAC;
      }
      return TipoDispositivo.DESKTOP_LIN;
    }
    if (this.deviceDetector.isMobile()) {
      return TipoDispositivo.WEB_MOBILE;
    }
    return TipoDispositivo.WEB;
  }

  private registrarSesionActiva(usuario: Usuario, servidor: boolean): void {
    const inicioSesion = new InicioSesion();
    inicioSesion.usuario = usuario;
    inicioSesion.sucursal = this.mainService?.sucursalActual;
    inicioSesion.creadoEn = new Date();
    inicioSesion.tipoDespositivo = this.resolveTipoDispositivo();

    let deviceId = localStorage.getItem("deviceId");
    if (deviceId == null) {
      deviceId = generateUUID();
      localStorage.setItem("deviceId", deviceId);
    }
    inicioSesion.idDispositivo = deviceId;
    inicioSesion.token = localStorage.getItem("pushToken");

    const sesionExistente = usuario?.inicioSesion;
    if (sesionExistente?.idDispositivo === deviceId && sesionExistente?.id) {
      inicioSesion.id = sesionExistente.id;
      inicioSesion.horaInicio = sesionExistente.horaInicio
        ? new Date(sesionExistente.horaInicio)
        : new Date();
    } else {
      inicioSesion.horaInicio = new Date();
    }

    this.usuarioService
      .onSaveInicioSesion(inicioSesion.toInput(), servidor)
      .subscribe({
        next: (res) => {
          this.mainService.usuarioActual.inicioSesion = res;
        },
        error: (err) => console.warn("No se pudo registrar el inicio de sesion", err),
      });
  }

  /**
   * Cierra la sesion activa. Sin `servidor` explicito el destino lo resuelve
   * `onSaveInicioSesion` desde la configuracion, para que el cierre vaya al
   * mismo lado que la apertura (ver `registrarSesionActiva`).
   */
  cerrarSesionActiva(servidor?: boolean): void {
    const sesionActual = this.mainService.usuarioActual?.inicioSesion;
    if (!sesionActual?.id || !sesionActual?.sucursal) {
      return;
    }

    const inicioSesion = new InicioSesion();
    Object.assign(inicioSesion, sesionActual);
    inicioSesion.horaFin = new Date();
    inicioSesion.token = null;
    this.usuarioService
      .onSaveInicioSesion(inicioSesion.toInput(), servidor)
      .subscribe({
        error: (err) => console.warn("No se pudo cerrar el inicio de sesion", err),
      });
  }

  login(nickname: string, password: string, keepLogged: boolean = false): Observable<LoginResponse> {
    return new Observable((obs) => {
      const config = this.configService.getConfig();
      const serverIp = config.isLocal ? config.serverIp : config.serverCentralIp;
      const serverPort = config.isLocal ? config.serverPort : config.serverCentralPort;

      let httpBody = {
        nickname: nickname,
        password: password
      };
      // Para poder cancelarlo todo si quien llama se desuscribe (ej. un timeout): un login que termina
      // tarde no puede dejar una sesión armada detrás de un logout.
      let autenticacionCentral: Subscription = null;
      let cargaDelUsuario: ReturnType<typeof setTimeout> = null;
      let consultaDelUsuario: Subscription = null;
      let httpResponse = this.http
        .post(
          `${urlsDeServidor(serverIp, serverPort).http}/login`,
          httpBody,
          this.httpOptions
        )
        .pipe(untilDestroyed(this))
        .subscribe(
          (res) => {
            if (res["token"] != null) {
              localStorage.setItem("token", res["token"]);
              // El websocket se conectó antes del login: que se reconecte con el token (#177).
              this.graphqlConnection.renovarTokenWebSockets();
              localStorage.setItem("keepLogged", keepLogged.toString());

              if (res["usuarioId"] != null) {
                localStorage.setItem("usuarioId", res["usuarioId"]);
              }

              this.mainService.sucursalActual = res["sucursal"];
              // Se guarda para cancelarla si el usuario no carga: si no, escribía token_central después
              // de que noSeCargoElUsuario limpiara la sesión (#390).
              if (config.isLocal) {
                autenticacionCentral = this.autenticarEnCentral(nickname, password).subscribe();
              }

              cargaDelUsuario = setTimeout(() => {
                if (res["usuarioId"] != null) {
                  consultaDelUsuario = this.usuarioService
                    .onGetUsuarioParaLogin(res["usuarioId"], !config.isLocal)
                    .pipe(untilDestroyed(this))
                    .subscribe({
                      // Sin usuario (no respondió o error del servidor) el login emitía nada y quedaba esperando (#390).
                      error: () => obs.next(this.noSeCargoElUsuario(autenticacionCentral)),
                      next: (res) => {
                      if (res?.id == null) {
                        obs.next(this.noSeCargoElUsuario(autenticacionCentral));
                        return;
                      }
                      {
                        this.mainService.usuarioActual = res;
                        this.registrarSesionActiva(res, !config.isLocal);
                        this.notificarInicioSesion(res.id);

                        let response: LoginResponse = {
                          usuario: res,
                          error: null,
                        };
                        obs.next(response);
                      }
                    }});
                }
              }, 500);
            } else {
              const response: LoginResponse = {
                usuario: null,
                // El filial responde 200 con LoginResponse.aviso (ej: "Usuario
                // inactivo, contacte al administrador"); sin leer 'aviso' el motivo
                // real se perdía detrás del mensaje genérico de credenciales.
                error: this.buildAuthErrorResponse(
                  res?.["message"] || res?.["mensaje"] || res?.["aviso"]
                ),
              };
              obs.next(response);
            }
          },
          (error) => {
            let response: LoginResponse = {
              usuario: null,
              error: this.normalizeLoginError(error),
            };
            obs.next(response);
          }
        );
      return () => {
        httpResponse.unsubscribe();
        clearTimeout(cargaDelUsuario);
        consultaDelUsuario?.unsubscribe();
        autenticacionCentral?.unsubscribe();
      };
    });
  }

  /**
   * Valida usuario y clave contra el mismo servidor que `login()`, sin tocar la sesión actual (no guarda
   * token, no cambia `mainService`, no autentica en el central). Emite el id del usuario; si falla, el
   * error es un HttpErrorResponse con el motivo en `error.message`.
   */
  verificarCredenciales(nickname: string, password: string): Observable<number> {
    const config = this.configService.getConfig();
    const serverIp = config.isLocal ? config.serverIp : config.serverCentralIp;
    const serverPort = config.isLocal ? config.serverPort : config.serverCentralPort;
    return this.http
      .post(`${urlsDeServidor(serverIp, serverPort).http}/login`, { nickname, password }, this.httpOptions)
      .pipe(
        timeout(TIMEOUT_VERIFICAR_CREDENCIALES_MS),
        catchError((err) => throwError(() => err?.name === "TimeoutError"
          ? this.buildServerErrorResponse("El servidor no responde. Intente nuevamente.")
          : this.normalizeLoginError(err))),
        map((res: any) => {
          if (res?.token == null) {
            // 200 sin token: el filial explica el motivo en 'aviso' (ej. usuario inactivo).
            throw this.buildAuthErrorResponse(res?.message || res?.mensaje || res?.aviso || undefined);
          }
          if (res?.usuarioId == null) {
            throw this.buildServerErrorResponse("El servidor no devolvió el usuario. Intente nuevamente.");
          }
          return Number(res.usuarioId);
        })
      );
  }

  private notificarInicioSesion(usuarioId: number): void {
    this.notificarInicioSesionGQL
      .mutate({ usuarioId })
      .pipe(
        untilDestroyed(this),
        catchError((err) => {
          console.warn("No se pudo notificar inicio de sesion", err);
          return of(null);
        })
      )
      .subscribe();
  }

  autenticarEnCentral(nickname: string, password: string): Observable<any> {
    const config = this.configService.getConfig();
    const centralIp = config.serverCentralIp;
    const centralPort = config.serverCentralPort;

    if (!centralIp || !centralPort) return of(null);

    return this.http.post(`${urlsDeServidor(centralIp, centralPort).http}/login`, {
      nickname: nickname,
      password: password
    }, this.httpOptions).pipe(
      // Si el central está offline, no dejar esta petición colgada: se corta a
      // los 3s y el catchError la resuelve silenciosamente (es fire-and-forget).
      timeout(3000),
      tap((res: any) => {
        if (res && res.token) {
          localStorage.setItem("token_central", res.token);
          this.graphqlConnection.renovarTokenWebSockets();
        }
      }),
      catchError(err => {
        console.error("Error al autenticar en servidor central para notificaciones", err);
        return of(null);
      })
    );
  }

  private normalizeLoginError(error: HttpErrorResponse): HttpErrorResponse {
    if (!error) {
      return this.buildServerErrorResponse(
        "Error de conexión con el servidor. Verifique la configuración."
      );
    }

    // Mensaje que realmente mandó el backend en el body (el central devuelve 401
    // con {"message": ...}). error.message es el texto que arma Angular y no sirve
    // para mostrarle al usuario, solo para clasificar el error.
    const bodyMessage =
      error?.error?.message ||
      error?.error?.mensaje ||
      error?.error?.aviso ||
      "";
    const serverMessage = bodyMessage || error?.message || "";
    const normalized = String(serverMessage).toLowerCase();
    const isInvalidCredentials =
      error?.status === 401 ||
      normalized.includes("contrase") ||
      normalized.includes("credencial") ||
      normalized.includes("bad credential") ||
      normalized.includes("usuario no existe") ||
      normalized.includes("unauthorized");

    if (isInvalidCredentials) {
      // Si el backend explicó el motivo (usuario inactivo, usuario inexistente),
      // se muestra ese texto en vez del genérico de credenciales.
      return bodyMessage
        ? this.buildAuthErrorResponse(bodyMessage)
        : this.buildAuthErrorResponse();
    }

    if (error?.status === 0) {
      return this.buildServerErrorResponse(
        "Error de conexión con el servidor. Verifique la configuración."
      );
    }

    return this.buildServerErrorResponse(
      "No se pudo iniciar sesión por un error del servidor. Intente nuevamente."
    );
  }

  /**
   * Autenticó pero no se pudo cargar el usuario. Se limpia lo que la autenticación ya guardó: con
   * "mantener sesión" el próximo arranque entraba con un token sin sesión registrada.
   */
  private noSeCargoElUsuario(autenticacionCentral: Subscription): LoginResponse {
    autenticacionCentral?.unsubscribe();
    localStorage.removeItem("token");
    localStorage.removeItem("usuarioId");
    localStorage.removeItem("token_central");
    return {
      usuario: null,
      error: this.buildServerErrorResponse("No se pudo cargar el usuario: el servidor no responde. Intente nuevamente."),
    };
  }

  private buildAuthErrorResponse(
    message: string = "Usuario o contraseña incorrectos. Verifique e intente nuevamente."
  ): HttpErrorResponse {
    return new HttpErrorResponse({
      status: 401,
      statusText: "Unauthorized",
      error: { message },
    });
  }

  private buildServerErrorResponse(message: string): HttpErrorResponse {
    return new HttpErrorResponse({
      status: 500,
      statusText: "Server Error",
      error: { message },
    });
  }
}
