export interface ProductoVendidoDetalleProcesado {
  productoId: string;
  descripcion: string;
  montoFormateado: string;
  cantidadFormateada: string;
  color: string;
  /** Una línea por sucursal: nombre, cantidad y total. Vacío con una sola sucursal. */
  sucursales: { nombre: string; cantidad: string; monto: string }[];
  oculto: boolean;
}
