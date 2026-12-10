import { ConDesglosePeriodoGrafico } from "../../utils/grafico-desglose-periodo.model";

/** Cantidad y total vendido de un producto en una sucursal (solo con varias sucursales elegidas). */
export interface ProductoVendidoDesgloseSucursal {
    sucursalId: string;
    sucursal: string;
    total: number;
    cantidad: number;
}

export interface ProductoVendidoEstadistica extends ConDesglosePeriodoGrafico {
    productoId: string;
    descripcion: string;
    cantidad: number;
    totalMonto: number;
    porcentaje: number;
    cantidadEntrada?: number;
    cantidadVentaMovimiento?: number;
    indiceRotacion?: number;
    desgloseSucursales?: ProductoVendidoDesgloseSucursal[];
}
