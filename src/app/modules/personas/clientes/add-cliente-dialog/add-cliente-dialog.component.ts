import { terminarSiFalla } from '../../../../commons/core/utils/rxjsUtils';
import { esRechazoDelServidor } from '../../../../commons/core/utils/graphqlErrorUtils';
import { Component, Inject, OnInit } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { CurrencyMask } from '../../../../commons/core/utils/numbersUtils';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { SearchListDialogComponent, SearchListtDialogData, TableData } from '../../../../shared/components/search-list-dialog/search-list-dialog.component';
import { PersonaSearchGQL } from '../../persona/graphql/personaSearch';
import { Persona } from '../../persona/persona.model';
import { Pais } from '../../../general/pais/pais.model';
import { BuscadorService } from '../../../../shared/services/buscador.service';
import { PersonaService } from '../../persona/persona.service';
import { MainService } from '../../../../main.service';
import { ROLES } from '../../roles/roles.enum';
import { Cliente, TipoCliente } from '../cliente.model';
import { ClienteService } from '../cliente.service';
import { GrupoConvenio } from '../../grupo-convenio/grupo-convenio.model';
import { GrupoConvenioService } from '../../grupo-convenio/grupo-convenio.service';

export interface AdicionarClienteData {
  ruc?: string;
  persona?: Persona;
  cliente?: Cliente;
}

@UntilDestroy()
@Component({
  selector: 'app-add-cliente-dialog',
  templateUrl: './add-cliente-dialog.component.html',
  styleUrls: ['./add-cliente-dialog.component.scss']
})
export class AddClienteDialogComponent implements OnInit {

  readonly ROLES = ROLES;

  selectedCliente: Cliente;
  /** La persona elegida ya es cliente, pero su cliente no se pudo leer: no se puede guardar (#390). */
  clienteNoLeido = false;
  /** Leyendo el cliente de la persona elegida: hasta que llegue tampoco se puede guardar. */
  leyendoCliente = false;
  selectedPersona: Persona;
  selectedPais: Pais;
  paisElegido = false;

  //cliente
  tipoControl = new FormControl(TipoCliente.NORMAL, Validators.required)
  personaControl = new FormControl()
  buscarControl = new FormControl()
  /** Vacío = NULL: hereda el límite del grupo principal; 0 = bloqueado (#735). */
  creditoControl = new FormControl<number | null>(null, Validators.min(0));
  tributaControl = new FormControl(false)
  /** Tope de descuento propio del cliente, en %. Vacío = usa el tope general. */
  descuentoTopeControl = new FormControl<number | null>(null, [Validators.min(0.01), Validators.max(100)])
  /** El tope con el que se cargó el cliente: solo se guarda si cambió. */
  private descuentoTopeCargado: number | null = null;
  /** El campo está bloqueado porque el grupo principal elegido fija el tope (#735), no por permisos. */
  private topeBloqueadoPorGrupo = false;

  /** Grupos de convenio del cliente (#735): ids elegidos y cuál es el principal. */
  gruposControl = new FormControl<number[]>([]);
  principalControl = new FormControl<number | null>(null);
  /** Activos más los que el cliente ya tenía (un inactivo se conserva, no se ofrece para sumar). */
  gruposOpciones: GrupoConvenio[] = [];
  private gruposActivos: GrupoConvenio[] = [];
  /** Los grupos con los que se cargó el cliente: solo se guardan si cambiaron. */
  private gruposCargados: number[] = [];
  private principalCargado: number | null = null;
  /** Si los grupos del cliente no se pudieron leer, no se guardan: se pisaría lo que tiene. */
  gruposLeidos = true;

  //persona
  nombreControl = new FormControl(null, Validators.required)
  apodoControl = new FormControl(null)
  documentoControl = new FormControl(null, Validators.required)
  telefonoControl = new FormControl(null, Validators.required)
  emailControl = new FormControl(null)
  nacimientoControl = new FormControl(null)
  direccionControl = new FormControl(null)

  tipoClienteList = Object.keys(TipoCliente)

  currency = new CurrencyMask;
  /** Como el resto, pero vacío queda vacío (NULL) en lugar de 0. */
  opcionesCredito = { ...this.currency.currencyOptionsGuarani, nullable: true };
  maxDate = new Date()

  formGroup: FormGroup;

  constructor(
    private personaService: PersonaService,
    private clienteService: ClienteService,
    @Inject(MAT_DIALOG_DATA) private data: AdicionarClienteData,
    private dialog: MatDialog,
    private personaSearch: PersonaSearchGQL,
    private notificacionService: NotificacionSnackbarService,
    private dialogRef: MatDialogRef<AddClienteDialogComponent>,
    private buscador: BuscadorService,
    private mainService: MainService,
    private grupoConvenioService: GrupoConvenioService
  ) { }

  ngOnInit(): void {

    this.formGroup = new FormGroup({
      'tipoControl': this.tipoControl,
      'creditoControl': this.creditoControl,
      'tributaControl': this.tributaControl,
      'descuentoTopeControl': this.descuentoTopeControl,
      'nombreControl': this.nombreControl,
      'apodoControl': this.apodoControl,
      'documentoControl': this.documentoControl,
      'telefonoControl': this.telefonoControl,
      'emailControl': this.emailControl,
      'nacimientoControl': this.nacimientoControl,
      'direccionControl': this.direccionControl
    })

    this.creditoControl.disable()

    this.grupoConvenioService.onGetActivos().pipe(untilDestroyed(this)).subscribe((activos) => {
      this.gruposActivos = activos ?? [];
      this.armarOpcionesGrupos([]);
    });
    this.gruposControl.valueChanges.pipe(untilDestroyed(this)).subscribe((ids) => {
      const lista = ids ?? [];
      if (lista.length === 1) this.principalControl.setValue(lista[0]);
      else if (!lista.includes(this.principalControl.value)) this.principalControl.setValue(null);
    });
    this.principalControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.actualizarBloqueoTope());

    // Solo quien gestiona tesorería puede cambiar el tope: el central lo exige igual.
    if (!this.puedeEditarDescuentoTope()) this.descuentoTopeControl.disable()

    this.tipoControl.valueChanges.pipe(untilDestroyed(this)).subscribe((res: TipoCliente) => {
      if (res === TipoCliente.NORMAL) {
        this.creditoControl.disable()
      } else {
        this.creditoControl.enable()
      }
    })

    if (this.data?.cliente != null) {
      this.selectedCliente = this.data?.cliente;
      this.selectedPersona = this.selectedCliente.persona;
      this.tipoControl.setValue(this.selectedCliente?.tipo)
      this.creditoControl.setValue(this.selectedCliente?.credito)
      this.tributaControl.setValue(this.selectedCliente?.tributa ?? false)
      this.cargarDescuentoTope(this.selectedCliente)
      this.cargarGrupos(this.selectedCliente?.id)
      this.nombreControl.setValue(this.selectedPersona.nombre)
      this.apodoControl.setValue(this.selectedPersona?.apodo)
      this.documentoControl.setValue(this.selectedPersona?.documento)
      this.telefonoControl.setValue(this.selectedPersona?.telefono)
      this.emailControl.setValue(this.selectedPersona?.email)
      this.nacimientoControl.setValue(new Date(this.selectedPersona?.nacimiento))
      this.direccionControl.setValue(this.selectedPersona?.direccion)
      this.cargarPais(this.selectedPersona?.id)
    } else if (this.data?.persona != null) {
      // Alta desde Personas («Crear cliente»): la persona ya está elegida.
      this.selectedPersona = new Persona;
      Object.assign(this.selectedPersona, this.data.persona);
      this.nombreControl.setValue(this.selectedPersona.nombre)
      this.apodoControl.setValue(this.selectedPersona?.apodo)
      this.documentoControl.setValue(this.selectedPersona?.documento)
      this.telefonoControl.setValue(this.selectedPersona?.telefono)
      this.emailControl.setValue(this.selectedPersona?.email)
      this.nacimientoControl.setValue(this.selectedPersona?.nacimiento != null ? new Date(this.selectedPersona.nacimiento) : null)
      this.direccionControl.setValue(this.selectedPersona?.direccion)
      this.cargarPais(this.selectedPersona?.id)
    }

  }

  private puedeEditarDescuentoTope(): boolean {
    const roles = this.mainService.usuarioActual?.roles ?? [];
    return roles.includes(ROLES.TESORERIA_GESTIONAR) || roles.includes(ROLES.ADMIN);
  }

  private cargarDescuentoTope(cliente: Cliente) {
    this.descuentoTopeCargado = cliente?.descuentoTopePorcentaje ?? null;
    this.descuentoTopeControl.setValue(this.descuentoTopeCargado);
    this.actualizarBloqueoTope();
  }

  /** El grupo principal elegido, si fija el tope (activo y con tope): mientras tanto no hay tope propio (#735). */
  get grupoQueFijaTope(): GrupoConvenio | null {
    const g = this.gruposOpciones.find((o) => +o.id === this.principalControl.value);
    return g != null && g.activo !== false && (g.descuentoTopePorcentaje ?? 0) > 0 ? g : null;
  }

  /** Aviso bajo el tope bloqueado: de dónde sale (#735). */
  get avisoTopeGrupo(): string | null {
    const g = this.grupoQueFijaTope;
    if (g == null) return null;
    return `Usa el tope del grupo ${g.nombre}: ${new Intl.NumberFormat('es-PY').format(g.descuentoTopePorcentaje)}%`;
  }

  /**
   * Con un grupo principal que fija el tope, el campo se vacía y se bloquea (el central borra el propio al guardar los
   * grupos). Sin ese grupo vuelve el tope cargado, editable solo con permiso.
   */
  private actualizarBloqueoTope() {
    if (this.grupoQueFijaTope != null) {
      this.topeBloqueadoPorGrupo = true;
      this.descuentoTopeControl.setValue(null, { emitEvent: false });
      this.descuentoTopeControl.disable({ emitEvent: false });
    } else if (this.topeBloqueadoPorGrupo) {
      this.topeBloqueadoPorGrupo = false;
      this.descuentoTopeControl.setValue(this.descuentoTopeCargado, { emitEvent: false });
      if (this.puedeEditarDescuentoTope()) this.descuentoTopeControl.enable({ emitEvent: false });
    }
  }

  private cargarGrupos(clienteId: number | null) {
    this.gruposCargados = [];
    this.principalCargado = null;
    this.gruposControl.setValue([], { emitEvent: false });
    this.principalControl.setValue(null);
    this.armarOpcionesGrupos([]);
    if (clienteId == null) {
      this.marcarGruposLeidos(true);
      return;
    }
    this.marcarGruposLeidos(false);
    this.grupoConvenioService.onGetDeCliente(clienteId).pipe(untilDestroyed(this)).subscribe({
      next: (miembros) => {
        if (this.selectedCliente?.id !== clienteId) return;
        const lista = miembros ?? [];
        this.gruposCargados = lista.map((m) => +m.grupoConvenio?.id);
        this.principalCargado = lista.find((m) => m.principal)?.grupoConvenio?.id != null
          ? +lista.find((m) => m.principal).grupoConvenio.id : null;
        this.armarOpcionesGrupos(lista.map((m) => m.grupoConvenio));
        this.gruposControl.setValue([...this.gruposCargados], { emitEvent: false });
        this.principalControl.setValue(this.principalCargado);
        this.marcarGruposLeidos(true);
      },
      // El aviso lo da el genérico; sin leerlos no se tocan.
      error: () => this.marcarGruposLeidos(false),
    });
  }

  private marcarGruposLeidos(leidos: boolean) {
    this.gruposLeidos = leidos;
    if (leidos) this.gruposControl.enable({ emitEvent: false });
    else this.gruposControl.disable({ emitEvent: false });
  }

  private armarOpcionesGrupos(delCliente: GrupoConvenio[]) {
    const porId = new Map<number, GrupoConvenio>();
    [...this.gruposActivos, ...(delCliente ?? [])].forEach((g) => {
      if (g?.id != null) porId.set(+g.id, g);
    });
    // los que ya se cargaron de un cliente anterior se mantienen si siguen elegidos
    (this.gruposControl.value ?? []).forEach((id) => {
      const g = this.gruposOpciones.find((o) => +o.id === id);
      if (g && !porId.has(id)) porId.set(id, g);
    });
    this.gruposOpciones = [...porId.values()].sort((a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? ''));
    this.actualizarBloqueoTope();
  }

  /** Grupos elegidos, para el selector del principal. */
  get gruposElegidos(): GrupoConvenio[] {
    const ids = this.gruposControl.value ?? [];
    return this.gruposOpciones.filter((g) => ids.includes(+g.id));
  }

  /** Aviso bajo el crédito vacío: de dónde sale el límite (#735). */
  get avisoLimiteGrupo(): string | null {
    if (this.creditoControl.value != null) return null;
    const g = this.gruposOpciones.find((o) => +o.id === this.principalControl.value);
    if (g?.limiteCredito == null || g.activo === false) return null;
    return `Usa el límite del grupo ${g.nombre}: ${new Intl.NumberFormat('es-PY').format(g.limiteCredito)}`;
  }

  private gruposCambiaron(): boolean {
    const ahora = [...(this.gruposControl.value ?? [])].sort((a, b) => a - b);
    const antes = [...this.gruposCargados].sort((a, b) => a - b);
    return ahora.join(',') !== antes.join(',') || (ahora.length > 0 && this.principalControl.value !== this.principalCargado);
  }

  /** Vacío es `null` (quitar el tope propio); nunca un string vacío. */
  private descuentoTopeActual(): number | null {
    const v: any = this.descuentoTopeControl.value;
    return v === null || v === undefined || v === '' ? null : Number(v);
  }

  onBuscarPersona() {
    let tableData: TableData[] = [
      {
        id: 'id',
        nombre: 'Id'
      },
      {
        id: 'nombre',
        nombre: 'Nombre'
      },
      {
        id: 'documento',
        nombre: 'Documento'
      }
    ]
    let data: SearchListtDialogData = {
      query: this.personaSearch,
      tableData: tableData,
      titulo: 'Buscar persona',
      search: true,
      texto: this.nombreControl.value,
      // Solo autobuscar si ya hay texto cargado (ej. se tipeó el nombre antes de
      // abrir el buscador). Sin texto, "buscar todo" carga la lista completa de
      // personas de una — igual que en app-select-funcionario, se espera a que
      // el usuario tipee.
      inicialSearch: !!this.nombreControl.value
    }
    this.dialog.open(SearchListDialogComponent, {
      data: data,
      width: '60%',
      height: '80%'
    }).afterClosed().subscribe((res: Persona) => {
      if ((res) != null) {
        this.selectedPersona = new Persona;
        Object.assign(this.selectedPersona, res);
        this.clienteNoLeido = false;
        if (res?.isCliente == true) {
          this.notificacionService.openWarn('Ya existe un cliente registrado con este documento')
          // El cliente que hubiera de una persona elegida antes no es el de esta: si quedara, guardar se lo
          // reasignaría a esta persona. Y si el de esta no se puede leer, guardar crearía otro (no hay
          // unicidad de cliente por persona en el central): no se deja guardar (#390).
          this.selectedCliente = null;
          this.leyendoCliente = true;
          this.clienteService.onGetByPersonaId(res.id).pipe(untilDestroyed(this)).subscribe({
            next: (res2: Cliente) => {
              this.leyendoCliente = false;
              this.selectedCliente = res2;
              this.clienteNoLeido = res2 == null;
              this.tipoControl.setValue(this.selectedCliente?.tipo)
              this.creditoControl.setValue(this.selectedCliente?.credito)
              this.tributaControl.setValue(this.selectedCliente?.tributa ?? false)
              this.cargarDescuentoTope(this.selectedCliente)
              this.cargarGrupos(this.selectedCliente?.id)
            },
            // El aviso del error lo da el genérico.
            error: () => {
              this.leyendoCliente = false;
              this.clienteNoLeido = true;
            },
          })
        } else if (this.data?.cliente == null) {
          // En un alta, el cliente cargado de una persona elegida antes tampoco es el de esta.
          this.selectedCliente = null;
          // ni su tope: el que se ve sería el de la persona anterior
          this.cargarDescuentoTope(null);
          this.cargarGrupos(null);
        }
        this.nombreControl.setValue(this.selectedPersona.nombre)
        this.apodoControl.setValue(this.selectedPersona?.apodo)
        this.documentoControl.setValue(this.selectedPersona?.documento)
        this.telefonoControl.setValue(this.selectedPersona?.telefono)
        this.emailControl.setValue(this.selectedPersona?.email)
        this.nacimientoControl.setValue(new Date(this.selectedPersona?.nacimiento))
        this.direccionControl.setValue(this.selectedPersona?.direccion)
        this.cargarPais(this.selectedPersona?.id)
      }
    })
  }

  /** Pais del receptor (#666): se muestra el guardado y solo se manda si se elige otro. */
  private cargarPais(personaId: number) {
    this.selectedPais = null;
    this.paisElegido = false;
    if (personaId == null) return;
    this.personaService.onGetPaisDePersona(personaId).pipe(untilDestroyed(this)).subscribe(res => {
      // otra persona elegida mientras tanto: esta respuesta ya no es de la que se muestra
      if (res?.id == personaId && this.selectedPersona?.id == personaId && !this.paisElegido) this.selectedPais = res?.pais ?? null;
    });
  }

  onBuscarPais() {
    this.buscador.abrir('pais').pipe(untilDestroyed(this)).subscribe((pais: Pais) => {
      if (pais != null) {
        this.selectedPais = pais;
        this.paisElegido = true;
      }
    });
  }

  onCrearPersona() {

  }

  onFechaNacimienntoChange(e) {

  }

  onCancel() {
    this.dialogRef.close(this.selectedCliente)
  }

  onSave() {
    if (this.clienteNoLeido || this.leyendoCliente) return;
    if ((this.gruposControl.value ?? []).length > 1 && this.principalControl.value == null) {
      this.notificacionService.openWarn('Elegí cuál es el grupo principal.');
      return;
    }
    let newPersona = new Persona()
    if (this.selectedPersona != null) Object.assign(newPersona, this.selectedPersona)
    newPersona.nombre = this.nombreControl.value;
    newPersona.apodo = this.apodoControl.value;
    newPersona.documento = this.documentoControl.value;
    newPersona.direccion = this.direccionControl.value;
    newPersona.nacimiento = this.nacimientoControl.value;
    newPersona.email = this.emailControl.value;
    newPersona.telefono = this.telefonoControl.value;
    newPersona.pais = this.paisElegido ? this.selectedPais : undefined;
    
    // Paso intermedio: el verde es el del final (#501)
    this.personaService.onSavePersona(newPersona.toInput(), true, { avisarExito: false }).pipe(terminarSiFalla(), untilDestroyed(this)).subscribe((personaRes: Persona) => {
      if (personaRes != null) {
        this.selectedPersona = personaRes;
        let esClienteNuevo = this.selectedCliente == null;
        let newCliente = new Cliente;
        if (this.selectedCliente != null) Object.assign(newCliente, this.selectedCliente)

        // CRÍTICO: Actualizar los campos del Cliente con los valores de la Persona actualizada
        newCliente.persona = this.selectedPersona;
        newCliente.nombre = this.selectedPersona.nombre;  // ✅ Usar nombre actualizado
        newCliente.direccion = this.selectedPersona.direccion;  // ✅ Usar dirección actualizada
        newCliente.documento = this.selectedPersona.documento;  // ✅ Usar documento actualizado

        newCliente.tipo = this.tipoControl.value;
        // vacío = NULL, no 0: 0 bloquea el crédito y NULL hereda el límite del grupo (#735)
        const credito: any = this.creditoControl.value;
        newCliente.credito = credito === '' || credito == null ? null : Number(credito);
        newCliente.tributa = this.tributaControl.value;
        // Cliente nuevo cargado a mano: no pasó por la consulta de la SET.
        // Si es edición, se conserva el verificadoSet ya existente (copiado por Object.assign).
        if (esClienteNuevo) {
          newCliente.verificadoSet = false;
        }

        // El verde es el de abajo, uno solo: antes salían tres iguales (persona, cliente y este) (#501)
        this.clienteService.onSaveCliente(newCliente.toInput(), true, { avisarExito: false }).pipe(
          // Quedó a medias: se dice, y al volver a guardar se reusa la persona ya guardada (#390).
          // Un rechazo (su motivo ya lo mostró el servicio) no se arregla reintentando; sin respuesta, pudo guardarse.
          terminarSiFalla((error) => this.notificacionService.openWarn(esRechazoDelServidor(error)
            ? 'Los datos de la persona se guardaron, pero el servidor rechazó el cliente.'
            : 'Los datos de la persona se guardaron; no se pudo confirmar si el cliente también: revisalo antes de volver a guardar.', 8)),
          untilDestroyed(this)
        ).subscribe((clienteRes: Cliente) => {
          if (clienteRes != null) {
            this.selectedCliente = clienteRes;
            this.guardarGruposYSeguir(clienteRes);
          }
        })
      }
    })
  }

  /**
   * Los grupos van primero, después del cliente (necesitan su id): un principal con tope borra el tope propio en el
   * central, y sacar el grupo antes deja fijar uno propio en el mismo guardado (#735). Si no cambiaron, no se llama.
   */
  private guardarGruposYSeguir(clienteRes: Cliente) {
    if (!this.gruposLeidos || !this.gruposCambiaron()) {
      this.guardarDescuentoTopeYCerrar(clienteRes);
      return;
    }
    const ids = [...(this.gruposControl.value ?? [])];
    const principal = ids.length > 0 ? this.principalControl.value : null;
    this.grupoConvenioService.onSaveClienteGrupos(clienteRes.id, ids, principal).pipe(
      // El motivo ya lo mostró el servicio; el diálogo sigue abierto para reintentar.
      terminarSiFalla(() => this.notificacionService.openWarn('El cliente se guardó, pero no se pudieron guardar los grupos de convenio.', 8)),
      untilDestroyed(this)
    ).subscribe((res) => {
      if (res == null) {
        this.notificacionService.openWarn('El cliente se guardó, pero no se pudieron guardar los grupos de convenio.', 8);
        return;
      }
      this.gruposCargados = ids;
      this.principalCargado = principal;
      this.selectedCliente.gruposConvenio = res;
      this.selectedCliente.grupoPrincipal = res.find((m) => m.principal)?.grupoConvenio;
      if (this.grupoQueFijaTope != null) {
        // el central borró el tope propio
        this.descuentoTopeCargado = null;
        this.selectedCliente.descuentoTopePorcentaje = undefined;
      }
      this.guardarDescuentoTopeYCerrar(clienteRes);
    })
  }

  /** El tope va al final. Bloqueado o sin cambios, no se llama al central. */
  private guardarDescuentoTopeYCerrar(clienteRes: Cliente) {
    const tope = this.descuentoTopeActual();
    if (!this.descuentoTopeControl.enabled || tope === this.descuentoTopeCargado) {
      this.cerrarGuardado();
      return;
    }
    this.clienteService.onSaveClienteDescuentoTope(clienteRes.id, tope, true, { avisarExito: false }).pipe(
      // El motivo ya lo mostró el servicio; el diálogo sigue abierto para reintentar solo el tope.
      terminarSiFalla(() => this.notificacionService.openWarn('El cliente se guardó, pero no se pudo guardar el tope de descuento.', 8)),
      untilDestroyed(this)
    ).subscribe((topeRes: Cliente) => {
      this.descuentoTopeCargado = tope;
      this.selectedCliente.descuentoTopePorcentaje = topeRes?.descuentoTopePorcentaje ?? tope ?? undefined;
      this.cerrarGuardado();
    })
  }

  private cerrarGuardado() {
    this.notificacionService.openGuardadoConExito();
    this.dialogRef.close(this.selectedCliente);
  }

}
