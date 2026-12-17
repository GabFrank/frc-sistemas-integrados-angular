import { Injectable } from '@angular/core';
import { AnulacionChequeInput } from '../../financiero/cheque/cheque.model';
import { Observable } from 'rxjs';
import { ContextoConsulta, GenericCrudService, PROPAGAR_ERROR_DE_RED } from '../../../generics/generic-crud.service';
import { TIMEOUT_POR_DEFECTO_MS } from '../../../shared/services/timeout-link';
import { CONTEXTO_SONDEO, SIN_AVISO_DEL_GENERICO } from '../../../generics/generic-crud.constantes';
import { LiquidacionByIdGQL } from './graphql/LiquidacionById';
import { LiquidacionesPorFuncionarioGQL } from './graphql/LiquidacionesPorFuncionario';
import { LiquidacionesPorPeriodoGQL } from './graphql/LiquidacionesPorPeriodo';
import { LiquidacionesPageGQL } from './graphql/LiquidacionesPage';
import { LiquidacionItemsGQL } from './graphql/LiquidacionItems';
import { LiquidacionAgrupacionCreditoGQL } from './graphql/LiquidacionAgrupacionCredito';
import { GenerarBorradorGQL } from './graphql/GenerarBorrador';
import { GenerarMesGQL } from './graphql/GenerarMes';
import { GenerarLoteGQL } from './graphql/GenerarLote';
import { ConceptosParaItemManualGQL } from './graphql/ConceptosParaItemManual';
import { AgregarItemGQL } from './graphql/AgregarItem';
import { ItemsProgramadosGQL } from './graphql/ItemsProgramados';
import { ProgramarItemGQL } from './graphql/ProgramarItem';
import { AnularItemProgramadoGQL } from './graphql/AnularItemProgramado';
import { EditarItemGQL } from './graphql/EditarItem';
import { EliminarItemGQL } from './graphql/EliminarItem';
import { AprobarLiquidacionGQL } from './graphql/AprobarLiquidacion';
import { DesmarcarRevisadaGQL, MarcarRevisadaGQL } from './graphql/MarcarRevisada';
import { VolverBorradorGQL } from './graphql/VolverBorrador';
import { PagarLiquidacionGQL } from './graphql/PagarLiquidacion';
import { AnularLiquidacionGQL } from './graphql/AnularLiquidacion';
import { ImprimirReciboLiquidacionGQL } from './graphql/ImprimirReciboLiquidacion';
import { ImprimirReciboItemLiquidacionGQL } from './graphql/ImprimirReciboItemLiquidacion';

/** Generar para todos los activos recorre la nómina entera en el central: puede pasar el minuto. */
const TIMEOUT_GENERACION_MASIVA_MS = 300000;

/**
 * Consultas del detalle de una liquidación: sin esto, con el central sin responder no emiten nada
 * y la pantalla queda como si no hubiera datos (#390). El que llama decide qué avisar.
 */
const CONSULTA_DETALLE: ContextoConsulta = { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true };

@Injectable({ providedIn: 'root' })
export class LiquidacionService {

  constructor(
    private genericService: GenericCrudService,
    private liquidacionByIdGQL: LiquidacionByIdGQL,
    private liquidacionesPorFuncionarioGQL: LiquidacionesPorFuncionarioGQL,
    private liquidacionesPorPeriodoGQL: LiquidacionesPorPeriodoGQL,
    private liquidacionesPageGQL: LiquidacionesPageGQL,
    private liquidacionItemsGQL: LiquidacionItemsGQL,
    private liquidacionAgrupacionCreditoGQL: LiquidacionAgrupacionCreditoGQL,
    private generarBorradorGQL: GenerarBorradorGQL,
    private generarMesGQL: GenerarMesGQL,
    private generarLoteGQL: GenerarLoteGQL,
    private agregarItemGQL: AgregarItemGQL,
    private itemsProgramadosGQL: ItemsProgramadosGQL,
    private programarItemGQL: ProgramarItemGQL,
    private anularItemProgramadoGQL: AnularItemProgramadoGQL,
    private conceptosParaItemManualGQL: ConceptosParaItemManualGQL,
    private editarItemGQL: EditarItemGQL,
    private eliminarItemGQL: EliminarItemGQL,
    private aprobarLiquidacionGQL: AprobarLiquidacionGQL,
    private volverBorradorGQL: VolverBorradorGQL,
    private marcarRevisadaGQL: MarcarRevisadaGQL,
    private desmarcarRevisadaGQL: DesmarcarRevisadaGQL,
    private pagarLiquidacionGQL: PagarLiquidacionGQL,
    private anularLiquidacionGQL: AnularLiquidacionGQL,
    private imprimirReciboGQL: ImprimirReciboLiquidacionGQL,
    private imprimirReciboItemGQL: ImprimirReciboItemLiquidacionGQL
  ) { }

  onGetById(id: number, servidor = true): Observable<any> {
    return this.genericService.onCustomQuery(this.liquidacionByIdGQL, { id }, servidor, PROPAGAR_ERROR_DE_RED, undefined,
      CONSULTA_DETALLE);
  }

  onGetPorFuncionario(funcionarioId: number, servidor = true): Observable<any> {
    return this.genericService.onCustomQuery(this.liquidacionesPorFuncionarioGQL, { funcionarioId }, servidor);
  }

  onGetPorPeriodo(periodo: string, servidor = true): Observable<any> {
    return this.genericService.onCustomQuery(this.liquidacionesPorPeriodoGQL, { periodo }, servidor);
  }

  onGetItems(liquidacionId: number, servidor = true): Observable<any> {
    return this.genericService.onCustomQuery(this.liquidacionItemsGQL, { liquidacionId }, servidor, PROPAGAR_ERROR_DE_RED,
      undefined, CONSULTA_DETALLE);
  }

  /**
   * Si las cuotas de compras a credito van en una fila y con que texto (#764). Lectura de fondo y sin
   * avisos: si falla (o el central todavia no tiene la query) emite null o nada, y la lista queda desglosada.
   */
  onGetAgrupacionCredito(servidor = true): Observable<{ consolidar: boolean; descripcion: string } | null> {
    return this.genericService.onCustomQuery(this.liquidacionAgrupacionCreditoGQL, {}, servidor,
      SIN_AVISO_DEL_GENERICO, true, CONTEXTO_SONDEO);
  }

  /** Padron del SaaS: lista paginada y filtrada en el backend. */
  onGetPage(page: number, size: number, funcionarioId?: number, funcionarioNombre?: string,
            periodo?: string, estado?: string, servidor = true): Observable<any> {
    return this.genericService.onCustomQuery(this.liquidacionesPageGQL,
      { page, size, funcionarioId, funcionarioNombre, periodo, estado }, servidor);
  }

  onGenerarBorrador(funcionarioId: number, periodo: string, monedaId: number, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.generarBorradorGQL, { funcionarioId, periodo, monedaId }, servidor);
  }

  onGenerarMes(periodo: string, monedaId: number, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.generarMesGQL, { periodo, monedaId }, servidor,
      { timeoutMs: TIMEOUT_GENERACION_MASIVA_MS });
  }

  /** Genera borradores para una lista de funcionarios (null = todos los activos). */
  onGenerarLote(funcionarioIds: number[], periodo: string, monedaId: number, servidor = true,
                opciones?: { avisarExito?: boolean }): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.generarLoteGQL, { funcionarioIds, periodo, monedaId }, servidor,
      { timeoutMs: TIMEOUT_GENERACION_MASIVA_MS, ...opciones });
  }

  onAgregarItem(liquidacionId: number, descripcion: string, monto: number, tipo: string,
                liquidacionConceptoId: number = null, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.agregarItemGQL,
      { liquidacionId, descripcion, monto, tipo, liquidacionConceptoId }, servidor);
  }

  /**
   * Catalogo de operaciones para el item manual.
   *
   * servidor=true es obligatorio: ese flag elige el cliente Apollo, y con false la query
   * sale por el cliente por defecto en vez del central. silentLoad evita el dialogo de
   * "Buscando..." — es una carga de fondo, no una accion del usuario.
   */
  onGetConceptosParaItemManual(servidor = true): Observable<any> {
    return this.genericService.onCustomQuery(this.conceptosParaItemManualGQL, {}, servidor, PROPAGAR_ERROR_DE_RED, true,
      CONSULTA_DETALLE);
  }

  /**
   * Programa un item para la liquidacion de un periodo posterior (hasta 12 meses).
   * `opciones.avisarExito = false`, para la pantalla que muestra su propio verde (#501).
   */
  onProgramarItem(liquidacionId: number, periodo: string, descripcion: string, monto: number, tipo: string,
                  liquidacionConceptoId: number = null, servidor = true,
                  opciones?: { avisarExito?: boolean }): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.programarItemGQL,
      { liquidacionId, periodo, descripcion, monto, tipo, liquidacionConceptoId }, servidor, opciones);
  }

  onGetItemsProgramados(funcionarioId: number, estado: string = null, servidor = true): Observable<any> {
    return this.genericService.onCustomQuery(this.itemsProgramadosGQL, { funcionarioId, estado }, servidor,
      PROPAGAR_ERROR_DE_RED, true, CONSULTA_DETALLE);
  }

  onAnularItemProgramado(id: number, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.anularItemProgramadoGQL, { id }, servidor);
  }

  onEditarItem(itemId: number, descripcion: string, monto: number, tipo: string, usuarioId: number, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.editarItemGQL, { itemId, descripcion, monto, tipo, usuarioId }, servidor);
  }

  onEliminarItem(itemId: number, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.eliminarItemGQL, { itemId }, servidor);
  }

  onAprobar(id: number, aprobadoPorId: number, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.aprobarLiquidacionGQL, { id, aprobadoPorId }, servidor);
  }

  onVolverBorrador(id: number, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.volverBorradorGQL, { id }, servidor);
  }

  onMarcarRevisada(id: number, revisada: boolean, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(revisada ? this.marcarRevisadaGQL : this.desmarcarRevisadaGQL, { id }, servidor);
  }

  onPagar(id: number, cajaVirtualId: number, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.pagarLiquidacionGQL, { id, cajaVirtualId }, servidor);
  }

  /** `anulacionCheque`: motivo de la lista para los cheques de su pago (#807). */
  onAnular(id: number, anulacionCheque?: AnulacionChequeInput | null, servidor = true): Observable<any> {
    return this.genericService.onSaveCustom<any>(this.anularLiquidacionGQL, { id, anulacionCheque: anulacionCheque || null }, servidor);
  }

  onImprimirRecibo(id: number, anchoMm: number | null = null, escpos = false, servidor = true): Observable<any> {
    return this.genericService.onCustomQuery(this.imprimirReciboGQL, { id, anchoMm, escpos }, servidor);
  }

  /** Recibo de un solo item (HABER: recibo; DESCUENTO: constancia). No en liquidacion ANULADA. */
  onImprimirReciboItem(itemId: number, anchoMm: number | null = null, escpos = false, servidor = true): Observable<any> {
    return this.genericService.onCustomQuery(this.imprimirReciboItemGQL, { itemId, anchoMm, escpos }, servidor);
  }
}
