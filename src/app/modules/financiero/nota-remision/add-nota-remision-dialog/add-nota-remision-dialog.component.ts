import { Component, Inject, OnInit } from '@angular/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { FormControl } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { MainService } from '../../../../main.service';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { NotaRemisionService } from '../nota-remision.service';
import {
  MODALIDADES_TRANSPORTE,
  MOTIVOS_NOTA_REMISION,
  NotaRemision,
  NotaRemisionItem,
  NotaRemisionItemInput,
  OrigenNotaRemision,
  TipoTransporteNr
} from '../nota-remision.model';
import { dateToString } from '../../../../commons/core/utils/dateUtils';

/** Las 18 sucursales de la empresa están en Canindeyú; el usuario puede cambiarlo. */
const DEPARTAMENTO_POR_DEFECTO = 'CANINDEYU';
import { FuncionarioService } from '../../../personas/funcionarios/funcionario.service';
import { FuncionarioSearchGQL } from '../../../personas/funcionarios/graphql/funcionarioSearch';
import { VehiculoSearchGQL } from '../../../activos/vehiculos/vehiculo/graphql/vehiculoSearch';
import { LocalesDeSalidaGQL } from '../graphql/localesDeSalida';
import { ROLES } from '../../../personas/roles/roles.enum';
import { avisoResultadoSifen } from '../../documento-electronico/aviso-resultado-sifen';
import {
  SearchListDialogComponent,
  SearchListtDialogData
} from '../../../../shared/components/search-list-dialog/search-list-dialog.component';

export interface AddNotaRemisionDialogData {
  origen: OrigenNotaRemision;
  /** Id de la transferencia o de la factura, según el origen. */
  referenciaId?: number;
  sucursalId?: number;
  /** Para mostrar en el título para qué sucursal es la nota (alta manual desde el central). */
  sucursalNombre?: string;
}

/**
 * Alta de una nota de remisión. El borrador lo arma el central (`prellenarNotaRemision`): acá no se
 * calcula nada fiscal, solo se muestra, se deja editar lo editable y se manda.
 */
@UntilDestroy()
@Component({
  selector: 'app-add-nota-remision-dialog',
  templateUrl: './add-nota-remision-dialog.component.html',
  styleUrls: ['./add-nota-remision-dialog.component.scss']
})
export class AddNotaRemisionDialogComponent implements OnInit {

  motivos = MOTIVOS_NOTA_REMISION;
  modalidades = MODALIDADES_TRANSPORTE;
  tiposTransporte = [TipoTransporteNr.PROPIO, TipoTransporteNr.TERCERO];

  nota: NotaRemision = {};
  items: NotaRemisionItem[] = [];
  columnasItems = ['descripcion', 'cantidad', 'unidadMedida', 'acciones'];

  /**
   * Paginado de los ítems: una transferencia trae decenas y el final de la lista quedaba lejos.
   * `items` sigue siendo la lista completa (es la que se valida y se manda); `itemsPagina` es solo
   * lo que se ve. Se recalcula en `actualizarPagina()` para no llamar funciones desde el HTML.
   */
  itemsPagina: NotaRemisionItem[] = [];
  paginaItems = 0;
  tamanoPaginaItems = 10;
  readonly opcionesTamanoPagina = [10, 25, 50];

  cargando = false;
  guardando = false;

  /** Control del paso 0 cuando se entra sin referencia (origen manual o búsqueda). */
  referenciaControl = new FormControl(null);

  constructor(
    private service: NotaRemisionService,
    private mainService: MainService,
    private notificacionService: NotificacionSnackbarService,
    private dialogosService: DialogosService,
    private funcionarioService: FuncionarioService,
    private searchFuncionario: FuncionarioSearchGQL,
    private searchVehiculo: VehiculoSearchGQL,
    private localesDeSalidaGQL: LocalesDeSalidaGQL,
    private matDialog: MatDialog,
    private dialogRef: MatDialogRef<AddNotaRemisionDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: AddNotaRemisionDialogData
  ) {}

  /**
   * Busca el chofer entre los funcionarios y completa nombre, documento y dirección de una.
   *
   * Usa el buscador genérico del repo con las mismas columnas que `app-select-funcionario`: los
   * homónimos son comunes, y con el nombre solo no alcanza para elegir.
   */
  buscarChofer(): void {
    const data: SearchListtDialogData = {
      titulo: 'Buscar Chofer',
      tableData: [
        { id: 'id', nombre: 'Id', width: '10%' },
        { id: 'nombre', nombre: 'Nombre', nested: true, nestedId: 'persona', nestedColumnId: 'personaNombre', width: '45%' },
        { id: 'nombre', nombre: 'Cargo', nested: true, nestedId: 'cargo', nestedColumnId: 'cargoNombre', width: '25%' },
        { id: 'nickname', nombre: 'Usuario', width: '20%' }
      ],
      query: this.searchFuncionario,
      fallbackToLocal: true
    };
    this.matDialog.open(SearchListDialogComponent, {
      data,
      height: '80vh',
      width: '70vw',
      panelClass: 'search-dialog-dark'
    }).afterClosed().pipe(untilDestroyed(this)).subscribe((funcionario: any) => {
      if (funcionario == null) return;
      this.aplicarChofer(funcionario);
    });
  }

  /**
   * Se vuelve a pedir el funcionario por id porque `funcionariosSearch` —la query del buscador—
   * trae de la persona solo id, nombre y teléfono: el documento y la dirección, que es lo que
   * SIFEN exige, llegan recién con `funcionario(id)`.
   */
  private aplicarChofer(funcionario: any): void {
    this.funcionarioService.onGetFuncionarioById(funcionario.id)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: completo => {
          const persona = completo?.persona ?? funcionario.persona;
          if (persona == null) return;
          this.nota.choferPersonaId = persona.id;
          this.nota.choferNombre = persona.nombre;
          this.nota.choferDocumento = persona.documento;
          this.nota.choferDireccion = persona.direccion;
        },
        // Quedaba el chofer elegido antes, completo: la nota podía emitirse con el chofer viejo creyendo
        // que se había cambiado. Se limpia; el aviso del error lo da el genérico (#390).
        error: () => {
          this.nota.choferPersonaId = null;
          this.nota.choferNombre = null;
          this.nota.choferDocumento = null;
          this.nota.choferDireccion = null;
        },
      });
  }

  /**
   * Busca el vehículo por matrícula y completa marca y matrícula.
   *
   * La lupa va en Matrícula y no en Marca porque la matrícula identifica al vehículo sin
   * ambigüedad; de una marca hay decenas. La marca está anidada dos niveles en el modelo
   * (`modelo.marca.descripcion`), que el buscador resuelve con notación de puntos.
   */
  buscarVehiculo(): void {
    const data: SearchListtDialogData = {
      titulo: 'Buscar Vehículo',
      tableData: [
        { id: 'chapa', nombre: 'Matrícula', width: '25%' },
        { id: 'modelo.marca.descripcion', nombre: 'Marca', width: '25%' },
        { id: 'modelo.descripcion', nombre: 'Modelo', width: '25%' },
        { id: 'tipoVehiculo.descripcion', nombre: 'Tipo', width: '25%' }
      ],
      query: this.searchVehiculo,
      fallbackToLocal: true
    };
    this.matDialog.open(SearchListDialogComponent, {
      data,
      height: '80vh',
      width: '70vw',
      panelClass: 'search-dialog-dark'
    }).afterClosed().pipe(untilDestroyed(this)).subscribe((vehiculo: any) => {
      if (vehiculo == null) return;
      this.nota.vehiculoId = vehiculo.id;
      this.nota.vehiculoMatricula = vehiculo.chapa;
      // SIFEN corta la marca en 10 caracteres: se recorta acá para que se vea lo que se va a enviar.
      const marca = vehiculo.modelo?.marca?.descripcion;
      this.nota.vehiculoMarca = marca != null ? marca.substring(0, 10) : this.nota.vehiculoMarca;
    });
  }

  /**
   * Elegir la sucursal de salida o de entrega completa dirección, ciudad, código de ciudad y
   * departamento. El nombre de la sucursal solo sirve para elegirla: lo que va al XML es la dirección.
   */
  buscarLocal(tramo: 'salida' | 'entrega'): void {
    const data: SearchListtDialogData = {
      titulo: tramo === 'salida' ? 'Buscar local de salida' : 'Buscar local de entrega',
      tableData: [
        { id: 'nombre', nombre: 'Sucursal', width: '40%' },
        { id: 'direccion', nombre: 'Dirección', width: '40%' },
        { id: 'ciudad', nombre: 'Ciudad', width: '20%' }
      ],
      query: this.localesDeSalidaGQL,
      // Solo existe en el central: reintentar contra el filial no aporta nada.
      fallbackToLocal: false,
      // Son pocas sucursales: se muestran todas al abrir, sin tener que buscar.
      inicialSearch: true
    };
    this.matDialog.open(SearchListDialogComponent, {
      data,
      height: '80vh',
      width: '70vw',
      panelClass: 'search-dialog-dark'
    }).afterClosed().pipe(untilDestroyed(this)).subscribe((local: any) => {
      if (local == null) return;
      if (tramo === 'salida') {
        this.nota.salidaDireccion = local.direccion;
        this.nota.salidaCiudad = local.ciudad;
        this.nota.salidaCodigoCiudad = local.codigoCiudad;
        if (local.departamento) this.nota.salidaDepartamento = local.departamento;
      } else {
        this.nota.entregaDireccion = local.direccion;
        this.nota.entregaCiudad = local.ciudad;
        this.nota.entregaCodigoCiudad = local.codigoCiudad;
        if (local.departamento) this.nota.entregaDepartamento = local.departamento;
      }
    });
  }

  ngOnInit(): void {
    this.referenciaControl.setValue(this.data?.referenciaId ?? null);
    this.prellenar();
  }

  prellenar(): void {
    const sucursalId = this.data?.sucursalId ?? this.mainService.sucursalActual?.id;
    this.cargando = true;
    this.service.onPrellenar(this.data.origen, this.referenciaControl.value, sucursalId)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: res => {
          this.cargando = false;
          // Sin rama de error, un rechazo del central dejaba el diálogo vacío y mudo: fue lo que
          // pasó con la transferencia 51339, cuya sucursal no tenía timbrado electrónico.
          if (!res?.notaRemision) {
            this.notificacionService.openAlgoSalioMal('No se pudo preparar la nota de remisión');
            this.dialogRef.close(null);
            return;
          }
          this.nota = res.notaRemision;
          this.items = res.items ?? [];
          this.paginaItems = 0;
          this.actualizarPagina();
          if (!this.nota.salidaDepartamento) this.nota.salidaDepartamento = DEPARTAMENTO_POR_DEFECTO;
          if (!this.nota.entregaDepartamento) this.nota.entregaDepartamento = DEPARTAMENTO_POR_DEFECTO;
        },
        error: (e: any) => {
          this.cargando = false;
          this.notificacionService.openAlgoSalioMal(
            e?.message ?? 'No se pudo preparar la nota de remisión');
          this.dialogRef.close(null);
        }
      });
  }

  agregarItem(): void {
    this.items = [...this.items, { descripcion: '', cantidad: 1, unidadMedida: 'UNI' }];
    // El ítem nuevo va al final: saltar a la última página para que se vea.
    this.paginaItems = Math.floor((this.items.length - 1) / this.tamanoPaginaItems);
    this.actualizarPagina();
  }

  /**
   * Por referencia, no por índice: con paginado el índice de la fila es relativo a la página, y
   * borrar por él quitaba un ítem de la primera página estando en otra.
   */
  quitarItem(item: NotaRemisionItem): void {
    this.items = this.items.filter(i => i !== item);
    this.actualizarPagina();
  }

  cambiarPagina(evento: PageEvent): void {
    this.paginaItems = evento.pageIndex;
    this.tamanoPaginaItems = evento.pageSize;
    this.actualizarPagina();
  }

  private actualizarPagina(): void {
    const ultima = Math.max(0, Math.ceil(this.items.length / this.tamanoPaginaItems) - 1);
    if (this.paginaItems > ultima) this.paginaItems = ultima;   // al borrar el último de una página
    const desde = this.paginaItems * this.tamanoPaginaItems;
    this.itemsPagina = this.items.slice(desde, desde + this.tamanoPaginaItems);
  }

  /**
   * Guarda y, si el usuario quiere, envía a SIFEN. Son dos pasos separados a propósito: si el envío
   * falla, la nota ya existe con su número y se puede reintentar sin volver a cargarla.
   */
  guardar(): void {
    if (!this.validar()) return;

    this.guardando = true;
    // Campo por campo, sin spread: lo que vuelve de la query trae __typename de Apollo y el input
    // de GraphQL lo rechaza ("field name '__typename' that is not defined for input object type").
    const input: any = {
      sucursalId: this.nota.sucursalId,
      timbradoDetalleId: this.nota.timbradoDetalleId,
      fecha: this.nota.fecha ? dateToString(new Date(this.nota.fecha)) : null,
      origen: this.nota.origen,
      transferenciaId: this.nota.transferenciaId,
      facturaLegalId: this.nota.facturaLegalId,
      motivoEmision: this.nota.motivoEmision,
      responsableEmision: this.nota.responsableEmision,
      kmEstimado: this.nota.kmEstimado,
      fechaInicioTraslado: this.nota.fechaInicioTraslado
        ? dateToString(new Date(this.nota.fechaInicioTraslado)) : null,
      fechaFinTraslado: this.nota.fechaFinTraslado
        ? dateToString(new Date(this.nota.fechaFinTraslado)) : null,
      fechaEstimadaFactura: this.nota.fechaEstimadaFactura
        ? dateToString(new Date(this.nota.fechaEstimadaFactura)) : null,
      clienteId: this.nota.clienteId,
      receptorNombre: this.nota.receptorNombre,
      receptorRuc: this.nota.receptorRuc,
      receptorDireccion: this.nota.receptorDireccion,
      receptorDepartamento: this.nota.receptorDepartamento,
      receptorCodigoCiudad: this.nota.receptorCodigoCiudad,
      receptorCiudad: this.nota.receptorCiudad,
      salidaDireccion: this.nota.salidaDireccion,
      salidaDepartamento: this.nota.salidaDepartamento,
      salidaCodigoCiudad: this.nota.salidaCodigoCiudad,
      salidaCiudad: this.nota.salidaCiudad,
      entregaDireccion: this.nota.entregaDireccion,
      entregaDepartamento: this.nota.entregaDepartamento,
      entregaCodigoCiudad: this.nota.entregaCodigoCiudad,
      entregaCiudad: this.nota.entregaCiudad,
      tipoTransporte: this.nota.tipoTransporte,
      modalidadTransporte: this.nota.modalidadTransporte,
      transportistaNombre: this.nota.transportistaNombre,
      transportistaRuc: this.nota.transportistaRuc,
      transportistaDireccion: this.nota.transportistaDireccion,
      vehiculoId: this.nota.vehiculoId,
      vehiculoMarca: this.nota.vehiculoMarca,
      vehiculoMatricula: this.nota.vehiculoMatricula,
      choferPersonaId: this.nota.choferPersonaId,
      choferNombre: this.nota.choferNombre,
      choferDocumento: this.nota.choferDocumento,
      choferDireccion: this.nota.choferDireccion,
      usuarioId: this.mainService.usuarioActual?.id
    };

    const itemsInput: NotaRemisionItemInput[] = this.items.map(item => ({
      productoId: item.productoId,
      presentacionId: item.presentacionId,
      codigo: item.codigo,
      descripcion: item.descripcion,
      cantidad: item.cantidad,
      unidadMedida: item.unidadMedida
    }));

    // Guardar emite: ya no se pregunta «¿Enviarla ahora?». `guardando` NO se libera acá: cubre
    // todo el ciclo guardar + enviar, si no el botón se reactiva mientras SIFEN todavía responde
    // y un segundo click emite una nota más, con su número quemado.
    this.service.onSave(input, itemsInput).pipe(untilDestroyed(this)).subscribe({
      next: guardada => {
        if (!guardada) {
          this.guardando = false;
          return;
        }
        this.service.onGenerarYEnviar(guardada.id, guardada.sucursalId)
          .pipe(untilDestroyed(this))
          .subscribe({
            next: de => {
              this.guardando = false;
              if (de) {
                this.notificacionService.notification$.next(
                  avisoResultadoSifen(de, `Nota de remisión ${guardada.numeroNotaRemision}`));
              }
              this.dialogRef.close(guardada);
            },
            // La nota YA existe con su número: se cierra igual y se reintenta con «Reenviar»
            // desde la lista. Volver a guardar crearía una segunda nota. Quien emite solo con
            // NOTA REMISION EMITIR no tiene esa lista ni puede reenviar: lo hace facturación.
            error: () => {
              this.guardando = false;
              const puedeReenviar = this.mainService.tieneAlgunRol([ROLES.FACTURACION_EMITIR, ROLES.ADMIN]);
              this.notificacionService.openWarn(
                `La nota ${guardada.numeroNotaRemision} se guardó pero SIFEN no la aceptó. `
                + (puedeReenviar
                  ? 'Reintentá con «Reenviar» desde la lista de notas de remisión.'
                  : 'Avisá a facturación para que la reenvíe.'));
              this.dialogRef.close(guardada);
            }
          });
      },
      error: () => { this.guardando = false; }
    });
  }

  cancelar(): void {
    this.dialogRef.close(null);
  }

  /** Lo mínimo para no ir al backend con una nota que sabemos que va a rechazar. */
  private validar(): boolean {
    if (!this.items.length) {
      this.notificacionService.openWarn('La nota necesita al menos un ítem');
      return false;
    }
    const invalido = this.items.findIndex(i => !i.descripcion || !i.cantidad || i.cantidad <= 0);
    if (invalido >= 0) {
      // Llevar el paginador hasta el ítem: si no, el aviso señala algo que no está a la vista.
      this.paginaItems = Math.floor(invalido / this.tamanoPaginaItems);
      this.actualizarPagina();
      this.notificacionService.openWarn(
        `El ítem ${invalido + 1} necesita descripción y cantidad mayor a cero`);
      return false;
    }
    if (!this.nota.receptorNombre || !this.nota.receptorRuc) {
      this.notificacionService.openWarn('SIFEN no admite receptor sin nombre y documento en una nota de remisión');
      return false;
    }
    if (!this.nota.motivoEmision) {
      this.notificacionService.openWarn('Falta el motivo del traslado');
      return false;
    }
    if (!this.nota.salidaCodigoCiudad || !this.nota.entregaCodigoCiudad) {
      this.notificacionService.openWarn('Faltan los códigos de ciudad de salida y de entrega');
      return false;
    }
    // SIFEN rechaza el lote entero si el departamento no se corresponde con la ciudad (2203).
    if (!this.nota.salidaDepartamento || !this.nota.entregaDepartamento) {
      this.notificacionService.openWarn('Faltan los departamentos de salida y de entrega');
      return false;
    }
    // SIFEN de producción rechaza el lote entero sin los km: «Elemento esperado: dKmR».
    if (!this.nota.kmEstimado || this.nota.kmEstimado <= 0) {
      this.notificacionService.openWarn('Faltan los km estimados del traslado: SIFEN los exige');
      return false;
    }
    if (this.nota.vehiculoMarca && this.nota.vehiculoMarca.length > 10) {
      // El central la abrevia igual, pero conviene avisarlo antes de emitir.
      this.notificacionService.openWarn('SIFEN acepta hasta 10 caracteres en la marca: se va a abreviar');
    }
    return true;
  }
}
