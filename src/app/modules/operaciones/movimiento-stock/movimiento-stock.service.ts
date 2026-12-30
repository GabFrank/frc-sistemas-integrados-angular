import { Component, ComponentRef, Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import {
  NotificacionColor,
  NotificacionSnackbarService,
} from "../../../notificacion-snackbar.service";
import { GetMovimientosPorFechaGQL } from "./graphql/getMovimientosPorFecha";
import { GetStockPorProductoGQL } from "./graphql/getStockPorProducto";
import { TipoMovimiento } from "./movimiento-stock.enums";
import { MovimientoStock } from "./movimiento-stock.model";

import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { GetMovimientoStockPorFiltrosGQL } from "./graphql/getMovimientoStockByFilters";
import { ContextoConsulta, GenericCrudService, PROPAGAR_ERROR_DE_RED, QueryError, TIMEOUT_CONSULTA_DE_FONDO_MS } from "../../../generics/generic-crud.service";
import { TIMEOUT_POR_DEFECTO_MS } from "../../../shared/services/timeout-link";

/**
 * Lecturas de stock de la lista de movimientos: el error de red y el del servidor llegan al llamador, sin aviso
 * del servicio (avisa la pantalla, una vez). El central nunca devuelve `null` como stock: un `null` es un fallo (#390).
 */
const LECTURA_STOCK: QueryError = {
  networkError: { propagate: true, show: false },
  graphError: { propagate: true, show: false },
};
const CONSULTA_LISTA: ContextoConsulta = { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true };
import { PageInfo } from "../../../app.component";
import { ReporteMovimientosProductoGQL } from "./graphql/reporteMovimientosProducto";
import { GetStockPorFiltrosGQL } from "./graphql/getStockByFilters";
import { GetStockPorTipoMovimientoByFiltersGQL, StockPorTipoMovimientoDto } from "./graphql/getStockPorTipoMovimientoByFilters";
import { SaveMovimientoStockGQL } from "./graphql/saveMovimientoStock";
import { GetStockPrevioAjusteGQL } from "./graphql/getStockPrevioAjuste";
import { GetStockAntesDeFechaGQL } from "./graphql/getStockAntesDeFecha";
import { PorSucursal } from "../../../commons/core/utils/por-sucursal";
import {
  CantidadSugeridaPorSucursalRaw,
  GetCantidadSugeridaPorSucursalesGQL,
} from "./graphql/getCantidadSugeridaPorSucursales";

/**
 * Lo que el diálogo de ítem de compra necesita saber de una sucursal para sugerir una cantidad.
 * Ya normalizado: `sucursalId` afuera como clave de `PorSucursal`, y las fechas como `Date` o null.
 */
export interface CantidadSugeridaPorSucursal {
  totalVentas: number;
  cantidadCompras: number;
  primeraCompra: Date | null;
  ultimaCompra: Date | null;
}

/** Una fecha del central, o null si no vino o no es parseable. */
function aFecha(valor: string): Date | null {
  if (valor == null) return null;
  const fecha = new Date(valor);
  return isNaN(fecha.getTime()) ? null : fecha;
}

@UntilDestroy({ checkProperties: true })
@Injectable({
  providedIn: "root",
})
export class MovimientoStockService {
  constructor(
    private getMovimientosPorFecha: GetMovimientosPorFechaGQL,
    private notificacionBar: NotificacionSnackbarService,
    private getStockPorProducto: GetStockPorProductoGQL,
    private getMovimientoStockPorFilters: GetMovimientoStockPorFiltrosGQL,
    private genericService: GenericCrudService,
    private getStockWithFilters: GetStockPorFiltrosGQL,
    private getStockPorTipoMovimiento: GetStockPorTipoMovimientoByFiltersGQL,
    private saveMovimientoStockGQL: SaveMovimientoStockGQL,
    private getStockPrevioAjusteGQL: GetStockPrevioAjusteGQL,
    private getStockAntesDeFechaGQL: GetStockAntesDeFechaGQL,
    private getCantidadSugeridaPorSucursalesGQL: GetCantidadSugeridaPorSucursalesGQL,
    private reporteMovimientosProductoGQL: ReporteMovimientosProductoGQL
  ) { }


  /** `errorConf` y `contexto` son para el POS; el resto de las pantallas no los pasa y queda como antes. */
  onGetStockPorProducto(id, sucursalId?: number, servidor = true,
                        errorConf?: QueryError, contexto?: ContextoConsulta, silentLoad?: boolean): Observable<number> {
    return this.genericService.onCustomQuery(this.getStockPorProducto, {
      id,
      sucId: sucursalId
    }, servidor, errorConf, silentLoad, contexto);
  }

  onGetMovimientoStockPorFiltros(
    inicio: String,
    fin: String,
    sucursalList: number[],
    productoId: number,
    tipoMovimientoList: TipoMovimiento[],
    usuarioId: number,
    page: number,
    size: number,
    servidor = true,
    silentLoad = false
  ): Observable<PageInfo<MovimientoStock>> {
    // Propaga el error de red (60 s): el llamador vacía la grilla y avisa (#390)
    return this.genericService.onCustomQuery(this.getMovimientoStockPorFilters, {
      inicio,
      fin,
      sucursalList,
      productoId,
      tipoMovimientoList,
      usuarioId,
      page,
      size,
    }, servidor, PROPAGAR_ERROR_DE_RED, silentLoad, CONSULTA_LISTA);
  }

  /**
   * Insumos de la cantidad sugerida de un producto en varias sucursales, en UN request.
   *
   * Antes esto eran dos llamadas encadenadas a `onGetMovimientoStockPorFiltros` por cada sucursal
   * —la de ventas recién salía cuando volvía la de compras—, cada una con `size: 1000`. El central
   * ahora agrupa: vuelven cuatro números por sucursal en vez de hasta 1000 filas por sucursal y
   * por tipo, y de paso desaparece el truncamiento silencioso que tenía esa paginación.
   *
   * Devuelve un `PorSucursal` indexado por `sucursalId`, igual que `ProductoService.onGetStockPorSucursales`:
   * se busca con el `Sucursal.id` tal como vino de GraphQL, sea string o number.
   * Las sucursales sin movimientos en el rango no vienen en la respuesta: no hay filas que agrupar,
   * y el llamador las trata como cero.
   */
  onGetCantidadSugeridaPorSucursales(
    productoId: number,
    inicio: String,
    fin: String,
    sucursalList: number[],
    servidor = true,
    silentLoad = true,
    errorConf?: QueryError,
    contexto?: ContextoConsulta
  ): Observable<PorSucursal<CantidadSugeridaPorSucursal>> {
    return this.genericService
      .onCustomQuery(
        this.getCantidadSugeridaPorSucursalesGQL,
        { productoId, inicio, fin, sucursalList },
        servidor,
        errorConf,
        silentLoad,
        contexto
      )
      .pipe(
        map((filas: CantidadSugeridaPorSucursalRaw[]) => {
          const porSucursal = new PorSucursal<CantidadSugeridaPorSucursal>();
          (filas || []).forEach((fila) => {
            if (fila?.sucursalId == null) return;
            porSucursal.set(fila.sucursalId, {
              totalVentas: fila.totalVentas ?? 0,
              cantidadCompras: fila.cantidadCompras ?? 0,
              primeraCompra: aFecha(fila.primeraCompra),
              ultimaCompra: aFecha(fila.ultimaCompra),
            });
          });
          return porSucursal;
        })
      );
  }

  /** PDF (base64) con los filtros de la lista. El error llega al llamador, que avisa una sola vez con el motivo. */
  onImprimirReporte(
    inicio: string,
    fin: string,
    sucursalList: number[],
    productoId: number,
    tipoMovimientoList: TipoMovimiento[],
    usuarioId: number
  ): Observable<string> {
    return this.genericService.onCustomQuery(this.reporteMovimientosProductoGQL, {
      inicio,
      fin,
      sucursalList,
      productoId,
      tipoMovimientoList,
      usuarioId,
    }, true, LECTURA_STOCK, false, { silenciarAvisoTimeout: true });
  }

  onGetStockPorFiltros(
    inicio: String,
    fin: String,
    sucursalList: number[],
    productoId: number,
    tipoMovimientoList: TipoMovimiento[],
    usuarioId: number,
    servidor = true
  ): Observable<number> {
    return this.genericService.onCustomQuery(this.getStockWithFilters, {
      inicio,
      fin,
      sucursalList,
      productoId,
      tipoMovimientoList,
      usuarioId
    }, servidor);
  }

  onGetStockPorTipoMovimiento(
    inicio: String,
    fin: String,
    sucursalList: number[],
    productoId: number,
    tipoMovimientoList: TipoMovimiento[],
    usuarioId: number,
    servidor = true
  ): Observable<StockPorTipoMovimientoDto[]> {
    // Sin modal y con el error al llamador (60 s): son N consultas en paralelo, una por sucursal (#390)
    return this.genericService.onCustomQuery(this.getStockPorTipoMovimiento, {
      inicio,
      fin,
      sucursalList,
      productoId,
      tipoMovimientoList,
      usuarioId
    }, servidor, LECTURA_STOCK, true, CONSULTA_LISTA);
  }

  // getStockByProductoAndSucursal(productoId: number, sucursalId: number): Observable<number> {
  //   //refactorizar usando genericService
  //   return this.genericService.onCustomQuery(this.getStockByProductoAndSucursalGQL, {
  //     productoId,
  //     sucursalId
  //   });
  // }

  onSaveMovimientoStock(movimientoStock: any, servidor = true): Observable<MovimientoStock> {
    return this.genericService.onCustomMutation(this.saveMovimientoStockGQL, {
      movimientoStock: movimientoStock
    }, servidor);
  }

  onGetStockPrevioAjuste(productoId: number, movimientoId: number, sucursalId: number, servidor = true): Observable<number> {
    return this.genericService.onCustomQuery(this.getStockPrevioAjusteGQL, {
      productoId,
      movimientoId,
      sucursalId
    }, servidor);
  }

  /**
   * Stock de un producto antes de una fecha (detalle de un movimiento). Sin modal, 20 s, y con el error de red y
   * el del servidor al llamador: un stock anterior que no se pudo leer no es 0 (#390).
   */
  onGetStockAntesDeFecha(productoId: number, sucursalId: number, fecha: string, servidor = true): Observable<number> {
    return this.genericService.onCustomQuery(this.getStockAntesDeFechaGQL, {
      productoId,
      sucursalId,
      fecha
    }, servidor, LECTURA_STOCK, true, { timeoutMs: TIMEOUT_CONSULTA_DE_FONDO_MS, silenciarAvisoTimeout: true });
  }
}
