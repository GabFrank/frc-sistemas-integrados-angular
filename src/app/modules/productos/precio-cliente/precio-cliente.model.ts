import { Cliente } from '../../personas/clientes/cliente.model';
import { PrecioPorSucursal } from '../precio-por-sucursal/precio-por-sucursal.model';

/** Cliente habilitado para un precio reservado. Un precio sin reservas activas es para todos. */
export class PrecioCliente {
  id: number;
  precioPorSucursal: PrecioPorSucursal;
  cliente: Cliente;
  activo: boolean;
  creadoEn: string;
  usuarioNickname: string;
}
