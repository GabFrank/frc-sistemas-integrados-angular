import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { GenericCrudService } from '../../../generics/generic-crud.service';
import { limpiarErroresGraphQL, limpiarMensajeGraphQL } from '../../../commons/core/utils/graphqlErrorUtils';
import { AnulacionChequeInput, Cheque, ChequeEdicion, EdicionChequeInput, ChequeInput, ChequeResumenDia, ChequeSaldoChequera, ChequeDashboardFiltro, PedidoEmisionCheques } from './cheque.model';
import { GetChequeGQL } from './graphql/getCheque';
import { GetChequesGQL } from './graphql/getCheques';
import { GetChequesSearchGQL } from './graphql/getChequesSearch';
import { GetChequesPorChequeraIdGQL } from './graphql/getChequesPorChequeraId';
import { GetChequePorPagoDetalleCuotaIdGQL } from './graphql/getChequePorPagoDetalleCuotaId';
import { GetCountChequeGQL } from './graphql/getCountCheque';
import { SaveChequeGQL } from './graphql/saveCheque';
import { DeleteChequeGQL } from './graphql/deleteCheque';
import { GetChequesDashboardGQL } from './graphql/getChequesDashboard';
import { GetChequesDashboardPageGQL } from './graphql/getChequesDashboardPage';
import { PageInfo } from '../../../app.component';
import { GetChequesResumenPorDiaGQL } from './graphql/getChequesResumenPorDia';
import { GetChequesSaldosPorChequeraGQL } from './graphql/getChequesSaldosPorChequera';
import { CobrarChequeGQL } from './graphql/cobrarCheque';
import { AnularChequeGQL } from './graphql/anularCheque';
import { EmitirChequeGQL } from './graphql/emitirCheque';
import { EmitirChequesGQL } from './graphql/emitirCheques';
import { EditarChequeGQL } from './graphql/editarCheque';
import { GetChequeEnNumeroGQL } from './graphql/getChequeEnNumero';
import { GetChequeEdicionesGQL } from './graphql/getChequeEdiciones';

/**
 * Los cheques son del central. Sin esto, con «Usar servidor local» tildado el dashboard y sus acciones iban al
 * filial, que no tiene el módulo (una operación sin `clientName` va al servidor local).
 */
const AL_CENTRAL = { clientName: 'servidor' };

@Injectable({
  providedIn: 'root'
})
export class ChequeService {

  constructor(
    private genericService: GenericCrudService,
    private getChequeGQL: GetChequeGQL,
    private getChequesGQL: GetChequesGQL,
    private getChequesSearchGQL: GetChequesSearchGQL,
    private getChequesPorChequeraIdGQL: GetChequesPorChequeraIdGQL,
    private getChequePorPagoDetalleCuotaIdGQL: GetChequePorPagoDetalleCuotaIdGQL,
    private getCountChequeGQL: GetCountChequeGQL,
    private saveChequeGQL: SaveChequeGQL,
    private deleteChequeGQL: DeleteChequeGQL,
    private getChequesDashboardGQL: GetChequesDashboardGQL,
    private getChequesDashboardPageGQL: GetChequesDashboardPageGQL,
    private getChequesResumenPorDiaGQL: GetChequesResumenPorDiaGQL,
    private getChequesSaldosPorChequeraGQL: GetChequesSaldosPorChequeraGQL,
    private cobrarChequeGQL: CobrarChequeGQL,
    private anularChequeGQL: AnularChequeGQL,
    private emitirChequeGQL: EmitirChequeGQL,
    private emitirChequesGQL: EmitirChequesGQL,
    private editarChequeGQL: EditarChequeGQL,
    private getChequeEnNumeroGQL: GetChequeEnNumeroGQL,
    private getChequeEdicionesGQL: GetChequeEdicionesGQL,
  ) { }

  /**
   * Obtiene un cheque por su ID
   * @param id ID del cheque
   * @returns Observable de Cheque
   */
  onGetCheque(id: number): Observable<Cheque> {
    return this.genericService.onGetById(this.getChequeGQL, id);
  }

  /**
   * Obtiene todos los cheques con paginación
   * @param page Número de página
   * @param size Tamaño de página
   * @returns Observable de lista de Cheques
   */
  onGetCheques(page: number = 0, size: number = 10): Observable<Cheque[]> {
    return this.genericService.onGetAll(this.getChequesGQL, page, size);
  }

  /**
   * Busca cheques por texto
   * @param texto Texto para búsqueda
   * @returns Observable de lista de Cheques
   */
  onSearchCheques(texto: string): Observable<Cheque[]> {
    return this.genericService.onCustomQuery(this.getChequesSearchGQL, { texto });
  }

  /**
   * Obtiene cheques por ID de chequera
   * @param chequeraId ID de la chequera
   * @returns Observable de lista de Cheques
   */
  onGetChequesPorChequeraId(chequeraId: number): Observable<Cheque[]> {
    return this.genericService.onCustomQuery(this.getChequesPorChequeraIdGQL, { chequeraId });
  }

  /**
   * Obtiene un cheque por ID de cuota de detalle de pago
   * @param pagoDetalleCuotaId ID de la cuota de detalle de pago
   * @returns Observable de Cheque
   */
  onGetChequePorPagoDetalleCuotaId(pagoDetalleCuotaId: number): Observable<Cheque> {
    return this.genericService.onGetById(this.getChequePorPagoDetalleCuotaIdGQL, pagoDetalleCuotaId);
  }

  /**
   * Obtiene el conteo total de cheques
   * @returns Observable con el número total de cheques
   */
  onCountCheques(): Observable<number> {
    return this.genericService.onCustomQuery(this.getCountChequeGQL, {});
  }

  /**
   * Guarda o actualiza un cheque
   * @param entity Datos del cheque a guardar
   * @returns Observable del Cheque guardado
   */
  onSaveCheque(entity: ChequeInput): Observable<Cheque> {
    return this.genericService.onSave(this.saveChequeGQL, { entity });
  }

  /**
   * Elimina un cheque por su ID
   * @param id ID del cheque a eliminar
   * @returns Observable booleano indicando si se eliminó correctamente
   */
  onDeleteCheque(id: number): Observable<boolean> {
    return this.genericService.onDelete(this.deleteChequeGQL, id, 'Cheque');
  }

  // ── Dashboard de cheques (todo por fecha de pago) ──

  /** Lista de cheques por fecha de pago en el rango, con filtros opcionales. */
  onGetChequesDashboard(f: ChequeDashboardFiltro): Observable<Cheque[]> {
    return this.getChequesDashboardGQL
      .fetch(this.filtroVars(f), { fetchPolicy: 'network-only', context: AL_CENTRAL })
      .pipe(map(res => res?.data?.data || []));
  }

  /** Una página del tablero, en el orden que pide la tabla (`orden`: columna; `direccion`: asc | desc). */
  onGetChequesDashboardPage(f: ChequeDashboardFiltro, page: number, size: number, orden?: string | null,
                            direccion?: string | null): Observable<PageInfo<Cheque>> {
    const { estado, ...vars } = this.filtroVars(f);
    return this.getChequesDashboardPageGQL
      .fetch({ ...vars, page, size, orden: orden || null, direccion: direccion || null },
        { fetchPolicy: 'network-only', context: AL_CENTRAL })
      .pipe(map(res => res?.data?.data));
  }

  /** Total y cantidad de cheques a pagar por día (gráfico + KPI por fecha). */
  onGetResumenPorDia(f: ChequeDashboardFiltro): Observable<ChequeResumenDia[]> {
    return this.getChequesResumenPorDiaGQL
      .fetch(this.filtroVars(f), { fetchPolicy: 'network-only', context: AL_CENTRAL })
      .pipe(map(res => res?.data?.data || []));
  }

  /** Saldos/compromiso por chequera activa hasta la fecha (cards del sidebar). */
  onGetSaldosPorChequera(hasta: string, estado?: string | null): Observable<ChequeSaldoChequera[]> {
    return this.getChequesSaldosPorChequeraGQL
      .fetch({ hasta, estado: estado || null }, { fetchPolicy: 'network-only', context: AL_CENTRAL })
      .pipe(map(res => res?.data?.data || []));
  }

  /** Cobra un cheque diferido (debita el banco y libera la reserva). */
  onCobrar(chequeId: number): Observable<Cheque> {
    return this.mutar(this.cobrarChequeGQL, { chequeId });
  }

  /** Anula un cheque (libera reserva o revierte el débito), con el motivo de la lista (#807). */
  onAnular(chequeId: number, motivo: string | null, anulacionCheque?: AnulacionChequeInput | null): Observable<Cheque> {
    return this.mutar(this.anularChequeGQL, { chequeId, motivo, anulacionCheque: anulacionCheque || null });
  }

  /** Corrige un cheque mal cargado (central #786). Mismo contrato de error que el resto: el rechazo lleva `graphQLErrors`. */
  onEditar(edicion: EdicionChequeInput): Observable<Cheque> {
    return this.mutar(this.editarChequeGQL, { edicion });
  }

  /** El cheque que ya tiene ese número en la chequera, o null si está libre. Rechaza el número fuera de rango o inutilizado. */
  onChequeEnNumero(chequeId: number, numero: number): Observable<Cheque | null> {
    return this.getChequeEnNumeroGQL
      .fetch({ chequeId, numero }, { fetchPolicy: 'no-cache', errorPolicy: 'all', context: AL_CENTRAL })
      .pipe(map((res: any) => {
        if (res?.errors?.length) throw new Error(limpiarMensajeGraphQL(res.errors[0].message) || 'No se pudo verificar el número');
        return res?.data?.data || null;
      }));
  }

  /** El historial de ediciones del cheque, lo más nuevo primero. */
  onGetEdiciones(chequeId: number): Observable<ChequeEdicion[]> {
    return this.getChequeEdicionesGQL
      .fetch({ chequeId }, { fetchPolicy: 'no-cache', context: AL_CENTRAL })
      .pipe(map((res: any) => res?.data?.data || []));
  }

  /**
   * Emite un cheque suelto (no ligado a un pago CPP). Reenviar las mismas variables con la misma
   * `claveIdempotencia` devuelve el cheque ya emitido en vez de emitir otro (franco-system-backend-servidor#376).
   */
  /**
   * Emite 1 o N cheques (cuotas) en una sola operación, con una sola clave (central #601). Mismo contrato de error que
   * onEmitirManual: el rechazo lleva `graphQLErrors`, un «sin respuesta» no.
   */
  onEmitirCheques(pedido: PedidoEmisionCheques): Observable<Cheque[]> {
    return this.mutar(this.emitirChequesGQL, pedido);
  }

  onEmitirManual(vars: {
    chequeraId: number; total: number; diferido: boolean;
    monedaId?: number; cuentaBancariaId?: number; fechaPago?: string; concepto?: string;
    claveIdempotencia?: string;
  }): Observable<Cheque> {
    return this.mutar(this.emitirChequeGQL, vars);
  }

  /**
   * Ejecuta una mutation contra el central y emite `next` con el dato o `error`. El error de un rechazo lleva el
   * mensaje limpio y `graphQLErrors`, para distinguirlo de un «sin respuesta» con `erroresDeRechazo` (#390): tras
   * un error de red, un corte o una respuesta vacía la operación pudo haberse aplicado.
   */
  private mutar(gql: any, variables: any): Observable<any> {
    return gql.mutate(variables, { fetchPolicy: 'no-cache', errorPolicy: 'all', context: AL_CENTRAL }).pipe(map((res: any) => {
      if (res?.errors?.length) {
        throw Object.assign(new Error(limpiarMensajeGraphQL(res.errors[0].message) || 'No se pudo completar la operación'),
          { graphQLErrors: limpiarErroresGraphQL(res.errors) });
      }
      return res?.data?.data;
    }));
  }

  private filtroVars(f: ChequeDashboardFiltro) {
    return {
      desde: f.desde || null,
      hasta: f.hasta || null,
      cuentaBancariaId: f.cuentaBancariaId || null,
      chequeraId: f.chequeraId || null,
      estado: f.estado || null,
      tipoFecha: f.tipoFecha || null,
      estados: f.estados?.length ? f.estados : null,
      texto: f.texto?.trim() ? f.texto.trim() : null,
      proveedorId: f.proveedorId || null,
    };
  }
} 