import { terminarSiFalla } from '../../../../commons/core/utils/rxjsUtils';
import { esRechazoDelServidor } from '../../../../commons/core/utils/graphqlErrorUtils';
import { LECTURA_ESTRICTA } from '../../../../generics/generic-crud.service';
import { PROPAGAR_ERROR_DE_RED, SIN_AVISO_DEL_GENERICO } from '../../../../generics/generic-crud.constantes';
import { of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { UsuarioService } from '../../../personas/usuarios/usuario.service';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { DateAdapter } from '@angular/material/core';
import { FechaPyDateAdapter } from '../../../../shared/utils/fecha-py-date-adapter';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';

import { dateToString, stringToLocalDate } from '../../../../commons/core/utils/dateUtils';
import { CurrencyMask } from '../../../../commons/core/utils/numbersUtils';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';

import { Persona } from '../../../personas/persona/persona.model';
import { PersonaService } from '../../../personas/persona/persona.service';
import { Funcionario } from '../../../personas/funcionarios/funcionario.model';
import { FuncionarioInput } from '../../../personas/funcionarios/funcionario-input.model';
import { FuncionarioService } from '../../../personas/funcionarios/funcionario.service';
import { Ciudad } from '../../../general/ciudad/ciudad.model';
import { Sucursal } from '../../../empresarial/sucursal/sucursal.model';
import { SucursalService } from '../../../empresarial/sucursal/sucursal.service';

import { LegajoService, UbicacionFuncionario } from '../legajo.service';
import { FuncionarioDocumento } from '../legajo.model';

/**
 * Foto de perfil — se guarda como FuncionarioDocumento con tipo dedicado 'FOTO_PERFIL'.
 * El botón "Cambiar foto" dispara directamente el selector de archivos del SO (input file
 * oculto); al elegir imagen se sube en un solo paso, sin diálogo ni selección manual de tipo.
 * Fallback de visualización, en orden: documento FOTO_PERFIL más reciente -> foto de frente del
 * registro facial de marcación (imagen 'perfil' del usuario) -> funcionario.imagenPrincipal -> avatar genérico.
 */
const FOTO_PERFIL_TIPO = 'FOTO_PERFIL';
const AVATAR_DEFAULT = 'assets/avatar-3x4.png';

@UntilDestroy()
@Component({
  selector: 'app-informacion-general',
  templateUrl: './informacion-general.component.html',
  styleUrls: ['./informacion-general.component.scss'],
  // dd/mm/aaaa tipeado: el NativeDateAdapter lo leería como mes/día.
  providers: [{ provide: DateAdapter, useClass: FechaPyDateAdapter }],
})
export class InformacionGeneralComponent implements OnInit, OnChanges {

  @Input() funcionarioId: number;
  /** Alta desde Personas («Crear funcionario»): la persona ya elegida, para no buscarla por documento. */
  @Input() persona: Persona;
  @Output() guardado = new EventEmitter<number>();
  // Notifica al legajo padre la foto vigente (data URL) para pintar el avatar de la cabecera.
  @Output() fotoCambiada = new EventEmitter<string>();
  // Clic en la foto: el legajo la muestra ampliada (el mismo visor que el avatar de la cabecera).
  @Output() verFoto = new EventEmitter<string>();

  // ---- Persona ----
  documentoControl = new FormControl(null, Validators.required);
  nombreControl = new FormControl(null, Validators.required);
  nacimientoControl = new FormControl(null);
  sexoControl = new FormControl(null);
  direccionControl = new FormControl(null);
  telefonoControl = new FormControl(null);
  emailControl = new FormControl(null);
  ciudadControl = new FormControl<Ciudad>(null);

  // ---- Datos laborales ----
  fechaIngresoControl = new FormControl(null);
  sucursalControl = new FormControl(null, Validators.required);
  supervisadoPorIdControl = new FormControl(null);
  activoControl = new FormControl(true);
  fasePruebaControl = new FormControl(true);
  diaristaControl = new FormControl(false);
  codigoInternoControl = new FormControl(null);
  // Limite de venta a credito del funcionario. El backend replica este valor al Cliente
  // vinculado a la persona (FuncionarioGraphQL.saveFuncionario), que es lo que el POS
  // consulta al vender a credito.
  creditoControl = new FormControl<number | null>(0);
  /** El crédito con el que se cargó el legajo (#735): si no cambió se manda null y el central conserva el que hay. */
  private creditoCargado: number | null = null;

  // ---- IPS ----
  ipsActivoControl = new FormControl(false);
  numeroIpsControl = new FormControl({ value: null, disabled: true });
  fechaIngresoIpsControl = new FormControl({ value: null, disabled: true });

  // ---- Forma de cobro ----
  // Mismo patron que IPS: el toggle es el que clasifica, y solo cuando esta en true
  // se habilita el numero de cuenta. La cuenta no se exige: se puede marcar que cobra
  // por banco y cargar el numero despues.
  cobraBancoControl = new FormControl(false);
  cuentaBancariaControl = new FormControl({ value: null, disabled: true });

  // ---- Contacto de emergencia ----
  contactoEmergenciaNombreControl = new FormControl(null);
  contactoEmergenciaTelefonoControl = new FormControl(null);

  formGroup: FormGroup;

  sexoOptions: { value: string; label: string }[] = [
    { value: 'M', label: 'Masculino' },
    { value: 'F', label: 'Femenino' }
  ];

  currencyMask = new CurrencyMask();

  /** Vacío queda vacío (NULL), no 0 (#735). */

  opcionesCredito = { ...this.currencyMask.currencyOptionsGuarani, nullable: true };

  sucursalList: Sucursal[] = [];

  // Estado precalculado para el template (regla del proyecto: nada de funciones/getters en HTML)
  esEdicion = false;
  tituloFormulario = 'Nuevo funcionario';
  puedeSubirFoto = false;
  subiendoFoto = false;
  ipsActivo = false;
  cobraBanco = false;
  fotoPerfilSrc = AVATAR_DEFAULT;
  readonly fotoDefault = AVATAR_DEFAULT;
  /** La foto al cargar el funcionario: la del registro facial solo la reemplaza si nadie la cambió. */
  private fotoInicial: string = AVATAR_DEFAULT;
  hoy = new Date();

  /** Domicilio en el mapa que cargó el funcionario en la app. Solo lectura. */
  ubicacion: UbicacionFuncionario | null = null;
  /** Falso mientras carga o si no se pudo consultar: ahí no se dice «Sin cargar». */
  ubicacionConsultada = false;

  // Estado interno de guardado
  private personaActual: Persona = null;
  private personaId: number = null;

  constructor(
    private personaService: PersonaService,
    private funcionarioService: FuncionarioService,
    private sucursalService: SucursalService,
    private legajoService: LegajoService,
    private notificacion: NotificacionSnackbarService,
    private usuarioService: UsuarioService
  ) { }

  ngOnInit(): void {
    this.formGroup = new FormGroup({
      documento: this.documentoControl,
      nombre: this.nombreControl,
      sucursal: this.sucursalControl
    });

    this.ipsActivoControl.valueChanges.pipe(untilDestroyed(this)).subscribe(v => this.aplicarEstadoIps(!!v));
    this.cobraBancoControl.valueChanges.pipe(untilDestroyed(this)).subscribe(v => this.aplicarEstadoCobraBanco(!!v));

    this.cargarCatalogos();
    this.cargarFuncionario();
    this.actualizarPrecomputados();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['funcionarioId'] && !changes['funcionarioId'].firstChange) {
      this.cargarFuncionario();
      this.actualizarPrecomputados();
    }
  }

  private actualizarPrecomputados(): void {
    this.esEdicion = this.funcionarioId != null;
    this.tituloFormulario = this.esEdicion ? 'Editar funcionario' : 'Nuevo funcionario';
    this.puedeSubirFoto = this.esEdicion;
  }

  private aplicarEstadoIps(activo: boolean): void {
    this.ipsActivo = activo;
    if (activo) {
      this.numeroIpsControl.enable({ emitEvent: false });
      this.fechaIngresoIpsControl.enable({ emitEvent: false });
    } else {
      this.numeroIpsControl.disable({ emitEvent: false });
      this.fechaIngresoIpsControl.disable({ emitEvent: false });
    }
  }

  private aplicarEstadoCobraBanco(cobraBanco: boolean): void {
    this.cobraBanco = cobraBanco;
    if (cobraBanco) {
      this.cuentaBancariaControl.enable({ emitEvent: false });
    } else {
      this.cuentaBancariaControl.disable({ emitEvent: false });
    }
  }

  private cargarCatalogos(): void {
    this.sucursalService.onGetAllSucursales().pipe(untilDestroyed(this)).subscribe(res => {
      this.sucursalList = res || [];
    });
  }

  /**
   * Es una edición y el funcionario no se pudo leer: el formulario quedó en blanco y sin la persona. Guardar
   * así crearía otra persona y le reasignaría el funcionario, así que no se deja (#390).
   */
  cargaFallida = false;
  /** Leyendo el funcionario de una edición: hasta que llegue tampoco se puede guardar. */
  cargandoFuncionario = false;

  cargarFuncionario(): void {
    if (this.funcionarioId == null) {
      this.cargaFallida = false;
      this.cargandoFuncionario = false;
      this.limpiarFormulario();
      if (this.persona != null) {
        this.documentoControl.setValue(this.persona.documento);
        this.precargarPersona(this.persona);
      }
      return;
    }
    this.cargandoFuncionario = true;
    this.funcionarioService.onGetFuncionarioById(this.funcionarioId)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (f: Funcionario) => {
          this.cargandoFuncionario = false;
          this.cargaFallida = f == null;
          if (f == null) { return; }
          this.precargar(f);
          this.cargarFoto();
          this.cargarUbicacion();
        },
        // El aviso del error lo da el genérico.
        error: () => {
          this.cargandoFuncionario = false;
          this.cargaFallida = true;
        },
      });
  }

  private precargar(f: Funcionario): void {
    this.personaActual = f.persona;
    this.personaId = f.persona?.id;

    this.documentoControl.setValue(f.persona?.documento);
    this.nombreControl.setValue(f.persona?.nombre);
    this.nacimientoControl.setValue(f.persona?.nacimiento ? stringToLocalDate(f.persona.nacimiento as any) : null);
    this.sexoControl.setValue(f.persona?.sexo);
    this.direccionControl.setValue(f.persona?.direccion);
    this.telefonoControl.setValue(f.persona?.telefono);
    this.emailControl.setValue(f.persona?.email);
    this.ciudadControl.setValue(f.persona?.ciudad ?? null);

    this.fechaIngresoControl.setValue(f.fechaIngreso ? stringToLocalDate(f.fechaIngreso as any) : null);
    this.sucursalControl.setValue(f.sucursal?.id);
    this.supervisadoPorIdControl.setValue(f.supervisadoPor?.id);
    this.activoControl.setValue(f.activo ?? true);
    this.fasePruebaControl.setValue(f.fasePrueba ?? true);
    this.diaristaControl.setValue(f.diarista ?? false);
    this.codigoInternoControl.setValue(f.codigoInterno);
    // vacío (null) se muestra vacío: el cliente hereda el límite de su grupo de convenio (#735)
    this.creditoCargado = f.credito ?? null;
    this.creditoControl.setValue(this.creditoCargado);

    this.ipsActivoControl.setValue(!!f.ipsActivo);
    this.aplicarEstadoIps(!!f.ipsActivo);
    this.numeroIpsControl.setValue(f.numeroIps);
    this.fechaIngresoIpsControl.setValue(f.fechaIngresoIps ? stringToLocalDate(f.fechaIngresoIps as any) : null);

    this.cobraBancoControl.setValue(!!f.cobraBanco);
    this.aplicarEstadoCobraBanco(!!f.cobraBanco);
    this.cuentaBancariaControl.setValue(f.cuentaBancaria);
    this.contactoEmergenciaNombreControl.setValue(f.contactoEmergenciaNombre);
    this.contactoEmergenciaTelefonoControl.setValue(f.contactoEmergenciaTelefono);

    this.fotoPerfilSrc = f.imagenPrincipal || AVATAR_DEFAULT;
    this.fotoInicial = this.fotoPerfilSrc;
    this.actualizarPrecomputados();
  }

  private limpiarFormulario(): void {
    this.personaActual = null;
    this.personaId = null;

    this.documentoControl.reset();
    this.nombreControl.reset();
    this.nacimientoControl.reset();
    this.sexoControl.reset();
    this.direccionControl.reset();
    this.telefonoControl.reset();
    this.emailControl.reset();
    this.ciudadControl.reset();

    this.fechaIngresoControl.reset();
    this.sucursalControl.reset();
    this.supervisadoPorIdControl.reset();
    this.activoControl.setValue(true);
    this.fasePruebaControl.setValue(true);
    this.diaristaControl.setValue(false);
    this.codigoInternoControl.reset();
    this.creditoCargado = null;
    this.creditoControl.setValue(0);

    this.ipsActivoControl.setValue(false);
    this.numeroIpsControl.reset();
    this.fechaIngresoIpsControl.reset();

    this.cobraBancoControl.setValue(false);
    this.cuentaBancariaControl.reset();
    this.contactoEmergenciaNombreControl.reset();
    this.contactoEmergenciaTelefonoControl.reset();

    this.fotoPerfilSrc = AVATAR_DEFAULT;
  }

  /** Busca una persona por documento; si existe, precarga sus datos. Si no, se completa como persona nueva. */
  onBuscarPersona(): void {
    const documento = (this.documentoControl.value || '').toString().trim();
    if (!documento) {
      this.notificacion.openWarn('Ingrese un documento para buscar');
      return;
    }
    this.personaService.onGetPorDocumento(documento, true, LECTURA_ESTRICTA).pipe(
      // No se pudo buscar: no es «no existe, cargala como nueva». Lo que había en el formulario no se toca (#390).
      terminarSiFalla(() => this.notificacion.openWarn('No se pudo buscar la persona. Volvé a intentar.', 5)),
      untilDestroyed(this)
    ).subscribe((p: Persona) => {
      if (p != null) {
        this.precargarPersona(p);
        this.notificacion.openSucess('Persona encontrada, datos precargados');
      } else {
        this.personaActual = null;
        this.personaId = null;
        this.notificacion.openWarn('No se encontró una persona con ese documento. Complete los datos para crear una nueva.');
      }
    });
  }

  private precargarPersona(p: Persona): void {
    this.personaActual = p;
    this.personaId = p.id;
    this.nombreControl.setValue(p.nombre);
    this.nacimientoControl.setValue(p.nacimiento ? stringToLocalDate(p.nacimiento as any) : null);
    this.sexoControl.setValue(p.sexo);
    this.direccionControl.setValue(p.direccion);
    this.telefonoControl.setValue(p.telefono);
    this.emailControl.setValue(p.email);
    this.ciudadControl.setValue(p.ciudad ?? null);
  }

  private cargarFoto(): void {
    this.legajoService.onGetDocumentos(this.funcionarioId).pipe(untilDestroyed(this)).subscribe((docs: FuncionarioDocumento[]) => {
      const candidatos = (docs || []).filter(d => !d.anulado && d.tipo === FOTO_PERFIL_TIPO);
      if (candidatos.length === 0) {
        this.cargarFotoRegistroFacial();
        return;
      }
      candidatos.sort((a, b) => {
        const fa = new Date((a.fechaSubida || a.creadoEn) as any).getTime();
        const fb = new Date((b.fechaSubida || b.creadoEn) as any).getTime();
        return fb - fa;
      });
      const ultimo = candidatos[0];
      this.legajoService.onGetDocumentoContenido(ultimo.id).pipe(untilDestroyed(this)).subscribe((contenido: string) => {
        if (contenido) {
          this.fotoPerfilSrc = contenido.startsWith('data:')
            ? contenido
            : 'data:' + (ultimo.mimeType || 'image/png') + ';base64,' + contenido;
          this.fotoCambiada.emit(this.fotoPerfilSrc);
        }
      });
    });
  }

  private cargarUbicacion(): void {
    const funcionarioId = this.funcionarioId;
    this.ubicacion = null;
    this.ubicacionConsultada = false;
    this.legajoService.onGetUbicacion(funcionarioId).pipe(untilDestroyed(this)).subscribe({
      next: ubicacion => {
        if (this.funcionarioId !== funcionarioId) { return; }
        this.ubicacion = ubicacion?.url ? ubicacion : null;
        this.ubicacionConsultada = true;
      },
      // Un central sin actualizar o un rol sin permiso: el legajo queda sin el dato.
      error: () => undefined,
    });
  }

  /** El avatar genérico no se amplía. */
  onVerFoto(): void {
    if (this.fotoPerfilSrc && this.fotoPerfilSrc !== AVATAR_DEFAULT) {
      this.verFoto.emit(this.fotoPerfilSrc);
    }
  }

  /**
   * Sin foto subida al legajo: la foto de frente que se sacó al hacer el registro facial para
   * marcar. Se guarda por usuario con tipo 'perfil'. Si no tiene usuario o registro, queda el avatar.
   */
  private cargarFotoRegistroFacial(): void {
    const personaId = this.personaId;
    if (personaId == null) { return; }
    this.usuarioService.onGetUsuarioPorPersonaId(personaId, true, SIN_AVISO_DEL_GENERICO).pipe(
      switchMap(usuario => usuario?.id != null
        ? this.usuarioService.onGetUsuarioImages(usuario.id, 'perfil', true, SIN_AVISO_DEL_GENERICO)
        : of([] as string[])),
      catchError(() => of([] as string[])),
      untilDestroyed(this)
    ).subscribe((imgs: string[]) => {
      // Se descarta si mientras tanto cambió de funcionario o se subió una foto.
      if (!imgs?.length || this.personaId !== personaId || this.fotoPerfilSrc !== this.fotoInicial) { return; }
      this.fotoPerfilSrc = imgs[0];
      this.fotoCambiada.emit(this.fotoPerfilSrc);
    });
  }

  /** El input file oculto abre el selector del SO; al elegir imagen se sube en un solo paso. */
  onFotoSeleccionada(event: any): void {
    const file: File = event?.target?.files?.[0];
    if (file == null) { return; }
    // Se limpia el input para que elegir el mismo archivo dos veces vuelva a disparar change.
    if (event?.target) { event.target.value = ''; }

    if (this.funcionarioId == null) {
      this.notificacion.openWarn('Guarde el funcionario antes de subir la foto.');
      return;
    }
    if (!file.type || !file.type.startsWith('image/')) {
      this.notificacion.openWarn('Seleccione un archivo de imagen.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const contenidoBase64 = reader.result as string;
      // Preview inmediato mientras persiste.
      this.fotoPerfilSrc = contenidoBase64;
      this.fotoCambiada.emit(this.fotoPerfilSrc);
      this.subiendoFoto = true;
      this.legajoService.onSaveDocumento({
        funcionarioId: this.funcionarioId,
        tipo: FOTO_PERFIL_TIPO,
        nombreArchivo: file.name,
        contenidoBase64,
        mimeType: file.type,
        tamanoBytes: file.size,
        vencimiento: null,
        observacion: null
      }).pipe(untilDestroyed(this)).subscribe({
        // Sin el handler de error el botón se quedaba en "Subiendo…" para siempre.
        error: () => { this.subiendoFoto = false; },
        next: (doc: FuncionarioDocumento) => {
          this.subiendoFoto = false;
          if (doc == null) { return; }
          this.cargarFoto();
        },
      });
    };
    reader.readAsDataURL(file);
  }

  private up(valor: any): string {
    return valor != null ? valor.toString().trim().toUpperCase() : null;
  }

  onGuardar(): void {
    if (this.cargandoFuncionario) { return; }
    if (this.cargaFallida) {
      this.notificacion.openWarn('No se pudo cargar el funcionario: reintentá la carga antes de guardar.');
      return;
    }
    this.documentoControl.markAsTouched();
    this.nombreControl.markAsTouched();
    this.sucursalControl.markAsTouched();

    if (this.documentoControl.invalid || this.nombreControl.invalid || this.sucursalControl.invalid) {
      this.notificacion.openWarn('Complete los campos obligatorios: documento, nombre y sucursal.');
      return;
    }

    const persona = new Persona();
    if (this.personaActual != null) {
      Object.assign(persona, this.personaActual);
    }
    persona.nombre = this.up(this.nombreControl.value);
    persona.documento = this.up(this.documentoControl.value);
    persona.nacimiento = this.nacimientoControl.value;
    persona.sexo = this.sexoControl.value;
    persona.direccion = this.up(this.direccionControl.value);
    persona.telefono = this.telefonoControl.value;
    persona.email = this.up(this.emailControl.value);
    if (this.ciudadControl.value?.id != null) { persona.ciudad = this.ciudadControl.value; }
    persona.isFuncionario = true;

    const personaInput = persona.toInput();
    personaInput.id = this.personaId;

    // Paso intermedio: el verde es el del funcionario, uno solo (#501)
    this.personaService.onSavePersona(personaInput, true, { avisarExito: false }).pipe(terminarSiFalla(), untilDestroyed(this)).subscribe((personaGuardada: Persona) => {
      if (personaGuardada == null) { return; }
      this.personaId = personaGuardada.id;
      this.personaActual = personaGuardada;

      const input = new FuncionarioInput();
      input.id = this.funcionarioId;
      input.personaId = this.personaId;
      input.sucursalId = this.sucursalControl.value;
      input.fechaIngreso = dateToString(this.fechaIngresoControl.value, 'yyyy-MM-dd');
      input.supervisadoPorId = this.supervisadoPorIdControl.value;
      input.activo = this.activoControl.value;
      input.fasePrueba = this.fasePruebaControl.value;
      input.diarista = this.diaristaControl.value;
      input.codigoInterno = this.up(this.codigoInternoControl.value);
      // Vacio se manda como 0 (sin credito) y no como null: el backend interpreta null
      // como "no gestiono este campo" y preserva el valor anterior, con lo que nunca se
      // podria bajar el credito a cero desde el legajo.
      // Sin cambios se manda null: el central conserva el que hay. Si no, guardar otro dato del legajo convertía
      // el vacío (hereda el límite del grupo de convenio, #735) en 0, que bloquea el crédito.
      const credito: any = this.creditoControl.value;
      const creditoVacio = credito == null || credito === '';
      const sinCambio = creditoVacio ? this.creditoCargado == null : this.creditoCargado != null && Number(credito) === Number(this.creditoCargado);
      input.credito = sinCambio ? null : creditoVacio ? 0 : Number(credito);
      input.ipsActivo = this.ipsActivoControl.value;
      input.numeroIps = this.ipsActivoControl.value ? this.up(this.numeroIpsControl.value) : null;
      input.fechaIngresoIps = this.ipsActivoControl.value ? dateToString(this.fechaIngresoIpsControl.value, 'yyyy-MM-dd') : null;
      input.cobraBanco = this.cobraBancoControl.value;
      input.cuentaBancaria = this.cobraBancoControl.value ? this.up(this.cuentaBancariaControl.value) : null;
      input.contactoEmergenciaNombre = this.up(this.contactoEmergenciaNombreControl.value);
      input.contactoEmergenciaTelefono = this.contactoEmergenciaTelefonoControl.value;

      // Este formulario no gestiona cargo/sueldo/horario (tienen sus propias tabs en
      // el legajo, vía CambioCargoDialogComponent/CambioSalarioDialogComponent), así que NO
      // los manda: el backend preserva el valor guardado cuando el input viene sin ellos.
      // El credito sí se edita acá y por eso se envía siempre.
      //
      // Antes se reenviaban desde `funcionarioActual`, que es una foto tomada al abrir el
      // legajo y no se refresca. Si en el medio se cambiaba el salario por su diálogo,
      // guardar acá lo pisaba con el sueldo viejo — el síntoma era que el salario "volvía"
      // solo al mínimo legal, que suele ser el valor anterior.

      this.funcionarioService.onSaveFuncionario(input, true, PROPAGAR_ERROR_DE_RED).pipe(
        // Quedó a medias: se dice, y al volver a guardar se reusa la persona ya guardada (#390).
        // Un rechazo (su motivo ya lo mostró el servicio) no se arregla reintentando; sin respuesta, pudo guardarse.
        terminarSiFalla((error) => this.notificacion.openWarn(esRechazoDelServidor(error)
          ? 'Los datos personales se guardaron, pero el servidor rechazó los del funcionario.'
          : 'Los datos personales se guardaron; no se pudo confirmar si los del funcionario también: revisalos antes de volver a guardar.', 8)),
        untilDestroyed(this)
      ).subscribe((funcionarioGuardado: Funcionario) => {
        if (funcionarioGuardado == null) { return; }
        // Sin snackbar propio: el «Guardado con éxito» del genérico al guardar el funcionario es el
        // único verde (la persona se guarda sin aviso, #501).
        this.guardado.emit(funcionarioGuardado.id);
      });
    });
  }
}
