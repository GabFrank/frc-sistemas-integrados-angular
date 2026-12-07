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
  items: ComboItemInput[];
  sucursalIds: number[];
}
