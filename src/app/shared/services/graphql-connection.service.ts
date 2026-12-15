import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  ApolloClientOptions,
  ApolloLink,
  InMemoryCache,
  split
} from '@apollo/client/core';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';
import { WebSocketLink } from '@apollo/client/link/ws';
import { getMainDefinition, Observable } from '@apollo/client/utilities';
import { HttpLink } from 'apollo-angular/http';
import { SubscriptionClient } from 'subscriptions-transport-ws';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ConfiguracionService, ConfiguracionSistema } from './configuracion.service';
import { NotificacionSnackbarService, NotificacionColor } from '../../notificacion-snackbar.service';
import { urlsDeServidor } from '../../commons/core/utils/webEndpoints';
import {
  crearTimeoutLink,
  MENSAJE_TIMEOUT_MUTATION,
  MENSAJE_TIMEOUT_QUERY,
  TipoOperacion,
} from './timeout-link';

// Connection status subjects that can be subscribed to by components
export const connectionStatusSub = new BehaviorSubject<boolean>(null);
export const cloudConnectionStatusSub = new BehaviorSubject<boolean>(null);
export const errorObs = new BehaviorSubject<any>(null);

/** El token de la sesión: el del central (o el único) para el servidor, el de la filial para el local. */
function tokenDeSesion(servidor: boolean): string | null {
  return servidor ? (localStorage.getItem("token_central") || localStorage.getItem("token")) : localStorage.getItem("token");
}

/** Lo que el central espera al abrir un websocket (#177): `Authorization: Token …`; sin sesión, vacío. */
export function parametrosDeConexion(servidor: boolean): { Authorization?: string } {
  const token = tokenDeSesion(servidor);
  return token ? { Authorization: `Token ${token}` } : {};
}

@Injectable({
  providedIn: 'root'
})
export class GraphqlConnectionService {
  private wsClient: SubscriptionClient;
  private wsClient2: SubscriptionClient;
  private retryCount = 0;
  private cloudRetryCount = 0;
  private maxRetries = 5;
  private isDev = !environment.production;
  private isLocal = true;

  // Tiempo máximo que se espera a una operación HTTP contra el servidor CENTRAL
  // cuando este NO está confirmado como online. Evita que la app quede
  // "Cargando..." de forma indefinida si el central está offline (sin internet,
  // caído, etc.). Solo aplica al central; el servidor local no se ve afectado.
  private readonly centralOfflineTimeoutMs = 3000;

  // Varias operaciones cortadas por timeout a la vez dan un solo aviso.
  private readonly ventanaAvisoTimeoutMs = 5000;
  private ultimoAvisoTimeout = new Map<TipoOperacion, number>();
  /** Reconexión pedida por renovarTokenWebSockets: su desconexión y su «restablecida» no se informan. */
  private renovandoToken = false;
  // Cada cuánto se sondea el central mientras rechaza el websocket por falta de sesión (antes del login).
  private readonly sondaSinSesionMs = 30000;
  private silenciarReconexion = new Set<SubscriptionClient>();

  constructor(
    private configService: ConfiguracionService,
    private notificationService: NotificacionSnackbarService
  ) {
    this.initialize();

    // Subscribe to configuration changes
    this.configService.configChanged.subscribe(config => {
      this.isLocal = config.isLocal;

      // Reconnect WebSockets whenever configuration changes
      this.reconnectWebSockets();
    });
  }

  /**
   * Initializes class variables that depend on environment
   */
  private initialize(): void {
    // Check if environment has the production flag
    try {
      this.isDev = environment && !environment.production;
    } catch (e) {
      console.warn('Error accessing environment variables, assuming development mode', e);
      this.isDev = true;
    }

    // Load configuration
    const config = this.configService.getConfig();
    this.isLocal = config.isLocal;

    // Default retries and connection settings
    this.maxRetries = 5;
    this.retryCount = 0;
    this.cloudRetryCount = 0;
  }

  /**
   * Creates Apollo Client options with proper configuration validation
   */
  createApolloOptions(httpLink: HttpLink): ApolloClientOptions<any> {
    // Get configuration
    const config = this.configService.getConfig();

    // Create the links
    const link = this.createLink(httpLink, config);

    return {
      link,
      cache: new InMemoryCache(),
    };
  }

  /**
   * Validates the configuration for WebSocket and HTTP connections
   * @param config The configuration to validate
   * @returns True if configuration is valid, false otherwise
   */
  private isValidConfig(config: ConfiguracionSistema): boolean {
    // For cloud server, always check the server central configuration
    const isCloudValid = !!(
      config &&
      config.serverCentralIp &&
      config.serverCentralPort &&
      config.serverCentralIp !== 'undefined' &&
      config.serverCentralPort !== 'undefined'
    );

    // For local server, only check if isLocal is true
    const isLocalValid = !config.isLocal || !!(
      config &&
      config.serverIp &&
      config.serverPort &&
      config.serverIp !== 'undefined' &&
      config.serverPort !== 'undefined'
    );

    // Both must be valid based on our requirements
    const isValid = isCloudValid && isLocalValid;

    // In development mode, log warnings but return true to allow operation with defaults
    if (!isValid && this.isDev) {
      console.warn('Invalid GraphQL configuration. Using development defaults.');
      return true;
    }

    if (!isValid) {
      console.error('Invalid GraphQL configuration. Connection will not be established.');
      this.notificationService.notification$.next({
        texto: "Configuración de servidor inválida. Conexión no disponible.",
        color: NotificacionColor.warn,
        duracion: 5
      });
    }

    return isValid;
  }

  /**
   * Creates the Apollo Link with WebSocket support
   */
  private createLink(httpLink: HttpLink, config: ConfiguracionSistema): ApolloLink {
    if (!this.isValidConfig(config)) {
      // Return a dummy link that will not actually connect
      return new ApolloLink(operation => {
        return new Observable(observer => {
          observer.error(new Error('No valid configuration found for GraphQL connection.'));
        });
      });
    }

    // Use configuration or development defaults
    const serverCentralIp = config.serverCentralIp || (this.isDev ? 'localhost' : null);
    const serverCentralPort = config.serverCentralPort || (this.isDev ? '8081' : null);

    // Only use local server config if isLocal is true
    const serverIp = this.isLocal ? (config.serverIp || (this.isDev ? 'localhost' : null)) : null;
    const serverPort = this.isLocal ? (config.serverPort || (this.isDev ? '8081' : null)) : null;

    // Create HTTP URLs - only create local URL if isLocal is true
    const central = urlsDeServidor(serverCentralIp, serverCentralPort);
    const local = this.isLocal ? urlsDeServidor(serverIp, serverPort) : null;

    const url2 = `${central.http}/graphql`;
    const url = local ? `${local.http}/graphql` : null;

    // Create WebSocket URLs - only create local WebSocket URL if isLocal is true
    const wUri2 = `${central.ws}/subscriptions`;
    const wUri = local ? `${local.ws}/subscriptions` : null;

    // Create the context for basic authentication
    const basic = setContext((operation, context) => ({}));

    // Create the context for token-based authentication
    const auth = setContext((_, context) => {
      const token = tokenDeSesion(context.clientName === "servidor");

      if (token === null) {
        return {};
      } else {
        return {
          headers: {
            Authorization: `Token ${token}`,
          },
        };
      }
    });

    // Error handling link
    const errorLink = onError(({ graphQLErrors, networkError }) => {
      if (graphQLErrors) {
        graphQLErrors.forEach(({ message, locations, path }) => {
          console.error(
            `[GraphQL error]: Message: ${message}, Location: ${locations}, Path: ${path}`
          );
        });
      }

      if (networkError) {
        console.error(`[Network error]: ${networkError}`);
        // Handle the network error here
        errorObs.next(networkError);
      }
    });

    // Create an abortable link
    const abortableLink = this.createAbortableLink();

    // Timeout real por operación HTTP (central y local): al vencer desuscribe, lo que aborta el
    // XHR, y avisa una sola vez. Las subscriptions (WebSocket) no pasan por acá. Issue #304.
    const timeoutLink = crearTimeoutLink((tipo) => this.avisarTimeout(tipo));

    // Create HTTP links - only create local link if isLocal is true
    let http = null;
    if (this.isLocal && url) {
      http = ApolloLink.from([
        timeoutLink,
        basic,
        auth,
        this.createEmptyResultGuardLink(),
        httpLink.create({
          uri: url,
          useGETForQueries: false // Force all requests to use POST
        }),
      ]);
    }

    // Create an HTTP link for central server (always required)
    // El centralTimeoutLink va primero: corta la operación en pocos segundos si
    // el central está offline, en vez de dejar la request colgada. Solo se aplica
    // a este link (central), nunca al local ni a las subscriptions.
    const http2 = ApolloLink.from([
      timeoutLink,
      this.createCentralTimeoutLink(),
      basic,
      auth,
      this.createEmptyResultGuardLink(),
      httpLink.create({
        uri: url2,
        useGETForQueries: false // Force all requests to use POST
      }),
    ]);

    // Set up WebSocket clients with proper connection handling
    this.setupWebSocketClients(wUri, wUri2);

    // Create WebSocket links - only create local link if isLocal is true
    let ws = null;
    if (this.isLocal && this.wsClient) {
      ws = new WebSocketLink(this.wsClient);
    }

    // Create central WebSocket link (always required)
    const ws2 = new WebSocketLink(this.wsClient2);

    // Build the link chain based on whether we're using local server
    if (this.isLocal) {
      // Using both local and central servers
      return abortableLink.concat(
        errorLink.concat(
          split(
            ({ query }) => {
              const definition = getMainDefinition(query);
              return (
                definition.kind === "OperationDefinition" &&
                definition.operation === "subscription"
              );
            },
            ApolloLink.split(
              (operation) => operation.getContext().clientName === "servidor",
              ws2,
              ws
            ),
            ApolloLink.split(
              (operation) => operation.getContext().clientName === "servidor",
              http2,
              http
            )
          )
        )
      );
    } else {
      // Using only central server
      return abortableLink.concat(
        errorLink.concat(
          split(
            ({ query }) => {
              const definition = getMainDefinition(query);
              return (
                definition.kind === "OperationDefinition" &&
                definition.operation === "subscription"
              );
            },
            ws2,
            http2
          )
        )
      );
    }
  }

  /**
   * Normaliza respuestas vacías del transporte HTTP.
   *
   * `apollo-angular` emite `response.body` tal cual: si el servidor contesta
   * 200 con cuerpo vacío (o el proxy corta la respuesta), lo que baja por la
   * cadena de links es `null`. El link `onError` de Apollo lee `result.errors`
   * sin protección y lanza "Cannot read properties of null (reading 'errors')";
   * al romperse ese `next`, la operación jamás entrega valor: el spinner queda
   * abierto y la promesa de `ApolloClient.query` resuelve `undefined`, que es
   * el segundo error que se ve en GenericCrudService.
   *
   * Este link va pegado al link terminal HTTP (por debajo de `errorLink`) para
   * que la respuesta vacía se convierta en un resultado GraphQL válido con
   * `errors`, formato que el resto de la app ya sabe manejar.
   */
  private createEmptyResultGuardLink(): ApolloLink {
    return new ApolloLink((operation, forward) => {
      return new Observable((observer) => {
        const subscription = forward(operation).subscribe({
          next: (result) => {
            if (result) {
              observer.next(result);
            } else {
              // `apollo-angular` guarda la respuesta HTTP cruda en el contexto:
              // sirve para saber qué operación y qué servidor devolvió vacío.
              const { response } = operation.getContext();
              console.warn("[GraphQL] Respuesta vacía del servidor", {
                operacion: operation.operationName,
                url: response?.url,
                status: response?.status,
                body: response?.body,
              });
              observer.next({
                data: null,
                errors: [{ message: "Respuesta vacía del servidor" }] as any,
              });
            }
          },
          error: (error) => observer.error(error),
          complete: () => observer.complete(),
        });

        return () => subscription.unsubscribe();
      });
    });
  }

  /**
   * Normaliza un resultado vacío en un error legible. No aborta nada por sí mismo: cortar una
   * request es desuscribirse (lo hace el timeout link o el que llama); el HttpLink de
   * apollo-angular usa HttpClient y no lee `fetchOptions`.
   */
  private createAbortableLink(): ApolloLink {
    return new ApolloLink((operation, forward) => {
      return new Observable((observer) => {
        const subscription = forward(operation).subscribe({
          next: (result) => {
            if (result) {
              observer.next(result);
            } else {
              observer.next({
                data: null,
                errors: [{ message: "Respuesta vacía del servidor" }] as any
              });
            }
          },
          error: (error) => {
            observer.error(error);
          },
          complete: () => {
            observer.complete();
          },
        });

        return () => {
          subscription.unsubscribe();
        };
      });
    });
  }

  /** Snackbar del timeout link, sin repetir el mismo aviso dentro de `ventanaAvisoTimeoutMs`. */
  private avisarTimeout(tipo: TipoOperacion): void {
    const ahora = Date.now();
    const ultimo = this.ultimoAvisoTimeout.get(tipo);
    if (ultimo != null && ahora - ultimo < this.ventanaAvisoTimeoutMs) return;
    this.ultimoAvisoTimeout.set(tipo, ahora);
    this.notificationService.notification$.next({
      texto: tipo === 'mutation' ? MENSAJE_TIMEOUT_MUTATION : MENSAJE_TIMEOUT_QUERY,
      color: NotificacionColor.warn,
      duracion: tipo === 'mutation' ? 8 : 4,
    });
  }

  /**
   * Link de timeout SOLO para operaciones HTTP contra el servidor central.
   *
   * Cuando el central no está confirmado como online (WebSocket central no
   * conectado), limita cada operación a `centralOfflineTimeoutMs`. Al vencer,
   * emite un resultado con `errors` (mismo patrón que createAbortableLink) en
   * lugar de lanzar un error: así los métodos de GenericCrudService cierran el
   * spinner "Cargando..." de inmediato (todos llaman a closeDialog en su handler
   * `next`) y muestran el aviso, en vez de quedar colgados hasta 60s / 5min.
   *
   * Si el central SÍ está online (cloudConnectionStatusSub === true) no se impone
   * ningún límite: se preserva el comportamiento normal para operaciones válidas.
   */
  private createCentralTimeoutLink(): ApolloLink {
    return new ApolloLink((operation, forward) => {
      // Central confirmado online: no imponer timeout artificial.
      if (cloudConnectionStatusSub.value === true) {
        return forward(operation);
      }

      return new Observable((observer) => {
        let finished = false;

        const timer = setTimeout(() => {
          if (finished) return;
          finished = true;
          // Emitir un error de red: GenericCrudService lo maneja cerrando el
          // diálogo de carga (mismo camino que un ERR_CONNECTION_REFUSED).
          const err: any = new Error("El servidor central no responde (offline).");
          err.networkError = true;
          observer.error(err);
        }, this.centralOfflineTimeoutMs);

        const subscription = forward(operation).subscribe({
          next: (result) => {
            if (finished) return;
            observer.next(result);
          },
          error: (error) => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            observer.error(error);
          },
          complete: () => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            observer.complete();
          },
        });

        return () => {
          clearTimeout(timer);
          subscription.unsubscribe();
        };
      });
    });
  }

  /**
   * Set up WebSocket clients with retry logic
   */
  private setupWebSocketClients(wUri: string, wUri2: string): void {
    // Set up cloud connection first (always required)
    this.setupCloudWebSocketClient(wUri2);

    // Only set up local connection if isLocal is true and wUri is provided
    if (this.isLocal && wUri) {
      this.setupLocalWebSocketClient(wUri);
    } else {
      // If we're not using local server, set local status to null
      connectionStatusSub.next(null);

      // Close existing connection if any
      if (this.wsClient) {
        this.wsClient.close(false);
        this.wsClient = null;
      }
    }
  }

  /**
   * Set up local WebSocket client
   */
  private setupLocalWebSocketClient(wUri: string): void {
    // Only proceed if isLocal is true
    if (!this.isLocal || !wUri) {
      // console.log("Local server connection disabled. Not connecting to local server.");
      connectionStatusSub.next(null);
      return;
    }

    // Primary WebSocket client
    this.wsClient = new SubscriptionClient(wUri, {
      reconnect: true,
      // El token va en connection_init y se lee en cada conexión (#177): el servidor identifica al usuario
      // de las subscriptions. Un servidor que no lo pide lo ignora.
      connectionParams: () => parametrosDeConexion(false),
      connectionCallback: (error) => {
        if (error) {
          // console.error('WebSocket connection error:', error);
          this.retryCount++;
          if (this.retryCount === this.maxRetries) {
            this.notificationService.notification$.next({
              texto: "PROBLEMAS DE CONEXIÓN CON EL SERVIDOR LOCAL.",
              color: NotificacionColor.danger,
              duracion: 6,
            });
          }
        } else {
          this.retryCount = 0;
        }
      }
    });

    // Connection event handlers for local server
    this.wsClient.onConnected(() => {
      connectionStatusSub.next(true);
      // console.log("Local WebSocket connected");
    });

    this.wsClient.onDisconnected(() => {
      if (this.renovandoToken) return;
      if (connectionStatusSub.value != false) {
        connectionStatusSub.next(false);
      }
      // console.log("Local WebSocket disconnected");
    });

    this.wsClient.onReconnected(() => {
      // La reconexión de renovarTokenWebSockets (en pleno login) no vuelve a emitir: el login escucha este
      // subject y re-verifica la sesión, y sin "mantener sesión" eso borraba el token recién guardado → 401.
      const silenciada = this.silenciarReconexion.delete(this.wsClient);
      if (!silenciada || connectionStatusSub.value !== true) connectionStatusSub.next(true);
      if (silenciada) return;
      // console.log("Local WebSocket reconnected");

      // Only show notification if both connections are now established
      if (cloudConnectionStatusSub.value === true) {
        this.notificationService.notification$.next({
          texto: "¡Conexión local restablecida!",
          color: NotificacionColor.success,
          duracion: 3,
        });
      }
    });

    this.wsClient.onReconnecting(() => {
      // console.log(`Local WebSocket reconnecting... Attempt ${this.retryCount}`);
    });
  }

  /**
   * Set up cloud WebSocket client
   */
  private setupCloudWebSocketClient(wUri2: string): void {
    // El central rechazó el websocket por falta de sesión: contestó, así que hay señal (#736).
    let rechazadoSinSesion = false;
    // Central server WebSocket client
    const cliente = this.wsClient2 = new SubscriptionClient(wUri2, {
      reconnect: true,
      connectionParams: () => parametrosDeConexion(true),
      connectionCallback: (error) => {
        // Un error acá es siempre un connection_error del servidor: una falla de red no llega a este callback.
        // Sin sesión es el rechazo esperado antes del login (central en EXIGIR): el dot va en verde.
        if (error && !tokenDeSesion(true)) {
          if (this.wsClient2 !== cliente) return;
          rechazadoSinSesion = true;
          if (cloudConnectionStatusSub.value !== true) cloudConnectionStatusSub.next(true);
          // Sin ack no hay keepalive: un corte silencioso dejaría el verde para siempre. Se cierra este socket
          // ocioso y el reintento hace de sonda (si el central no contesta, onDisconnected pone rojo).
          setTimeout(() => {
            if (this.wsClient2 === cliente && cliente.status === WebSocket.OPEN && !tokenDeSesion(true)) {
              cliente.close(false, false);
            }
          }, this.sondaSinSesionMs);
          return;
        }
        if (error) {
          // console.error('Cloud WebSocket connection error:', error);
          this.cloudRetryCount++;
          if (this.cloudRetryCount === this.maxRetries) {
            this.notificationService.notification$.next({
              texto: "PROBLEMAS DE CONEXIÓN CON EL SERVIDOR CENTRAL.",
              color: NotificacionColor.danger,
              duracion: 6,
            });
          }
        } else {
          this.cloudRetryCount = 0;
        }
      }
    });

    // Connection event handlers for cloud server
    this.wsClient2.onConnected(() => {
      cloudConnectionStatusSub.next(true);
      // console.log("Cloud WebSocket connected");
    });

    this.wsClient2.onDisconnected(() => {
      // Cierre del socket rechazado (sonda o login): el central contestó, sigue en verde. Si el reintento no
      // llega a abrir, el próximo disconnected sí pone rojo.
      if (rechazadoSinSesion) {
        rechazadoSinSesion = false;
        return;
      }
      if (this.renovandoToken) return;
      if (cloudConnectionStatusSub.value != false) {
        cloudConnectionStatusSub.next(false);
      }
      // console.log("Cloud WebSocket disconnected");
    });

    this.wsClient2.onReconnected(() => {
      // Igual que el local: la reconexión por renovarTokenWebSockets no re-emite un estado que no cambió.
      const silenciada = this.silenciarReconexion.delete(this.wsClient2);
      // Ya en verde (el rechazo de antes del login): no hubo corte que avisar.
      const yaOnline = cloudConnectionStatusSub.value === true;
      if (!silenciada || !yaOnline) cloudConnectionStatusSub.next(true);
      if (silenciada || yaOnline) return;
      // console.log("Cloud WebSocket reconnected");

      // Only show notification if both connections are now established or if not using local
      if (!this.isLocal || connectionStatusSub.value === true) {
        this.notificationService.notification$.next({
          texto: "¡Conexión central restablecida!",
          color: NotificacionColor.success,
          duracion: 3,
        });
      }
    });

    this.wsClient2.onReconnecting(() => {
      // console.log(`Cloud WebSocket reconnecting... Attempt ${this.cloudRetryCount}`);
    });
  }

  /**
   * Reconecta los websockets para que manden el token recién guardado (#177): se conectan al abrir la app, antes
   * del login, y el token solo viaja al conectar. Las subscriptions abiertas se vuelven a pedir solas. Sin avisos:
   * para quien usa la app no pasó nada.
   */
  renovarTokenWebSockets(): void {
    for (const cliente of [this.wsClient, this.wsClient2]) {
      // Uno cerrado o conectando manda el token solo al conectar.
      if (!cliente || cliente.status !== WebSocket.OPEN) continue;
      this.silenciarReconexion.add(cliente);
      this.renovandoToken = true;
      try {
        cliente.close(false, false); // sin forzar: el cliente se reconecta solo
      } finally {
        this.renovandoToken = false;
      }
    }
  }

  /**
   * Manually attempt to reconnect WebSockets
   * Can be called after configuration changes
   */
  reconnectWebSockets(): void {
    // Reset retry count when manually reconnecting
    this.retryCount = 0;
    this.cloudRetryCount = 0;

    // Update isLocal from config
    const config = this.configService.getConfig();
    this.isLocal = config.isLocal;

    // Close existing connections
    if (this.wsClient) {
      this.wsClient.close(false);
      // Clear reference if local is disabled
      if (!this.isLocal) {
        this.wsClient = null;
      }
    }

    if (this.wsClient2) {
      this.wsClient2.close(false);
    }

    // Get updated configuration    
    if (this.isValidConfig(config)) {
      const serverCentralIp = config.serverCentralIp;
      const serverCentralPort = config.serverCentralPort;

      // Only prepare local server URI if isLocal is true
      let wUri = null;
      if (this.isLocal) {
        const serverIp = config.serverIp;
        const serverPort = config.serverPort;
        wUri = `${urlsDeServidor(serverIp, serverPort).ws}/subscriptions`;
      }

      const wUri2 = `${urlsDeServidor(serverCentralIp, serverCentralPort).ws}/subscriptions`;

      this.setupWebSocketClients(wUri, wUri2);

      this.notificationService.notification$.next({
        texto: "Intentando reconexión con la nueva configuración...",
        color: NotificacionColor.info,
        duracion: 3,
      });
    }
  }
} 