import { GraficoDesglosePeriodo } from "../../utils/grafico-desglose-periodo.model";

export interface CompraProveedorProducto {
  productoId: string;
  descripcion: string;
  cantidadComprada: number;
  totalComprado: number;
  cantidadVendida: number;
  totalVendido: number;
  otrosProveedores: number;
}

/** Respuesta de compraProveedorDetalle: lo calcula todo el central. */
export interface CompraProveedorDetalle {
  proveedorId: string;
  nombre: string;
  mes: string;
  total: number;
  cantidadNotas: number;
  totalMesAnterior: number;
  variacionMesAnterior: number | null;
  totalMismoMesAnioAnterior: number;
  variacionAnioAnterior: number | null;
  totalComprasMes: number;
  participacion: number;
  totalCredito: number;
  totalContado: number;
  itemsBonificados: number;
  unidadesBonificadas: number;
  itemsRechazados: number;
  itemsTotales: number;
  porcentajeRechazo: number;
  devoluciones: number;
  montoDevoluciones: number;
  productosDelProveedor: number;
  evolucion: GraficoDesglosePeriodo[];
  productosComprados: CompraProveedorProducto[];
  productosVendidos: CompraProveedorProducto[];
}
