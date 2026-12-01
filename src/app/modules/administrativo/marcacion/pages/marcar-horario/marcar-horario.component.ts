import {
  Component,
  OnInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { firstValueFrom } from 'rxjs';
import { timeout } from 'rxjs';

import { MainService } from '../../../../../main.service';
import { NotificacionSnackbarService, NotificacionColor } from '../../../../../notificacion-snackbar.service';
import { MarcacionService, MarcacionContexto } from '../../service/marcacion.service';
import { Marcacion } from '../../models/marcacion.model';
import { Jornada } from '../../models/jornada.model';
import { TipoMarcacion } from '../../enums/tipo-marcacion.enum';
import { AccionMarcacionPendiente } from '../../enums/accion-marcacion-pendiente.enum';
import { Usuario } from '../../../../personas/usuarios/usuario.model';

import { DispositivoService } from '../../../../../shared/services/dispositivo.service';
import { CamaraService } from '../../../../../shared/services/camara.service';
import { UsuarioHelperService } from '../../service/usuario-helper.service';
import { ReconocimientoFacialHelperService } from '../../service/reconocimiento-facial-helper.service';
import { EmbeddingGaleria, UMBRAL_SIMILITUD_VERIFICACION } from '../../models/embedding-galeria.model';
import { UsuarioService } from '../../../../personas/usuarios/usuario.service';

import { ModoCamara } from '../../components/camara-reconocimiento/camara-reconocimiento.component';
import { EstadoMarcacionComponent } from '../../components/estado-marcacion/estado-marcacion.component';
import { BusquedaUsuarioComponent } from '../../components/busqueda-usuario/busqueda-usuario.component';
import { DialogosService } from '../../../../../shared/components/dialogos/dialogos.service';
import { cloudConnectionStatusSub } from '../../../../../shared/services/graphql-connection.service';

@UntilDestroy()
@Component({
  selector: 'marcar-horario',
  templateUrl: './marcar-horario.component.html',
  styleUrls: ['./marcar-horario.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MarcarHorarioComponent implements OnInit, OnDestroy {
  private dialogos = inject(DialogosService);

  empleadoNombreControl = new FormControl();
  empleadoIdControl = new FormControl();

  usuarioSeleccionado: Usuario = null;
  sucursalActualNombre = '';
  sucursalActualId: number = null;

  marcacionActiva: Marcacion = null;
  horaEntrada: Date = null;
  estaEnJornada = false;
  cargando = false;

  reconocimientoExitoso = false;
  mostrandoCamara = false;
  mensajeErrorFoto = '';
  modoCamara: ModoCamara = 'verificacion';

  marcacionesHoy: Marcacion[] = [];
  jornadaActual: Jornada = null;
  accionPendiente: AccionMarcacionPendiente = AccionMarcacionPendiente.ENTRADA;
  similitudInsuficiente = false;
  centralOnline: boolean = false;

  public referenciaGaleria: EmbeddingGaleria | null = null;
  /** El central verifica el rostro (sin bajar la galería). `usuarioVerificadoId`: a quién verificó. */
  public verificacionEnServidor = false;
  private usuarioVerificadoId: number | null = null;
  public embeddingCapturado: number[] | null = null;
  public embeddingScoreCapturado: number | null = null;

  @ViewChild('estadoRef') estadoRef: EstadoMarcacionComponent;
  @ViewChild('busquedaRef') busquedaRef: BusquedaUsuarioComponent;

  constructor(
    public mainService: MainService,
    private marcacionService: MarcacionService,
    private notificacionService: NotificacionSnackbarService,
    private matDialog: MatDialog,
    private cdr: ChangeDetectorRef,
    private dispositivoService: DispositivoService,
    private camaraService: CamaraService,
    private usuarioHelper: UsuarioHelperService,
    private faceHelper: ReconocimientoFacialHelperService,
    private usuarioService: UsuarioService
  ) { }

  ngOnInit(): void {
    this.sucursalActualNombre = this.mainService.sucursalActual?.nombre || 'Sin sucursal';
    this.sucursalActualId = this.mainService.sucursalActual?.id;

    cloudConnectionStatusSub.pipe(untilDestroyed(this)).subscribe(status => {
      this.centralOnline = !!status;
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.camaraService.detenerCamara();
  }

  private async iniciarCamaraEnEstado(): Promise<void> {
    this.cdr.detectChanges();
    for (let i = 0; i < 25; i++) {
      const camaraRef = this.estadoRef?.camaraRef;
      if (camaraRef) {
        await camaraRef.iniciar();
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
      this.cdr.detectChanges();
    }
    console.warn('No se pudo iniciar la cámara: componente no disponible');
  }

  private async iniciarCamaraEnBusqueda(): Promise<void> {
    this.cdr.detectChanges();
    for (let i = 0; i < 25; i++) {
      const camaraRef = this.busquedaRef?.camaraRef;
      if (camaraRef) {
        await camaraRef.iniciar();
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
      this.cdr.detectChanges();
    }
    console.warn('No se pudo iniciar la cámara de búsqueda: componente no disponible');
  }
  buscarEmpleado(): void {
    const valor = this.empleadoIdControl.value;
    if (valor && !isNaN(valor)) {
      this.usuarioHelper.buscarUsuarioPorId(valor)
        .pipe(untilDestroyed(this))
        .subscribe(usuario => {
          if (usuario) {
            this.seleccionarUsuario(usuario);
          }
          this.cdr.markForCheck();
        });
    } else {
      this.abrirBuscadorManual();
    }
  }

  abrirBuscadorManual(): void {
    this.usuarioHelper.abrirBuscador(this.matDialog)
      .pipe(untilDestroyed(this))
      .subscribe(usuario => {
        if (usuario) {
          this.mostrandoCamara = false;
          this.seleccionarUsuario(usuario);
        }
        this.cdr.markForCheck();
      });
  }

  async seleccionarUsuario(usuario: Usuario): Promise<void> {
    this.usuarioSeleccionado = usuario;
    this.empleadoNombreControl.setValue(usuario.persona?.nombre);
    this.empleadoIdControl.setValue(usuario.id);
    this.reiniciarEstadosReconocimiento();
    await this.verificarMarcacionActivaAsync();
    await this.iniciarProcesoValidacionFacial(usuario);
    this.cdr.markForCheck();
  }

  limpiarEmpleado(): void {
    this.limpiarEstadosCamara();
    this.usuarioSeleccionado = null;
    this.empleadoNombreControl.setValue(null);
    this.empleadoIdControl.setValue(null);
    this.marcacionActiva = null;
    this.horaEntrada = null;
    this.estaEnJornada = false;
    this.marcacionesHoy = [];
    this.jornadaActual = null;
    this.accionPendiente = AccionMarcacionPendiente.ENTRADA;
    this.cdr.markForCheck();
  }

  limpiarEstadosCamara(): void {
    this.reiniciarEstadosReconocimiento();
    this.mostrandoCamara = false;
  }

  private reiniciarEstadosReconocimiento(): void {
    this.reconocimientoExitoso = false;
    this.mensajeErrorFoto = '';
    this.referenciaGaleria = null;
    this.verificacionEnServidor = false;
    this.usuarioVerificadoId = null;
    this.embeddingCapturado = null;
    this.embeddingScoreCapturado = null;
    this.similitudInsuficiente = false;
    this.camaraService.detenerCamara();
  }
  onUsuarioIdentificado(usuario: Usuario): void {
    this.mostrandoCamara = false;
    this.seleccionarUsuario(usuario);
  }

  onIdentidadVerificada(evento: { embedding: number[], snapshotUrl: string, score: number, usuarioId?: number }): void {
    // La verificación de otra persona (el usuario cambió mientras se verificaba) no habilita a marcar.
    if (evento.usuarioId != null && evento.usuarioId !== this.usuarioSeleccionado?.id) {
      return;
    }
    this.reconocimientoExitoso = true;
    this.usuarioVerificadoId = this.verificacionEnServidor ? (evento.usuarioId ?? null) : null;
    this.embeddingCapturado = evento.embedding;
    this.embeddingScoreCapturado = evento.score;
    this.cdr.markForCheck();
  }

  async onFotoPerfilGuardada(): Promise<void> {
    if (this.usuarioSeleccionado) {
      this.usuarioSeleccionado.avatar = null;
    }
    this.mensajeErrorFoto = '';
    this.mostrandoCamara = false;
    this.cdr.markForCheck();
    await this.iniciarProcesoValidacionFacial(this.usuarioSeleccionado, true);
  }

  onIniciarReconocimiento(): void {
    this.iniciarReconocimiento();
  }

  onIniciarBusquedaCamara(): void {
    this.mostrandoCamara = true;
    this.cdr.markForCheck();
    void this.iniciarCamaraEnBusqueda();
  }

  onCerrarCamara(): void {
    this.mostrandoCamara = false;
    this.camaraService.detenerCamara();
    this.cdr.markForCheck();
  }
  async iniciarReconocimiento(): Promise<void> {
    if (this.usuarioSeleccionado) {
      this.reconocimientoExitoso = false;
      this.embeddingCapturado = null;
    this.embeddingScoreCapturado = null;
      await this.iniciarProcesoValidacionFacial(this.usuarioSeleccionado);
    }
  }

  async iniciarProcesoValidacionFacial(usuario: Usuario, forzarRecargaFoto = false): Promise<void> {
    if (!usuario?.id) {
      return;
    }
    const registro = await this.faceHelper.consultarRegistroFacial(usuario.id);
    // Se eligió otro empleado mientras se consultaba: esta respuesta no es suya.
    if (this.usuarioSeleccionado?.id !== usuario.id) {
      return;
    }
    if (registro === 'SI') {
      this.verificacionEnServidor = true;
      this.referenciaGaleria = null;
      this.modoCamara = 'verificacion';
      this.mensajeErrorFoto = '';
      this.mostrandoCamara = true;
      this.cdr.markForCheck();
      await this.iniciarCamaraEnEstado();
      return;
    }
    if (registro === 'NO') {
      this.verificacionEnServidor = false;
      this.abrirEnrolamiento();
      await this.iniciarCamaraEnEstado();
      return;
    }
    if (registro === 'ERROR') {
      // Sin respuesta no se sabe si tiene registro: no se manda a enrolar. El aviso va aparte para que quede el
      // botón «Intentar Reconocimiento» (se oculta cuando hay mensajeErrorFoto) y se pueda reintentar.
      this.verificacionEnServidor = false;
      this.mostrandoCamara = false;
      this.mensajeErrorFoto = '';
      this.notificarError('No se pudo consultar el registro facial con el servidor. Reintente en unos segundos.');
      this.cdr.markForCheck();
      return;
    }
    // Central anterior a `verificarRostro`: el flujo anterior.
    await this.iniciarValidacionConGaleria(usuario, true);
  }

  /** El central resultó anterior a `verificarRostro` (p. ej. se volvió a una versión anterior). */
  async onCentralSinVerificacion(): Promise<void> {
    if (this.usuarioSeleccionado) {
      this.verificacionEnServidor = false;
      await this.iniciarValidacionConGaleria(this.usuarioSeleccionado, true);
    }
  }

  /** Se cierra la cámara y queda el botón para reintentar después de la espera. */
  onVerificacionBloqueada(mensaje: string): void {
    this.mostrandoCamara = false;
    this.mensajeErrorFoto = '';
    this.notificarError(mensaje);
    this.cdr.markForCheck();
  }

  private abrirEnrolamiento(): void {
    this.mensajeErrorFoto = 'Sin registro facial. Complete el enrollment de 3 fotos.';
    this.modoCamara = 'captura-multiple';
    this.mostrandoCamara = true;
    this.cdr.markForCheck();
  }

  private async iniciarValidacionConGaleria(usuario: Usuario, forzarRecargaFoto = false): Promise<void> {
    let usuarioActual = usuario;

    if (forzarRecargaFoto && usuario?.id) {
      let usuarioRecargado: Usuario | null = null;
      try {
        usuarioRecargado = await firstValueFrom(
          this.usuarioService.onGetUsuario(usuario.id, true).pipe(timeout(10000))
        );
      } catch (error) {
        console.warn('No se pudo recargar usuario para galería facial', error);
      }
      if (this.usuarioSeleccionado?.id !== usuario.id) {
        return;
      }
      if (!usuarioRecargado) {
        // Sin el usuario no se sabe si tiene registro: no se manda a enrolar.
        this.mostrandoCamara = false;
        this.mensajeErrorFoto = '';
        this.notificarError('No se pudo consultar el registro facial con el servidor. Reintente en unos segundos.');
        this.cdr.markForCheck();
        return;
      }
      usuarioActual = usuarioRecargado;
      this.usuarioSeleccionado = usuarioRecargado;
    }

    const galeria = await this.faceHelper.obtenerGaleriaReferencia(usuarioActual);

    if (galeria) {
      this.referenciaGaleria = galeria;
      this.modoCamara = 'verificacion';
      this.mensajeErrorFoto = '';
      this.mostrandoCamara = true;
      this.cdr.markForCheck();
      await this.iniciarCamaraEnEstado();
      return;
    }

    this.mensajeErrorFoto = 'Sin registro facial. Complete el enrollment de 3 fotos.';
    this.modoCamara = 'captura-multiple';
    this.mostrandoCamara = true;
    this.cdr.markForCheck();
    await this.iniciarCamaraEnEstado();
  }
  verificarMarcacionActiva(): void {
    void this.verificarMarcacionActivaAsync();
  }

  private async verificarMarcacionActivaAsync(): Promise<void> {
    if (!this.usuarioSeleccionado?.id) return;

    this.jornadaActual = null;
    this.accionPendiente = AccionMarcacionPendiente.ENTRADA;
    this.cargando = true;
    this.cdr.markForCheck();
    const { inicio, fin } = this.obtenerRangoMarcacion();

    try {
      const res = await firstValueFrom(
        this.marcacionService.onGetMarcacionesPorUsuario(
          this.usuarioSeleccionado.id, inicio, fin, 0, 100, true,
          { networkError: { propagate: true, show: false } }
        ).pipe(timeout(5000))
      );
      this.procesarMarcaciones(res?.getContent || []);
      await this.consultarJornadaActualAsync();
    } catch (err) {
      console.error('Error al verificar marcación activa', err);
    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }

  private async consultarJornadaActualAsync(): Promise<void> {
    if (!this.usuarioSeleccionado?.id) return;

    try {
      const estado = await firstValueFrom(
        this.marcacionService.onGetEstadoMarcacionUsuario(this.usuarioSeleccionado.id, true)
      );
      // Un error GraphQL llega como null: tampoco se sabe el estado.
      if (estado == null) {
        this.avisarJornadaSinVerificar();
        return;
      }
      this.aplicarEstadoMarcacion(estado);
    } catch {
      // No se resetea a ENTRADA (#390): pisaba lo que procesarMarcaciones ya dedujo de las marcaciones
      // de hoy, y un funcionario con la entrada abierta no podía marcar la salida.
      this.avisarJornadaSinVerificar();
    }
  }

  private avisarJornadaSinVerificar(): void {
    this.notificacionService.openWarn('No se pudo verificar la jornada actual: se usan las marcaciones de hoy.', 4);
  }

  private consultarJornadaActual(): void {
    void this.consultarJornadaActualAsync();
  }

  private aplicarEstadoMarcacion(estado: {
    jornadaRelevante?: Jornada;
    accionPendiente?: AccionMarcacionPendiente;
    estaEnJornada?: boolean;
  } | null): void {
    this.jornadaActual = estado?.jornadaRelevante ?? null;
    this.accionPendiente = estado?.accionPendiente ?? AccionMarcacionPendiente.ENTRADA;
    this.estaEnJornada = !!estado?.estaEnJornada;

    const j = this.jornadaActual;
    if (this.estaEnJornada && j?.marcacionEntrada && !j.marcacionSalida) {
      this.marcacionActiva = j.marcacionEntrada;
      this.horaEntrada = new Date(j.marcacionEntrada.fechaEntrada);
    } else {
      this.marcacionActiva = null;
      this.horaEntrada = null;
    }
  }

  /** Incluye ayer para jornadas NOCHE/MADRUGADA que cruzan medianoche. */
  private obtenerRangoMarcacion() {
    const hoy = new Date();
    const ayer = new Date(hoy);
    ayer.setDate(hoy.getDate() - 1);
    return {
      inicio: new Date(ayer.getFullYear(), ayer.getMonth(), ayer.getDate()).toISOString(),
      fin: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 23, 59, 59).toISOString()
    };
  }

  private procesarMarcaciones(marcaciones: Marcacion[]) {
    const list = [...(marcaciones || [])];

    // Extraemos fecha unificada para cada registro y ordenamos cronológicamente (más antiguo a más nuevo)
    const sorted = list.map(m => {
      const time = new Date(m.fechaEntrada || m.fechaSalida || 0).getTime();
      return { m, time };
    }).sort((a, b) => a.time - b.time);

    const visualList: Marcacion[] = [];
    let currentRaw: Marcacion = null;

    for (const item of sorted) {
      const m = item.m;
      // "ENTRADA" o entrada sin salir (por compatibilidad hacia atrás)
      if (m.tipo === TipoMarcacion.ENTRADA || (m.fechaEntrada && !m.fechaSalida)) {
        currentRaw = m;
        visualList.push(Object.assign(new Marcacion(), m));
      } else if (m.tipo === TipoMarcacion.SALIDA || m.fechaSalida) {
        if (currentRaw) {
          // Si había una entrada pendiente, le acoplamos la salida
          visualList[visualList.length - 1].fechaSalida = m.fechaSalida;
          currentRaw = null;
        } else {
          // Si no, la agregamos huérfana
          visualList.push(Object.assign(new Marcacion(), m));
        }
      }
    }

    // Invertimos nuevamente para que el frontend muestre la última arriba
    this.marcacionesHoy = visualList.reverse();

    if (!this.jornadaActual) {
      if (currentRaw) {
        this.marcacionActiva = currentRaw;
        this.horaEntrada = new Date(currentRaw.fechaEntrada);
        this.estaEnJornada = true;
        this.accionPendiente = AccionMarcacionPendiente.SALIDA;
      } else if (!this.estaEnJornada) {
        this.marcacionActiva = null;
        this.horaEntrada = null;
        this.accionPendiente = AccionMarcacionPendiente.ENTRADA;
      }
    }
    this.cdr.markForCheck();
  }

  registrarEntrada(): void {
    if (!this.validarRegistro()) return;
    this.ejecutarRegistro(true);
  }

  registrarRetornoAlmuerzo(): void {
    if (!this.validarRegistro()) return;
    this.ejecutarRegistro(true);
  }

  registrarSalida(): void {
    if (!this.validarRegistro(true)) return;

    if (this.accionPendiente === AccionMarcacionPendiente.SALIDA_DEFINITIVA) {
      this.ejecutarRegistro(false, false);
      return;
    }

    this.dialogos.confirmar({
      titulo: 'Tipo de Salida',
      mensaje: '¿Es horario de almuerzo?',
      si: 'Sí, es almuerzo',
      no: 'No, salida definitiva',
      ancho: '400px',
      cerrable: false,
      botonCerrar: true
    }).pipe(untilDestroyed(this)).subscribe(esAlmuerzo => {
      if (esAlmuerzo === null || esAlmuerzo === undefined) return;
      this.ejecutarRegistro(false, esAlmuerzo);
    });
  }

  private crearContexto(ubicacion: any): MarcacionContexto {
    return {
      usuarioId: this.usuarioSeleccionado.id,
      sucursalId: this.sucursalActualId,
      deviceId: this.dispositivoService.obtenerDeviceId(),
      deviceInfo: this.dispositivoService.obtenerInfoDispositivo(),
      embedding: this.embeddingCapturado
    };
  }

  private ejecutarRegistro(esEntrada: boolean, esSalidaAlmuerzo?: boolean) {
    this.cargando = true;
    const contexto = this.crearContexto(null);
    if (esSalidaAlmuerzo != null) {
      contexto.esSalidaAlmuerzo = esSalidaAlmuerzo;
    }
    esEntrada ? this.guardarEntrada(contexto) : this.guardarSalida(contexto);
  }

  private guardarEntrada(contexto: MarcacionContexto) {
    this.marcacionService.onRegistrarEntrada(contexto)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (res) => this.finalizarRegistro(res, 'Entrada'),
        error: (err) => this.manejarErrorMarcacion(err)
      });
  }

  private guardarSalida(contexto: MarcacionContexto) {
    this.marcacionService.onRegistrarSalida(contexto)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (res) => this.finalizarRegistro(res, 'Salida'),
        error: (err) => this.manejarErrorMarcacion(err)
      });
  }

  private manejarErrorMarcacion(err: unknown): void {
    this.cargando = false;
    const graphQLError = (err as { graphQLErrors?: Array<{ message?: string }> })?.graphQLErrors?.[0]?.message;
    const mensaje = graphQLError
      || (err as { message?: string })?.message
      || 'No se pudo registrar la marcación';
    this.notificarError(mensaje, NotificacionColor.danger);
    this.cdr.markForCheck();
  }

  private finalizarRegistro(marcacion: Marcacion, tipo: 'Entrada' | 'Salida') {
    this.cargando = false;
    const hora = tipo === 'Entrada' ? new Date(marcacion.fechaEntrada) : new Date(marcacion.fechaSalida);
    const usuarioId = this.usuarioSeleccionado?.id;
    const embedding = this.embeddingCapturado ? [...this.embeddingCapturado] : null;
    const score = this.embeddingScoreCapturado;

    this.notificacionService.notification$.next({
      texto: `${tipo} registrada exitosamente a las ${hora.toLocaleTimeString()}`,
      color: NotificacionColor.success,
      duracion: 4
    });

    void this.finalizarEnriquecimientoPerfil(usuarioId, embedding, score);
    this.limpiarEstadosCamara();
    this.verificarMarcacionActiva();
  }

  private async finalizarEnriquecimientoPerfil(
    usuarioId: number | undefined,
    embedding: number[] | null,
    score: number | null
  ): Promise<void> {
    if (!usuarioId || !embedding?.length || score == null) {
      return;
    }
    await this.faceHelper.actualizarGaleriaPostMarcacion(usuarioId, embedding, score);
  }

  private validarRegistro(esSalida = false): boolean {
    if (esSalida && !this.marcacionActiva) {
      this.notificarError('No hay una entrada activa para registrar salida');
      return false;
    }
    if (!esSalida && !this.usuarioSeleccionado?.id) {
      this.notificarError('Debe seleccionar su usuario primero');
      return false;
    }
    if (this.sucursalActualId == null) {
      this.notificarError('No se pudo determinar la sucursal actual', NotificacionColor.danger);
      return false;
    }
    if (!this.reconocimientoExitoso) {
      this.notificarError('Debe verificar su identidad con reconocimiento facial primero');
      return false;
    }
    if (this.verificacionEnServidor) {
      // El central ya aplicó el umbral: alcanza con que la verificación sea de la persona en pantalla.
      if (!this.embeddingCapturado?.length || this.usuarioVerificadoId == null
        || this.usuarioVerificadoId !== this.usuarioSeleccionado?.id) {
        this.reconocimientoExitoso = false;
        this.notificarError('La verificación facial no corresponde al usuario seleccionado. Vuelva a verificar.');
        return false;
      }
      return true;
    }
    if (!this.embeddingCapturado?.length || !this.referenciaGaleria) {
      this.notificarError('No hay datos de verificación facial válidos');
      return false;
    }
    if (!this.faceHelper.embeddingCumpleUmbralVerificacion(
      this.embeddingCapturado,
      this.referenciaGaleria,
      UMBRAL_SIMILITUD_VERIFICACION
    )) {
      this.reconocimientoExitoso = false;
      this.notificarError(
        'El rostro verificado no coincide con el usuario seleccionado. Debe ser la persona indicada en pantalla.',
        NotificacionColor.danger
      );
      return false;
    }
    return true;
  }

  private notificarError(texto: string, color: NotificacionColor = NotificacionColor.warn) {
    this.notificacionService.notification$.next({ texto, color, duracion: 3 });
  }
}
