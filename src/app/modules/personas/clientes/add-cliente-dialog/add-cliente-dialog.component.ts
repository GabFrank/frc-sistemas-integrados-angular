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
  creditoControl = new FormControl(0, Validators.min(0));
  tributaControl = new FormControl(false)
  /** Tope de descuento propio del cliente, en %. Vacío = usa el tope general. */
  descuentoTopeControl = new FormControl<number | null>(null, [Validators.min(0.01), Validators.max(100)])
  /** El tope con el que se cargó el cliente: solo se guarda si cambió. */
  private descuentoTopeCargado: number | null = null;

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
    private mainService: MainService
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
        newCliente.credito = this.creditoControl.value;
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
            this.guardarDescuentoTopeYCerrar(clienteRes);
          }
        })
      }
    })
  }

  /** El tope va después del cliente: necesita su id. Si no cambió, no se llama al central. */
  private guardarDescuentoTopeYCerrar(clienteRes: Cliente) {
    const tope = this.descuentoTopeActual();
    if (!this.descuentoTopeControl.enabled || tope === this.descuentoTopeCargado) {
      this.notificacionService.openGuardadoConExito();
      this.dialogRef.close(this.selectedCliente);
      return;
    }
    this.clienteService.onSaveClienteDescuentoTope(clienteRes.id, tope, true, { avisarExito: false }).pipe(
      // El motivo ya lo mostró el servicio; el diálogo sigue abierto para reintentar solo el tope.
      terminarSiFalla(() => this.notificacionService.openWarn('El cliente se guardó, pero no se pudo guardar el tope de descuento.', 8)),
      untilDestroyed(this)
    ).subscribe((topeRes: Cliente) => {
      this.descuentoTopeCargado = tope;
      this.selectedCliente.descuentoTopePorcentaje = topeRes?.descuentoTopePorcentaje ?? tope ?? undefined;
      this.notificacionService.openGuardadoConExito();
      this.dialogRef.close(this.selectedCliente);
    })
  }

}
