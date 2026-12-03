import { Injectable, Input } from "@angular/core";
import { Observable, pipe } from "rxjs";
import { map, tap } from "rxjs/operators";
import { MainService } from "../../../main.service";
import {
  NotificacionColor,
  NotificacionSnackbarService,
} from "../../../notificacion-snackbar.service";
import { SaveRetiroGQL } from "./graphql/saveRetiro";
import { CajaSinRetiro, Retiro, RetiroIngresado } from "./retiro.model";

import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { CargandoDialogService } from "../../../shared/components/cargando-dialog/cargando-dialog.service";
import { environment } from "../../../../environments/environment";
import { TIMEOUT_POR_DEFECTO_MS } from "../../../shared/services/timeout-link";
import { ContextoConsulta, GenericCrudService, LECTURA_ESTRICTA, PROPAGAR_ERROR_DE_RED, QueryError } from "../../../generics/generic-crud.service";
import { RetiroPorCajaSalidaIdGQL } from "./graphql/retiroPorCajaSalidaId";
import { ReimprimirRetiroGQL } from "./graphql/reimprimirRetiro";
import { FilterRetirosGQL } from "./graphql/filterRetiros";
import { RetirosFlotantesDeCajaGQL, RetirosFlotantesGQL, RetirosIngresadosDeCajaGQL } from "./graphql/retirosFlotantes";
import { IngresarRetiroACajaMayorGQL } from "./graphql/ingresarRetiroACajaMayor";
import { CancelarRetiroGQL } from "./graphql/cancelarRetiro";
import { CajasSinRetiroGQL, IngresarCajaSinRetiroGQL } from "./graphql/cajaSinRetiro";
import { Tab } from "../../../layouts/tab/tab.model";
import { PageInfo } from "../../../app.component";
import { ConfiguracionService } from "../../../shared/services/configuracion.service";
import { ImpresionPosService } from "../../../shared/services/impresion-pos/impresion-pos.service";
import { SaveRetiroClienteGQL } from "./graphql/saveRetiroCliente";
@UntilDestroy({ checkProperties: true })
@Injectable({
  providedIn: "root",
})
export class RetiroService {

  constructor(
    private saveRetiro: SaveRetiroGQL,
    private notificacionBar: NotificacionSnackbarService,
    private mainService: MainService,
    private cargandoDialog: CargandoDialogService,
    private crudService: GenericCrudService,
    private retiroPorCajaId: RetiroPorCajaSalidaIdGQL,
    private reimprimirRetiro: ReimprimirRetiroGQL,
    private filterRetiro: FilterRetirosGQL,
    private retirosFlotantesGQL: RetirosFlotantesGQL,
    private retirosFlotantesDeCajaGQL: RetirosFlotantesDeCajaGQL,
    private retirosIngresadosDeCajaGQL: RetirosIngresadosDeCajaGQL,
    private ingresarRetiroACajaMayorGQL: IngresarRetiroACajaMayorGQL,
    private cancelarRetiro: CancelarRetiroGQL,
    private configService: ConfiguracionService,
    private saveRetiroCliente: SaveRetiroClienteGQL,
    private impresionPos: ImpresionPosService,
    private cajasSinRetiroGQL: CajasSinRetiroGQL,
    private ingresarCajaSinRetiroGQL: IngresarCajaSinRetiroGQL
  ) { }

  /**
   * @param cajaVirtualDestinoId la caja mayor donde se van a ingresar: el central deja solo los retiros que
   *        esa caja puede recibir. Lo manda el rol acotado; sin él la consulta es la de siempre.
   */
  onGetFlotantes(sucId?: number, cajaId?: number, desde?: string, hasta?: string,
                 page = 0, size = 10, servidor = true, cajaVirtualDestinoId?: number): Observable<PageInfo<Retiro>> {
    const variables: any = {
      sucId: sucId ?? null,
      cajaId: cajaId ?? null,
      desde: desde ?? null,
      hasta: hasta ?? null,
      page, size
    };
    if (cajaVirtualDestinoId != null) variables.cajaVirtualDestinoId = cajaVirtualDestinoId;
    return this.crudService.onCustomQuery(
      cajaVirtualDestinoId != null ? this.retirosFlotantesDeCajaGQL : this.retirosFlotantesGQL, variables, servidor, PROPAGAR_ERROR_DE_RED, undefined, { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true });
  }

  /**
   * Retiros pendientes de ingresar de una caja del PDV, con su detalle por moneda. Caja y sucursal juntas:
   * los ids de caja se repiten entre sucursales. Error si la consulta falla: «no hay» no es «no se pudo saber».
   */
  onGetPendientesDeCaja(sucId: number, cajaId: number, cajaVirtualDestinoId?: number): Observable<Retiro[]> {
    // shortcut: una página de 100; una caja de PDV no junta tantos retiros sin ingresar.
    return this.onGetFlotantes(sucId, cajaId, null, null, 0, 100, true, cajaVirtualDestinoId).pipe(map(page => {
      if (page == null) throw new Error('No se pudieron consultar los retiros de la caja.');
      return page.getContent || [];
    }));
  }

  /**
   * Retiros de una caja del PDV que ya se procesaron: dónde entraron, quién y cuándo. Es una ayuda del
   * diálogo de ingreso, así que no avisa nada: error del servidor (un central sin la query), de red o
   * corte llegan al `error:` de quien llama, y quien llama los trata como «sin aviso».
   */
  onGetIngresadosDeCaja(cajaId: number, sucId?: number, cajaVirtualDestinoId?: number): Observable<RetiroIngresado[]> {
    return this.crudService.onCustomQuery(this.retirosIngresadosDeCajaGQL,
      { cajaId, sucId: sucId ?? null, cajaVirtualDestinoId: cajaVirtualDestinoId ?? null }, true,
      LECTURA_ESTRICTA, true, { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true, sinAviso: true });
  }

  /** Mismo contexto que onGetIngresadosDeCaja: es una ayuda del diálogo y un error no avisa. */
  onGetCajasSinRetiro(cajaId: number, sucId?: number, cajaVirtualDestinoId?: number): Observable<CajaSinRetiro[]> {
    return this.crudService.onCustomQuery(this.cajasSinRetiroGQL,
      { cajaId, sucId: sucId ?? null, cajaVirtualDestinoId: cajaVirtualDestinoId ?? null }, true,
      LECTURA_ESTRICTA, true, { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true, sinAviso: true });
  }

  /** Ingresa a la caja mayor el efectivo de una caja cerrada sin retiros. El rechazo del central lo avisa onSaveCustom. */
  onIngresarCajaSinRetiro(cajaId: number, sucId: number, cajaVirtualId: number,
                          montos: { monedaId: number; monto: number }[], observacion: string | null): Observable<boolean> {
    return this.crudService.onSaveCustom(this.ingresarCajaSinRetiroGQL,
      { cajaId, sucId, cajaVirtualId, montos, observacion }, true, { avisarExito: false });
  }

  // servidor = true: la mutation vive en el central, igual que la lista que se
  // consume con onFilterRetiro. El estado baja a la filial por replicacion.
  //
  // cancelar dice cómo tiene que quedar (true = cancelado, false = habilitado): el central ya no
  // invierte el estado, así que repetir el pedido —doble clic, reintento— no lo deshace.
  onCancelarRetiro(id: number, sucId: number, cancelar: boolean, servidor = true): Observable<boolean> {
    return this.crudService.onCustomMutation(this.cancelarRetiro, { id, sucId, cancelar }, servidor);
  }

  onIngresarACajaMayor(retiroId: number, sucId: number, cajaVirtualId: number, servidor = true,
                       opciones?: { avisarExito?: boolean }): Observable<Retiro> {
    return this.crudService.onSaveCustom(this.ingresarRetiroACajaMayorGQL, { retiroId, sucId, cajaVirtualId }, servidor, opciones);
  }

  onGePorCajaSalidaId(id: number, servidor = true, silentLoad?: boolean, warningText?: string): Observable<Retiro[]> {
    return this.crudService.onGetById(this.retiroPorCajaId, id, null, null, servidor, null, null, null, silentLoad, null,
      warningText);
  }

  onReimprimirRetiro(id: number, sucId?: number, servidor = true): Observable<boolean> {
    if (sucId == null) {
      if (this.impresionPos.porCliente(servidor)) {
        return this.impresionPos
          .imprimirTicket("RETIRO", id, "La reimpresión del retiro", true)
          .pipe(map((ok) => (ok ? true : null)));
      }
      return this.crudService.onCustomQuery(this.reimprimirRetiro, {
        id, printerName: this.configService?.getConfig()?.printers?.ticket,
        local: this.configService?.getConfig()?.local
      }, servidor, PROPAGAR_ERROR_DE_RED, null, this.impresionPos.contextoImpresionServidor)
        .pipe(this.impresionPos.avisarSinRespuesta("la reimpresión del retiro"))
    }
  }

  onFilterRetiro(id?: number, cajaId?: number, sucId?: number, responsableId?: number, cajeroId?: number, page?: number, size?: number, servidor = true,
                 errorConf?: QueryError, contexto?: ContextoConsulta): Observable<PageInfo<Retiro>> {
    return this.crudService.onCustomQuery(
      this.filterRetiro, {
      id,
      cajaId,
      sucId,
      responsableId,
      cajeroId,
      page,
      size
    }, servidor, errorConf, undefined, contexto)
  }

  onSave(retiro: Retiro, servidor = true, silentLoad: boolean = false): Observable<any> {
    let retiroAux = retiro;
    if (!(retiro instanceof Retiro)) {
      retiroAux = new Retiro();
      Object.assign(retiroAux, retiro);
    }
    if (retiroAux.retiroDetalleList && retiroAux.retiroDetalleList.length > 0) {
      retiroAux.retiroGs = retiroAux.retiroDetalleList.find(r => r.moneda.denominacion == 'GUARANI')?.cantidad;
      retiroAux.retiroRs = retiroAux.retiroDetalleList.find(r => r.moneda.denominacion == 'REAL')?.cantidad;
      retiroAux.retiroDs = retiroAux.retiroDetalleList.find(r => r.moneda.denominacion == 'DOLAR')?.cantidad;
    }

    retiroAux.usuario = this.mainService.usuarioActual;

    if (this.impresionPos.porCliente(servidor)) {
      // "Imprimir desde esta PC": la filial guarda sin imprimir y el ticket se pide e imprime acá.
      return this.crudService.onCustomMutation(this.saveRetiroCliente, {
        entity: retiroAux.toInput(),
        retiroDetalleInputList: retiroAux.toDetalleInput(),
        local: this.configService?.getConfig()?.local
      }, servidor, silentLoad).pipe(
        tap((res) => {
          if (res?.id != null) {
            this.impresionPos.imprimirTicket("RETIRO", res.id, "El ticket del retiro", false).subscribe();
          }
        })
      );
    }

    return this.crudService.onCustomMutation(this.saveRetiro, {
      entity: retiroAux.toInput(),
      retiroDetalleInputList: retiroAux.toDetalleInput(),
      printerName: this.configService?.getConfig()?.printers?.ticket,
      local: this.configService?.getConfig()?.local
    }, servidor, silentLoad);
  }
}
