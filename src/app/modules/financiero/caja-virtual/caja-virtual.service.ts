import { Injectable } from '@angular/core';
import { EMPTY, Observable, merge, of } from 'rxjs';
import { catchError, distinctUntilChanged, filter, map, pairwise } from 'rxjs/operators';
import { cloudConnectionStatusSub } from '../../../shared/services/graphql-connection.service';
import { TesoreriaCambio, TesoreriaCambioSubGQL } from './graphql/tesoreriaCambioSub';
import { ContextoConsulta, GenericCrudService, PROPAGAR_ERROR_DE_RED, QueryError } from '../../../generics/generic-crud.service';
import { TIMEOUT_POR_DEFECTO_MS } from '../../../shared/services/timeout-link';
import { PageInfo } from '../../../app.component';
import { CajaVirtual, CajaVirtualTipo, CajaVirtualTipoMovimiento, MovimientoCajaVirtual,
         CajaVirtualSaldoItem, CuentaBancariaResumen, CajaVirtualConfiguracion, CajaVirtualConfiguracionInput, CajaVirtualOrdenes, EgresoParaVuelto, ConteoCajaVirtual, PedidoDeConteo } from './caja-virtual.model';
import { CajaVirtualesGQL } from './graphql/cajaVirtuales';
import { CajaVirtualesFilterGQL } from './graphql/cajaVirtualesFilter';
import { CajaVirtualesPorTipoGQL } from './graphql/cajaVirtualesPorTipo';
import { CajaVirtualesActivasGQL } from './graphql/cajaVirtualesActivas';
import { SaveCajaVirtualGQL } from './graphql/saveCajaVirtual';
import { DeleteCajaVirtualGQL } from './graphql/deleteCajaVirtual';
import { CajaVirtualAccesosGQL } from './graphql/cajaVirtualAccesos';
import { OtorgarAccesoCajaGQL } from './graphql/otorgarAccesoCaja';
import { RevocarAccesoCajaGQL } from './graphql/revocarAccesoCaja';
import { TransferirPropiedadCajaGQL } from './graphql/transferirPropiedadCaja';
import { SaveMovimientoCajaVirtualGQL } from './graphql/saveMovimientoCajaVirtual';
import { ConteosCajaVirtualGQL } from './graphql/conteosCajaVirtual';
import { GuardarConteoCajaVirtualGQL } from './graphql/guardarConteoCajaVirtual';
import { MovimientosCajaVirtualGQL, MovimientosCajaVirtualPorFechaGQL } from './graphql/movimientosCajaVirtual';
import { RealizarTransferenciasCajaVirtualGQL, RegistrarMovimientosCajaVirtualGQL } from './graphql/movimientosEnLote';
import { PedidoDeMovimientos, PedidoDeTransferencias, PedidoDeVuelto } from './pedido-en-lote';
import { EgresosParaVueltoGQL, RegistrarVueltoEgresoGQL } from './graphql/vueltoEgreso';
import { AnularMovimientoCajaVirtualGQL } from './graphql/anularMovimientoCajaVirtual';
import { CajaVirtualSaldosGQL } from './graphql/cajaVirtualSaldos';
import { CajaVirtualResumenBancarioGQL } from './graphql/cajaVirtualResumenBancario';
import { CuentasBancariasParaDepositoGQL } from './graphql/cuentasBancariasParaDeposito';
import {
  CajaVirtualDestino, CajaVirtualRecibeEnviosGQL, CajasVirtualesReceptorasGQL, MarcarCajaRecibeEnviosGQL
} from './graphql/cajaRecibeEnvios';
import { CajaVirtualSucursales, CajaVirtualSucursalesGQL, GuardarSucursalesDeCajaGQL } from './graphql/cajaSucursales';
import { CuentaBancaria } from '../cuenta-bancaria/cuenta-bancaria.model';
import { MovimientosCajaVirtualFilterGQL } from './graphql/movimientosCajaVirtualFilter';
import { CajaVirtualConfiguracionGQL } from './graphql/cajaVirtualConfiguracion';
import { CajaVirtualConfiguracionOrdenesGQL } from './graphql/cajaVirtualConfiguracionOrdenes';
import { SaveCajaVirtualConfiguracionGQL } from './graphql/saveCajaVirtualConfiguracion';
import { ImprimirReporteMovimientosCajaVirtualGQL } from './graphql/imprimirReporteMovimientosCajaVirtual';
import { ImprimirReporteMovimientosBancariosGQL } from './graphql/imprimirReporteMovimientosBancarios';

/**
 * Consultas de la caja mayor: sin esto, con el central sin responder no emiten nada y la pantalla queda con
 * datos viejos (saldos contra los que se ajusta un conteo) o cargando para siempre (#390).
 */
const CONSULTA_CAJA_MAYOR: ContextoConsulta = { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true };

@Injectable({
  providedIn: 'root'
})
export class CajaVirtualService {

  constructor(
    private genericService: GenericCrudService,
    private egresosParaVueltoGQL: EgresosParaVueltoGQL,
    private registrarVueltoEgresoGQL: RegistrarVueltoEgresoGQL,
    private cajaVirtualesGQL: CajaVirtualesGQL,
    private cajaVirtualesFilterGQL: CajaVirtualesFilterGQL,
    private cajaVirtualesPorTipoGQL: CajaVirtualesPorTipoGQL,
    private cajaVirtualesActivasGQL: CajaVirtualesActivasGQL,
    private saveCajaVirtualGQL: SaveCajaVirtualGQL,
    private deleteCajaVirtualGQL: DeleteCajaVirtualGQL,
    private saveMovimientoGQL: SaveMovimientoCajaVirtualGQL,
    private guardarConteoGQL: GuardarConteoCajaVirtualGQL,
    private conteosGQL: ConteosCajaVirtualGQL,
    private movimientosGQL: MovimientosCajaVirtualGQL,
    private movimientosPorFechaGQL: MovimientosCajaVirtualPorFechaGQL,
    private registrarMovimientosGQL: RegistrarMovimientosCajaVirtualGQL,
    private realizarTransferenciasGQL: RealizarTransferenciasCajaVirtualGQL,
    private anularMovimientoGQL: AnularMovimientoCajaVirtualGQL,
    private saldosGQL: CajaVirtualSaldosGQL,
    private resumenBancarioGQL: CajaVirtualResumenBancarioGQL,
    private cuentasParaDepositoGQL: CuentasBancariasParaDepositoGQL,
    private receptorasGQL: CajasVirtualesReceptorasGQL,
    private recibeEnviosGQL: CajaVirtualRecibeEnviosGQL,
    private marcarRecibeEnviosGQL: MarcarCajaRecibeEnviosGQL,
    private sucursalesDeCajaGQL: CajaVirtualSucursalesGQL,
    private guardarSucursalesDeCajaGQL: GuardarSucursalesDeCajaGQL,
    private movimientosFilterGQL: MovimientosCajaVirtualFilterGQL,
    private configuracionGQL: CajaVirtualConfiguracionGQL,
    private configuracionOrdenesGQL: CajaVirtualConfiguracionOrdenesGQL,
    private saveConfiguracionGQL: SaveCajaVirtualConfiguracionGQL,
    private accesosGQL: CajaVirtualAccesosGQL,
    private otorgarAccesoGQL: OtorgarAccesoCajaGQL,
    private revocarAccesoGQL: RevocarAccesoCajaGQL,
    private transferirPropiedadGQL: TransferirPropiedadCajaGQL,
    private imprimirReporteMovimientosGQL: ImprimirReporteMovimientosCajaVirtualGQL,
    private imprimirReporteMovimientosBancariosGQL: ImprimirReporteMovimientosBancariosGQL,
    private tesoreriaCambioSubGQL: TesoreriaCambioSubGQL,
  ) { }

  /**
   * Cambios de saldo de cajas y cuentas (otro usuario, otra pantalla), para releer la caja abierta. Emite además
   * un cambio sin ids cuando el websocket del central vuelve después de un corte: lo de ese rato no llegó.
   *
   * Una sola suscripción, sin reabrirla: al reconectar, el cliente del websocket la reenvía solo. Un error del
   * servidor (un central que todavía no la tiene) se descarta sin avisar ni reintentar: es una comodidad, la
   * pantalla queda como antes.
   */
  onCambiosTesoreria(): Observable<TesoreriaCambio> {
    const cambios = this.tesoreriaCambioSubGQL
      .subscribe(null, { fetchPolicy: 'no-cache', errorPolicy: 'all', context: { clientName: 'servidor' } })
      .pipe(
        map(res => res?.data?.data),
        filter(c => c != null),
        catchError(() => EMPTY),
      );
    const reconexiones = cloudConnectionStatusSub.pipe(
      filter(conectado => conectado != null),
      distinctUntilChanged(),
      pairwise(),
      filter(([antes, ahora]) => antes === false && ahora === true),
      map((): TesoreriaCambio => ({ cajaVirtualId: null, cuentaBancariaId: null })),
    );
    return merge(cambios, reconexiones);
  }

  // ── Acceso por caja (ACL) ──
  // Solo el responsable de la caja (o un ADMIN) puede consultar y modificar esta lista;
  // el backend lo verifica, el front solo esconde la opcion.

  onGetAccesos(cajaVirtualId: number): Observable<any> {
    return this.genericService.onCustomQuery(this.accesosGQL, { cajaVirtualId }, true, PROPAGAR_ERROR_DE_RED, undefined,
      CONSULTA_CAJA_MAYOR);
  }

  onOtorgarAcceso(cajaVirtualId: number, usuarioId: number, puedeLeer: boolean, puedeEscribir: boolean,
                  opciones?: { avisarExito?: boolean }): Observable<any> {
    return this.genericService.onSaveCustom(this.otorgarAccesoGQL, {
      cajaVirtualId, usuarioId, puedeLeer, puedeEscribir,
    }, true, opciones);
  }

  onRevocarAcceso(cajaVirtualId: number, usuarioId: number, opciones?: { avisarExito?: boolean }): Observable<any> {
    return this.genericService.onSaveCustom(this.revocarAccesoGQL, { cajaVirtualId, usuarioId }, true, opciones);
  }

  onTransferirPropiedad(cajaVirtualId: number, nuevoPropietarioId: number, opciones?: { avisarExito?: boolean }): Observable<any> {
    return this.genericService.onSaveCustom(this.transferirPropiedadGQL, { cajaVirtualId, nuevoPropietarioId }, true, opciones);
  }

  onGetAll(page = 0, size = 10): Observable<PageInfo<CajaVirtual>> {
    return this.genericService.onCustomQuery(this.cajaVirtualesGQL, { page, size });
  }

  onGetFilter(filtros: { nombre?: string; tipo?: CajaVirtualTipo; sucursalId?: number; activo?: boolean },
              page = 0, size = 10): Observable<PageInfo<CajaVirtual>> {
    return this.genericService.onCustomQuery(this.cajaVirtualesFilterGQL, {
      nombre: filtros.nombre ?? null,
      tipo: filtros.tipo ?? null,
      sucursalId: filtros.sucursalId ?? null,
      activo: filtros.activo ?? null,
      page, size
    }, true, PROPAGAR_ERROR_DE_RED, undefined, CONSULTA_CAJA_MAYOR);
  }

  onGetPorTipo(tipo: CajaVirtualTipo): Observable<CajaVirtual[]> {
    return this.genericService.onCustomQuery(this.cajaVirtualesPorTipoGQL, { tipo });
  }

  onGetActivas(errorConf?: QueryError, contexto?: ContextoConsulta): Observable<CajaVirtual[]> {
    return this.genericService.onCustomQuery(this.cajaVirtualesActivasGQL, {}, true, errorConf, undefined, contexto);
  }

  onSave(cajaVirtual: CajaVirtual, opciones?: { avisarExito?: boolean }): Observable<CajaVirtual> {
    let aux = cajaVirtual;
    if (!(cajaVirtual instanceof CajaVirtual)) {
      aux = new CajaVirtual();
      Object.assign(aux, cajaVirtual);
    }
    return this.genericService.onSaveCustom(this.saveCajaVirtualGQL, { input: aux.toInput() }, true, opciones);
  }

  onDelete(id: number, opciones?: { avisarExito?: boolean }): Observable<boolean> {
    return this.genericService.onSaveCustom(this.deleteCajaVirtualGQL, { id }, true, opciones);
  }

  onGetMovimientos(cajaVirtualId: number, page = 0, size = 20): Observable<PageInfo<MovimientoCajaVirtual>> {
    return this.genericService.onCustomQuery(this.movimientosGQL, { cajaVirtualId, page, size }, true,
      PROPAGAR_ERROR_DE_RED, undefined, CONSULTA_CAJA_MAYOR);
  }

  onGetMovimientosPorFecha(cajaVirtualId: number, inicio: string, fin: string, page = 0, size = 20): Observable<PageInfo<MovimientoCajaVirtual>> {
    return this.genericService.onCustomQuery(this.movimientosPorFechaGQL, { cajaVirtualId, inicio, fin, page, size }, true,
      PROPAGAR_ERROR_DE_RED, undefined, CONSULTA_CAJA_MAYOR);
  }

  onSaveMovimiento(movimiento: MovimientoCajaVirtual, opciones?: { avisarExito?: boolean }): Observable<MovimientoCajaVirtual> {
    let aux = movimiento;
    if (!(movimiento instanceof MovimientoCajaVirtual)) {
      aux = new MovimientoCajaVirtual();
      Object.assign(aux, movimiento);
    }
    return this.genericService.onSaveCustom(this.saveMovimientoGQL, { input: aux.toInput() }, true, opciones);
  }

  /**
   * Guarda un conteo de efectivo y, con `ajustar`, deja además el saldo en lo contado. La diferencia la calcula el
   * central contra el saldo real (franco-system-backend-servidor#815).
   */
  onGuardarConteo(pedido: PedidoDeConteo, opciones?: { avisarExito?: boolean }): Observable<ConteoCajaVirtual> {
    return this.genericService.onSaveCustom(this.guardarConteoGQL, { ...pedido }, true, opciones);
  }

  /** Conteos guardados de una moneda de la caja, del más nuevo al más viejo. */
  onGetConteos(cajaVirtualId: number, monedaId: number, page = 0, size = 10): Observable<PageInfo<ConteoCajaVirtual>> {
    return this.genericService.onCustomQuery(this.conteosGQL, { cajaVirtualId, monedaId, page, size }, true,
      PROPAGAR_ERROR_DE_RED, undefined, CONSULTA_CAJA_MAYOR);
  }

  onAnularMovimiento(id: number, motivo?: string, opciones?: { avisarExito?: boolean }): Observable<MovimientoCajaVirtual> {
    return this.genericService.onSaveCustom(this.anularMovimientoGQL, { id, motivo }, true, opciones);
  }

  onGetSaldos(cajaVirtualId: number, silentLoad?: boolean): Observable<CajaVirtualSaldoItem[]> {
    return this.genericService.onCustomQuery(this.saldosGQL, { cajaVirtualId }, true, PROPAGAR_ERROR_DE_RED, silentLoad,
      CONSULTA_CAJA_MAYOR);
  }

  /** Cajas que reciben envíos de otras cajas (solo nombre y sucursal). El error de red llega al llamador. */
  onGetReceptoras(): Observable<CajaVirtualDestino[]> {
    return this.genericService.onCustomQuery(this.receptorasGQL, {}, true, PROPAGAR_ERROR_DE_RED,
      undefined, CONSULTA_CAJA_MAYOR);
  }

  /** La marca «recibe envíos» de una caja. El error de red llega al llamador. */
  onGetRecibeEnvios(id: number): Observable<{ id: number; recibeEnvios: boolean }> {
    return this.genericService.onCustomQuery(this.recibeEnviosGQL, { id }, true, PROPAGAR_ERROR_DE_RED,
      undefined, CONSULTA_CAJA_MAYOR);
  }

  /** Marca o desmarca la caja como receptora de envíos. El rechazo del central lo avisa el genérico. */
  onMarcarRecibeEnvios(cajaVirtualId: number, recibe: boolean): Observable<{ id: number; recibeEnvios: boolean }> {
    return this.genericService.onSaveCustom(this.marcarRecibeEnviosGQL, { cajaVirtualId, recibe }, true,
      { avisarExito: false });
  }

  /** Las sucursales que cubre una caja (la propia y las adicionales). El error de red llega al llamador. */
  onGetSucursalesDeCaja(id: number): Observable<CajaVirtualSucursales> {
    return this.genericService.onCustomQuery(this.sucursalesDeCajaGQL, { id }, true, PROPAGAR_ERROR_DE_RED,
      undefined, CONSULTA_CAJA_MAYOR);
  }

  /** Reemplaza las sucursales adicionales de la caja. El rechazo del central lo avisa el genérico. */
  onGuardarSucursalesDeCaja(cajaVirtualId: number, sucursalIds: number[]): Observable<CajaVirtualSucursales> {
    return this.genericService.onSaveCustom(this.guardarSucursalesDeCajaGQL, { cajaVirtualId, sucursalIds }, true,
      { avisarExito: false });
  }

  /** Cuentas habilitadas como destino de un depósito desde la caja. El error de red llega al llamador. */
  onGetCuentasParaDeposito(cajaVirtualId: number): Observable<CuentaBancaria[]> {
    return this.genericService.onCustomQuery(this.cuentasParaDepositoGQL, { cajaVirtualId }, true, PROPAGAR_ERROR_DE_RED,
      undefined, CONSULTA_CAJA_MAYOR);
  }

  onGetResumenBancario(cajaVirtualId: number): Observable<CuentaBancariaResumen[]> {
    return this.genericService.onCustomQuery(this.resumenBancarioGQL, { cajaVirtualId }, true, PROPAGAR_ERROR_DE_RED,
      undefined, CONSULTA_CAJA_MAYOR);
  }

  onGetMovimientosFilter(cajaVirtualId: number,
                         filtros: { desde?: string; fin?: string; tipo?: CajaVirtualTipoMovimiento; monedaId?: number; soloActivos?: boolean },
                         page = 0, size = 15): Observable<PageInfo<MovimientoCajaVirtual>> {
    return this.genericService.onCustomQuery(this.movimientosFilterGQL, {
      cajaVirtualId,
      desde: filtros.desde ?? null,
      fin: filtros.fin ?? null,
      tipo: filtros.tipo ?? null,
      monedaId: filtros.monedaId ?? null,
      soloActivos: filtros.soloActivos ?? false,
      page, size
    }, true, PROPAGAR_ERROR_DE_RED, undefined, CONSULTA_CAJA_MAYOR);
  }

  /** PDF (base64) de los movimientos de caja mayor, con los mismos filtros que onGetMovimientosFilter. */
  onImprimirReporteMovimientos(cajaVirtualId: number,
                               filtros: { desde?: string; fin?: string; tipo?: CajaVirtualTipoMovimiento; monedaId?: number; soloActivos?: boolean }): Observable<string> {
    return this.genericService.onCustomQuery(this.imprimirReporteMovimientosGQL, {
      cajaVirtualId,
      desde: filtros.desde ?? null,
      fin: filtros.fin ?? null,
      tipo: filtros.tipo ?? null,
      monedaId: filtros.monedaId ?? null,
      soloActivos: filtros.soloActivos ?? false,
    });
  }

  /** PDF (base64) de los movimientos de una cuenta bancaria vista desde esta caja. */
  onImprimirReporteMovimientosBancarios(cajaVirtualId: number, cuentaBancariaId: number,
                                        filtros: { desde?: string; fin?: string; tipo?: string; soloActivos?: boolean }): Observable<string> {
    return this.genericService.onCustomQuery(this.imprimirReporteMovimientosBancariosGQL, {
      cajaVirtualId,
      cuentaBancariaId,
      desde: filtros.desde ?? null,
      fin: filtros.fin ?? null,
      tipo: filtros.tipo ?? null,
      soloActivos: filtros.soloActivos ?? false,
    });
  }

  onGetConfiguracion(cajaVirtualId: number): Observable<CajaVirtualConfiguracion> {
    // null = caja sin configuración (legítimo). El error de red se propaga: sus dos suscriptores lo manejan.
    return this.genericService.onCustomQuery(this.configuracionGQL, { cajaVirtualId }, true, PROPAGAR_ERROR_DE_RED,
      undefined, CONSULTA_CAJA_MAYOR);
  }

  /**
   * Órdenes configurables de la caja. Nunca falla ni avisa: sin configuración, con error o con un central que todavía
   * no conoce los campos, devuelve todo null y cada pantalla usa su orden por defecto.
   */
  onGetOrdenes(cajaVirtualId: number): Observable<CajaVirtualOrdenes> {
    const vacio: CajaVirtualOrdenes = {};
    if (cajaVirtualId == null) return of(vacio);
    return this.configuracionOrdenesGQL.fetch({ cajaVirtualId }, {
      fetchPolicy: 'no-cache', errorPolicy: 'all', context: { clientName: 'servidor' }
    }).pipe(
      map(res => res?.errors?.length ? { noDisponible: true } : (res?.data?.data || vacio)),
      catchError(() => of({ noDisponible: true }))
    );
  }

  onSaveConfiguracion(input: CajaVirtualConfiguracionInput, opciones?: { avisarExito?: boolean }): Observable<CajaVirtualConfiguracion> {
    return this.genericService.onSaveCustom(this.saveConfiguracionGQL, { input }, true, opciones);
  }

  /**
   * Ingreso, egreso o ajuste en una o más monedas, en un solo pedido: entra todo o no entra nada. El usuario
   * lo pone el central (el de la sesión).
   */
  onRegistrarMovimientos(pedido: PedidoDeMovimientos, opciones?: { avisarExito?: boolean }): Observable<boolean> {
    return this.genericService.onSaveCustom(this.registrarMovimientosGQL, pedido, true, opciones);
  }

  /** Transferencia entre dos cajas en una o más monedas, en un solo pedido: todo o nada. */
  onRealizarTransferencias(pedido: PedidoDeTransferencias, opciones?: { avisarExito?: boolean }): Observable<boolean> {
    return this.genericService.onSaveCustom(this.realizarTransferenciasGQL, pedido, true, opciones);
  }

  /** Egresos de la caja con algo pendiente de devolver (efectivo, vario, maletín y pago de gasto), paginados. */
  onGetEgresosParaVuelto(cajaVirtualId: number, texto: string | null, desde: string | null, fin: string | null,
    page = 0, size = 10): Observable<PageInfo<EgresoParaVuelto>> {
    return this.genericService.onCustomQuery(this.egresosParaVueltoGQL,
      { cajaVirtualId, texto: texto || null, desde: desde || null, fin: fin || null, page, size },
      true, PROPAGAR_ERROR_DE_RED, undefined, CONSULTA_CAJA_MAYOR);
  }

  /** Registra el vuelto de un egreso; con la misma clave el central no lo registra dos veces. */
  onRegistrarVuelto(pedido: PedidoDeVuelto, opciones?: { avisarExito?: boolean }): Observable<any> {
    return this.genericService.onSaveCustom(this.registrarVueltoEgresoGQL, pedido, true, opciones);
  }
}
