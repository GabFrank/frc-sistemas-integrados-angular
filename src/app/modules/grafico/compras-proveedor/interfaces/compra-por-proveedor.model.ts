import { GraficoDesglosePeriodo } from "../../utils/grafico-desglose-periodo.model";

/** Una barra del gráfico: lo comprado a un proveedor en los períodos filtrados (₲). */
export interface CompraPorProveedor {
  proveedorId: string;
  nombre: string;
  total: number;
  cantidadNotas: number;
  /** Porcentaje sobre lo comprado a todos los proveedores. */
  porcentaje: number;
  desglosePeriodos?: GraficoDesglosePeriodo[];
}
