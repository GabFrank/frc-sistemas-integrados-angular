import { Sucursal } from '../../empresarial/sucursal/sucursal.model';
import { Usuario } from '../../personas/usuarios/usuario.model';
import { Presentacion } from '../presentacion/presentacion.model';

export class ComboItem {
  id: number;
  presentacion: Presentacion;
  cantidad: number;
}

export class Combo {
  id: number;
  codigo: string;
  descripcion: string;
  activo: boolean;
  todasSucursales: boolean;
  /** Precio del combo en guaraníes; null = la suma de sus productos. */
  precio?: number;
  usuario: Usuario;
  creadoEn: Date;
  comboItens: ComboItem[];
  sucursales: Sucursal[];
}

export interface ComboItemInput {
  presentacionId: number;
  cantidad: number;
}

export interface ComboInput {
  id?: number;
  codigo: string;
  descripcion: string;
  activo: boolean;
  todasSucursales: boolean;
  /** Guaraníes, entero y mayor a 0; null = cobrar la suma de sus productos. */
  precio: number | null;
  items: ComboItemInput[];
  sucursalIds: number[];
}

/** Una fila del reporte de ventas de un combo (comboVentas del central). */
export interface ComboVentasSucursal {
  sucursalId: number;
  sucursal: string;
  /** Combos vendidos (lo que tipeó el cajero), no la receta actual. */
  combos: number;
  tickets: number;
  /** Suma de cantidad x precio de sus líneas, sin descuentos de la venta. */
  total: number;
}
