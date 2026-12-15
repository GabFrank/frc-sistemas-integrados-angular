import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ContextoConsulta, GenericCrudService, QueryError } from '../../../generics/generic-crud.service';
import { Tab } from '../../../layouts/tab/tab.model';
import { TabService } from '../../../layouts/tab/tab.service';
import { CobroDetalleInput } from '../../operaciones/venta/cobro/cobro-detalle.model';
import { ListVentaComponent } from '../../operaciones/venta/list-venta/list-venta.component';
import { ReporteService } from '../../reportes/reporte.service';
import { ReportesComponent } from '../../reportes/reportes/reportes.component';
import { CancelarVentaCreditoGQL } from './graphql/cancelarVentaCredito';
import { CobrarVentaCreditoGQL } from './graphql/cobrarVentaCredito';
import { FinalizarVentaCreditoGQL } from './graphql/finalizarVentaCredito';
import { FinalizarVentaCreditosGQL } from './graphql/finalizarVentaCreditos';
import { ReporteCobroVentaCreditoGQL } from './graphql/imprimirReporteCobro';
import { ReporteCobroVentaCreditoMultiplesGQL } from './graphql/imprimirReporteCobroMultiples';
import { ImprimirVentaCreditoGQL } from './graphql/imprimirVentaCredito';
import { SaveVentaCreditoByIdGQL } from './graphql/saveVentaCredito';
import { VentaCreditoPorClienteGQL } from './graphql/ventaCreditoPorCliente';
import { VentaCreditoByIdGQL } from './graphql/ventaCreditoPorId';
import { CobrarConvenioPorGrupoGQL, CobroConvenioCliente, CobroConvenioPreviewGQL } from './graphql/cobroConvenioGrupo';
import { VentaCreditoQrSubAuthGQL } from './graphql/ventaCreditoQrSub';
import { EstadoVentaCredito, VentaCredito, VentaCreditoCuotaInput, VentaCreditoInput } from './venta-credito.model';
import { PageInfo } from '../../../app.component';
import { ConfiguracionService } from '../../../shared/services/configuracion.service';
import { ImpresionPosService } from '../../../shared/services/impresion-pos/impresion-pos.service';
@Injectable({
  providedIn: 'root'
})
export class VentaCreditoService {

  constructor(
    private genericService: GenericCrudService,
    private getVentaCredito: VentaCreditoByIdGQL,
    private saveVentaCredito: SaveVentaCreditoByIdGQL,
    private ventaCreditoQrAuthSub: VentaCreditoQrSubAuthGQL,
    private ventaCreditoPorCliente: VentaCreditoPorClienteGQL,
    private imprimirVentaCredito: ImprimirVentaCreditoGQL,
    private cobrarVentaCredito: CobrarVentaCreditoGQL,
    private finalizarVentaCredito: FinalizarVentaCreditoGQL,
    private finalizarVentaCreditos: FinalizarVentaCreditosGQL,
    private cancelarVentaCredito: CancelarVentaCreditoGQL,
    private imprimirReporteCobroVentaCredito: ReporteCobroVentaCreditoGQL,
    private imprimirReporteCobroVentaCreditoMultiples: ReporteCobroVentaCreditoMultiplesGQL,
    private cobroConvenioPreview: CobroConvenioPreviewGQL,
    private cobrarConvenioPorGrupo: CobrarConvenioPorGrupoGQL,
    private reporteService: ReporteService,
    private tabService: TabService,
    private configService: ConfiguracionService,
    private impresionPos: ImpresionPosService
  ) { }

  onGetPorCliente(id: number, fechaInicio: string, fechaFin: string, estado: EstadoVentaCredito, cobro: boolean,
                  errorConf?: QueryError, contexto?: ContextoConsulta): Observable<VentaCredito[]> {
    return this.genericService.onCustomQuery(this.ventaCreditoPorCliente, { id, fechaInicio, fechaFin, estado, cobro }, true,
      errorConf, undefined, contexto);
  }

  onSave(input: VentaCreditoInput, itens: VentaCreditoCuotaInput[]): Observable<any> {
    return this.genericService.onSaveConDetalle(this.saveVentaCredito, input, itens);
  }

  ventaCreditoQrSub() {
    return this.genericService.onCustomSub(this.ventaCreditoQrAuthSub, null, true, false);
  }

  onImprimirVentaCredito(id: number, sucId, errorConf?: QueryError, contexto?: ContextoConsulta): Observable<boolean> {
    // "Imprimir desde esta PC": el central arma el pagaré y sale por la impresora de esta PC (no busca la suya).
    if (this.impresionPos.imprimeEstaPc()) {
      return this.impresionPos.imprimirTicketCentral("VENTA_CREDITO", id, sucId, "La venta a crédito");
    }
    return this.genericService.onCustomQuery(this.imprimirVentaCredito,
      { id, sucId, printerName: this.configService?.getConfig()?.printers?.ticket }, true, errorConf, undefined, contexto)
  }

  onCobrarVentaCredito(ventaCreditoInputList: VentaCreditoInput[], cobroDetalleInputList: CobroDetalleInput[]) {
    return this.genericService.onSaveCustom(this.cobrarVentaCredito, { ventaCreditoInputList, cobroList: cobroDetalleInputList });
  }

  onFinalizarVentaCredito(id, sucId): Observable<boolean> {
    return this.genericService.onCustomMutation(this.finalizarVentaCredito, { id, sucId }, true);
  }

  /** Cobro por grupo de convenio (#735): clientes del grupo con ventas abiertas y su deuda. */
  onCobroConvenioPreview(grupoConvenioId: number, soloPrincipal: boolean): Observable<CobroConvenioCliente[]> {
    return this.genericService.onCustomQuery(this.cobroConvenioPreview, { grupoConvenioId, soloPrincipal }, true, null, true);
  }

  /** Finaliza en una transacción las ventas abiertas de esos clientes; devuelve lo cobrado, con las ventas. */
  onCobrarConvenioPorGrupo(grupoConvenioId: number, clienteIds: number[], soloPrincipal: boolean): Observable<CobroConvenioCliente[]> {
    return this.genericService.onCustomMutation(this.cobrarConvenioPorGrupo, { grupoConvenioId, clienteIds, soloPrincipal }, true);
  }

  onFinalizarVentaCreditos(ventaCreditoInputList: VentaCreditoInput[]): Observable<boolean> {
    return this.genericService.onCustomMutation(this.finalizarVentaCreditos, { ventaCreditoInputList }, true);
  }

  onCancelarVentaCredito(id, sucId): Observable<boolean> {
    return this.genericService.onCustomMutation(this.cancelarVentaCredito, { id, sucId }, true);
  }

  onImprimirReporteCobro(clienteId: number, ventaCreditoInputList: VentaCreditoInput[], usuarioId: number) {
    this.genericService.onCustomQuery(this.imprimirReporteCobroVentaCredito, {
      clienteId,
      ventaCreditoInputList,
      usuarioId
    }, true).subscribe(res => {
      if (res != null) {
        this.reporteService.onAdd('VC del cliente ' + clienteId, res)
        this.tabService.addTab(new Tab(ReportesComponent, 'Reportes', null, ListVentaComponent))
      }
    })
  }

  onImprimirReporteCobroMultiplesClientes(clienteVentaCreditoList: any[], usuarioId: number) {
    this.genericService.onCustomQuery(this.imprimirReporteCobroVentaCreditoMultiples, {
      clienteVentaCreditoList,
      usuarioId
    }, true).subscribe(res => {
      if (res != null) {
        this.reporteService.onAdd('VC Múltiples Clientes', res)
        this.tabService.addTab(new Tab(ReportesComponent, 'Reportes', null, ListVentaComponent))
      }
    })
  }
}
