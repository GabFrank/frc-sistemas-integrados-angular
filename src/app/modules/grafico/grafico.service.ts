import { inject, Injectable } from '@angular/core';
import { GenericCrudService } from '../../generics/generic-crud.service';
import { VentaPorPeriodoGQL } from './graphql/venta-por-periodo.gql';
import { ProductosMasVendidosGQL } from './graphql/productos-mas-vendidos.gql';
import { SucursalService } from '../empresarial/sucursal/sucursal.service';
import { FamiliaService } from '../productos/familia/familia.service';
import { Observable } from 'rxjs';
import { VentaPorPeriodo } from './venta-sucursal/venta-por-periodo.model';
import { Sucursal } from '../empresarial/sucursal/sucursal.model';
import { Familia } from '../productos/familia/familia.model';
import { VentasPorFuncionarioMultiGQL } from './graphql/ventas-por-funcionario-multi.gql';
import { FormaPagoEstadisticasMultiGQL } from './graphql/forma-pago-estadisticas-multi.gql';
import { GastosPorCategoriaMultiGQL } from './graphql/gastos-por-categoria-multi.gql';
import { ConvenioIntegridadPorSucursalGQL } from './graphql/convenio-integridad-por-sucursal.gql';
import { ConvenioSucursalIntegridad } from './convenio-sucursal/interfaces/convenio-sucursal-integridad.model';
import { VentasPorSucursalMultiGQL } from './graphql/ventas-por-sucursal-multi.gql';
import { DeliveryPorSucursalMultiGQL } from './graphql/delivery-por-sucursal-multi.gql';
import { VentasPorCiudadMultiGQL } from './graphql/ventas-por-ciudad-multi.gql';
import { ExportarGraficoExcelGQL } from './graphql/exportar-grafico-excel.gql';
import {
  GraficoExcelExportInput,
  GraficoExcelTipo,
} from './utils/grafico-excel-export.model';
import { ProductosMasVendidosMultiGQL } from './graphql/productos-mas-vendidos-multi.gql';
import { IngresosGastosPorMesMultiGQL } from './graphql/ingresos-gastos-por-mes-multi.gql';
import { VentasPorHoraMultiGQL } from './graphql/ventas-por-hora-multi.gql';
import { PeriodoGraficoInput } from './utils/grafico-periodo.model';
import { VentasProductoPorDiaGQL } from './graphql/ventas-producto-por-dia.gql';
import { VentasProductoPorMesGQL } from './graphql/ventas-producto-por-mes.gql';
import { ComprasProductoPorDiaGQL } from './graphql/compras-producto-por-dia.gql';
import { ComprasProductoPorMesGQL } from './graphql/compras-producto-por-mes.gql';
import { EvolucionCostoProductoGQL } from './graphql/evolucion-costo-producto.gql';
import { EvolucionCostoResponse } from './evolucion-costo/interfaces/evolucion-costo-response.model';
import { RankingInflacionCostoGQL } from './graphql/ranking-inflacion-costo.gql';
import { RankingInflacionItem } from './ranking-inflacion/interfaces/ranking-inflacion-item.model';
import { ProductoVentaPorPeriodo } from './producto-vendido/interfaces/producto-venta-periodo.model';
import { ProductoCompraPorPeriodo } from './producto-vendido/interfaces/producto-compra-periodo.model';
import { FormaPagoEstadistica } from './forma-pago/interfaces/forma-pago-estadistica.model';
import { ProductoVendidoEstadistica } from './producto-vendido/interfaces/producto-vendido-estadistica.model';
import { VentaFuncionarioItem } from './venta-funcionario/interfaces/venta-funcionario-item.model';
import { GastoCategoriaItem } from './gasto-categoria/interfaces/gasto-categoria-item.model';
import { VentaSucursalItem } from './venta-sucursal/venta-sucursal-item.model';
import { VentaCiudadItem } from './venta-ciudad/venta-ciudad-item.model';
import { IngresoGastoSerieGrafico } from './ingreso-gasto/interfaces/ingreso-gasto-serie-grafico.model';
import { VentasPorHoraSerieGrafico } from './ventas-dias/interfaces/ventas-por-hora-serie-grafico.model';
import { ComprasPorProveedorMultiGQL } from './graphql/compras-por-proveedor-multi.gql';
import { CompraProveedorDetalleGQL } from './graphql/compra-proveedor-detalle.gql';
import { CompraPorProveedor } from './compras-proveedor/interfaces/compra-por-proveedor.model';
import { CompraProveedorDetalle } from './compras-proveedor/interfaces/compra-proveedor-detalle.model';

@Injectable({
  providedIn: 'root'
})
export class GraficoService {
  private genericService = inject(GenericCrudService);
  private sucursalService = inject(SucursalService);
  private familiaService = inject(FamiliaService);
  private ventaPorPeriodoGQL = inject(VentaPorPeriodoGQL);
  private productosMasVendidosGQL = inject(ProductosMasVendidosGQL);
  private ventasPorFuncionarioMultiGQL = inject(VentasPorFuncionarioMultiGQL);
  private formaPagoMultiGQL = inject(FormaPagoEstadisticasMultiGQL);
  private gastosPorCategoriaMultiGQL = inject(GastosPorCategoriaMultiGQL);
  private convenioIntegridadPorSucursalGQL = inject(ConvenioIntegridadPorSucursalGQL);
  private ventasPorSucursalMultiGQL = inject(VentasPorSucursalMultiGQL);
  private deliveryPorSucursalMultiGQL = inject(DeliveryPorSucursalMultiGQL);
  private ventasPorCiudadMultiGQL = inject(VentasPorCiudadMultiGQL);
  private exportarGraficoExcelGQL = inject(ExportarGraficoExcelGQL);
  private productosMasVendidosMultiGQL = inject(ProductosMasVendidosMultiGQL);
  private ingresosGastosPorMesMultiGQL = inject(IngresosGastosPorMesMultiGQL);
  private ventasPorHoraMultiGQL = inject(VentasPorHoraMultiGQL);
  private ventasProductoPorDiaGQL = inject(VentasProductoPorDiaGQL);
  private ventasProductoPorMesGQL = inject(VentasProductoPorMesGQL);
  private comprasProductoPorDiaGQL = inject(ComprasProductoPorDiaGQL);
  private comprasProductoPorMesGQL = inject(ComprasProductoPorMesGQL);
  private evolucionCostoProductoGQL = inject(EvolucionCostoProductoGQL);
  private rankingInflacionCostoGQL = inject(RankingInflacionCostoGQL);
  private comprasPorProveedorMultiGQL = inject(ComprasPorProveedorMultiGQL);
  private compraProveedorDetalleGQL = inject(CompraProveedorDetalleGQL);

  obtenerSucursales(): Observable<Sucursal[]> {
    return this.sucursalService.onGetAllSucursales(true);
  }

  obtenerFamilias(): Observable<Familia[]> {
    return this.familiaService.familiaBS.asObservable();
  }

  obtenerVentasPorPeriodo(inicio: string, fin: string, sucId?: number): Observable<VentaPorPeriodo[]> {
    return this.genericService.onCustomQuery(
      this.ventaPorPeriodoGQL,
      { inicio, fin, sucId },
      true,
      null,
      true
    );
  }

  obtenerProductosMasVendidos(
    inicio: string,
    fin: string,
    sucId?: number,
    familiaId?: number,
    subfamiliaId?: number,
    limit: number = 10,
    ascendente: boolean = false,
    productoId?: number,
    productoIds?: number[],
    monedaSalidaId?: number
  ): Observable<ProductoVendidoEstadistica[]> {
    const ids = productoIds?.length ? productoIds.map(id => String(id)) : null;
    return this.genericService.onCustomQuery(
      this.productosMasVendidosGQL,
      {
        inicio, fin, limit, ascendente,
        sucursalId: sucId ? String(sucId) : null,
        familiaId: familiaId ? String(familiaId) : null,
        subfamiliaId: subfamiliaId ? String(subfamiliaId) : null,
        productoId: productoId ? String(productoId) : null,
        productoIds: ids,
        monedaSalidaId
      },
      true,
      null,
      true
    );
  }

  obtenerVentasProductoPorDia(inicio: string, fin: string, productoId: number, sucId?: number, monedaSalidaId?: number): Observable<ProductoVentaPorPeriodo[]> {
    return this.genericService.onCustomQuery(
      this.ventasProductoPorDiaGQL,
      {
        inicio, fin,
        productoId: String(productoId),
        sucursalId: sucId ? String(sucId) : null,
        monedaSalidaId
      },
      true,
      null,
      true
    );
  }

  obtenerVentasProductoPorMes(inicio: string, fin: string, productoId: number, sucId?: number, monedaSalidaId?: number): Observable<ProductoVentaPorPeriodo[]> {
    return this.genericService.onCustomQuery(
      this.ventasProductoPorMesGQL,
      {
        inicio, fin,
        productoId: String(productoId),
        sucursalId: sucId ? String(sucId) : null,
        monedaSalidaId
      },
      true,
      null,
      true
    );
  }

  obtenerComprasProductoPorDia(inicio: string, fin: string, productoId: number, sucId?: number): Observable<ProductoCompraPorPeriodo[]> {
    return this.genericService.onCustomQuery(
      this.comprasProductoPorDiaGQL,
      {
        inicio, fin,
        productoId: String(productoId),
        sucursalId: sucId ? String(sucId) : null
      },
      true,
      null,
      true
    );
  }

  obtenerComprasProductoPorMes(inicio: string, fin: string, productoId: number, sucId?: number): Observable<ProductoCompraPorPeriodo[]> {
    return this.genericService.onCustomQuery(
      this.comprasProductoPorMesGQL,
      {
        inicio, fin,
        productoId: String(productoId),
        sucursalId: sucId ? String(sucId) : null
      },
      true,
      null,
      true
    );
  }

  obtenerEvolucionCostoProducto(
    inicio: string,
    fin: string,
    productoId: number,
    agrupacion: 'dia' | 'mes',
    sucId?: number,
    monedaSalidaId?: number
  ): Observable<EvolucionCostoResponse> {
    return this.genericService.onCustomQuery(
      this.evolucionCostoProductoGQL,
      {
        inicio, fin,
        productoId: String(productoId),
        sucursalId: sucId ? String(sucId) : null,
        agrupacion,
        monedaSalidaId: monedaSalidaId ?? null
      },
      true,
      null,
      true
    );
  }

  obtenerRankingInflacionCosto(
    inicio: string,
    fin: string,
    limit: number,
    orden: 'suba' | 'baja',
    sucId?: number,
    familiaId?: number,
    monedaSalidaId?: number
  ): Observable<RankingInflacionItem[]> {
    return this.genericService.onCustomQuery(
      this.rankingInflacionCostoGQL,
      {
        inicio, fin,
        sucursalId: sucId ? String(sucId) : null,
        familiaId: familiaId ? String(familiaId) : null,
        limit,
        orden,
        monedaSalidaId: monedaSalidaId ?? null
      },
      true,
      null,
      true
    );
  }

  obtenerVentasPorFuncionarioMulti(
    periodos: PeriodoGraficoInput[],
    sucIds?: number[],
    usuarioIds?: number[],
    monedaSalidaId?: number
  ): Observable<VentaFuncionarioItem[]> {
    return this.genericService.onCustomQuery(
      this.ventasPorFuncionarioMultiGQL,
      {
        periodos,
        sucIds: sucIds?.length ? sucIds.map(String) : null,
        usuarioIds: usuarioIds?.length ? usuarioIds.map(String) : null,
        monedaSalidaId,
      },
      true,
      null,
      true
    );
  }

  obtenerEstadisticasFormaPagoMulti(
    periodos: PeriodoGraficoInput[],
    sucIds?: number[],
    monedaSalidaId?: number
  ): Observable<FormaPagoEstadistica[]> {
    return this.genericService.onCustomQuery(
      this.formaPagoMultiGQL,
      {
        periodos,
        sucIds: sucIds?.length ? sucIds.map(String) : null,
        monedaSalidaId,
      },
      true,
      null,
      true
    );
  }

  /**
   * Convenios por sucursal y su comparación contra la base de cada filial.
   * Fechas `yyyy-MM-dd` (ambas inclusive); el error lo avisa onCustomQuery y llega a quien llama.
   */
  obtenerConvenioIntegridadPorSucursal(
    fechaInicio: string,
    fechaFin: string,
    estado: string | null,
    sucIds?: number[]
  ): Observable<ConvenioSucursalIntegridad[]> {
    return this.genericService.onCustomQuery(
      this.convenioIntegridadPorSucursalGQL,
      {
        fechaInicio,
        fechaFin,
        estado,
        sucIds: sucIds?.length ? sucIds.map(String) : null,
      },
      true,
      null,
      true
    );
  }

  obtenerGastosPorCategoriaMulti(
    periodos: PeriodoGraficoInput[],
    sucIds?: number[],
    monedaSalidaId?: number
  ): Observable<GastoCategoriaItem[]> {
    return this.genericService.onCustomQuery(
      this.gastosPorCategoriaMultiGQL,
      {
        periodos,
        sucIds: sucIds?.length ? sucIds.map(String) : null,
        monedaSalidaId,
      },
      true,
      null,
      true
    );
  }

  obtenerVentasPorSucursalMulti(
    periodos: PeriodoGraficoInput[],
    monedaSalidaId?: number
  ): Observable<VentaSucursalItem[]> {
    return this.genericService.onCustomQuery(
      this.ventasPorSucursalMultiGQL,
      { periodos, monedaSalidaId },
      true,
      null,
      true
    );
  }

  obtenerDeliveryPorSucursalMulti(
    periodos: PeriodoGraficoInput[],
    monedaSalidaId?: number
  ): Observable<VentaSucursalItem[]> {
    return this.genericService.onCustomQuery(
      this.deliveryPorSucursalMultiGQL,
      { periodos, monedaSalidaId },
      true,
      null,
      true
    );
  }

  obtenerVentasPorCiudadMulti(
    periodos: PeriodoGraficoInput[],
    monedaSalidaId?: number
  ): Observable<VentaCiudadItem[]> {
    return this.genericService.onCustomQuery(
      this.ventasPorCiudadMultiGQL,
      { periodos, monedaSalidaId },
      true,
      null,
      true
    );
  }

  exportarGraficoExcel(
    tipo: GraficoExcelTipo,
    input: GraficoExcelExportInput
  ): Observable<string> {
    return this.genericService.onCustomQuery(
      this.exportarGraficoExcelGQL,
      ExportarGraficoExcelGQL.variables(tipo, input),
      true,
      null,
      true
    );
  }

  obtenerProductosMasVendidosMulti(
    periodos: PeriodoGraficoInput[],
    sucIds?: number[],
    familiaId?: number,
    subfamiliaId?: number,
    limit = 10,
    ascendente = false,
    productoIds?: number[],
    monedaSalidaId?: number
  ): Observable<ProductoVendidoEstadistica[]> {
    return this.genericService.onCustomQuery(
      this.productosMasVendidosMultiGQL,
      {
        periodos,
        sucIds: sucIds?.length ? sucIds.map(String) : null,
        limit,
        ascendente,
        familiaId: familiaId ? String(familiaId) : null,
        subfamiliaId: subfamiliaId ? String(subfamiliaId) : null,
        productoIds: productoIds?.length ? productoIds.map(String) : null,
        monedaSalidaId,
      },
      true,
      null,
      true
    );
  }

  obtenerIngresosGastosPorMesMulti(
    anios: number[],
    sucIds?: number[],
    monedaSalidaId?: number
  ): Observable<IngresoGastoSerieGrafico[]> {
    return this.genericService.onCustomQuery(
      this.ingresosGastosPorMesMultiGQL,
      {
        anios,
        sucIds: sucIds?.length ? sucIds.map(String) : null,
        monedaSalidaId,
      },
      true,
      null,
      true
    );
  }

  obtenerVentasPorHoraMulti(
    periodos: PeriodoGraficoInput[],
    sucIds?: number[],
    monedaSalidaId?: number
  ): Observable<VentasPorHoraSerieGrafico[]> {
    return this.genericService.onCustomQuery(
      this.ventasPorHoraMultiGQL,
      {
        periodos,
        sucIds: sucIds?.length ? sucIds.map(String) : null,
        monedaSalidaId,
      },
      true,
      null,
      true
    );
  }

  obtenerComprasPorProveedorMulti(
    periodos: PeriodoGraficoInput[],
    sucIds?: number[],
    limit?: number,
    proveedorId?: number | null,
    monedaSalidaId?: number
  ): Observable<CompraPorProveedor[]> {
    return this.genericService.onCustomQuery(
      this.comprasPorProveedorMultiGQL,
      {
        periodos,
        sucIds: sucIds?.length ? sucIds.map(String) : null,
        limit: limit ?? null,
        proveedorId: proveedorId != null ? String(proveedorId) : null,
        monedaSalidaId,
      },
      true,
      null,
      true
    );
  }

  /** @param mes yyyy-MM */
  obtenerCompraProveedorDetalle(
    proveedorId: number,
    mes: string,
    sucIds?: number[],
    limit?: number,
    monedaSalidaId?: number
  ): Observable<CompraProveedorDetalle> {
    return this.genericService.onCustomQuery(
      this.compraProveedorDetalleGQL,
      {
        proveedorId: String(proveedorId),
        mes,
        sucIds: sucIds?.length ? sucIds.map(String) : null,
        limit: limit ?? null,
        monedaSalidaId,
      },
      true,
      null,
      true
    );
  }
}
