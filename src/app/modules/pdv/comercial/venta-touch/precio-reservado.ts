import { PrecioPorSucursal } from '../../../productos/precio-por-sucursal/precio-por-sucursal.model';
import { VentaItem } from '../../../operaciones/venta/venta-item.model';

/**
 * Precios reservados para clientes (SPEC-PRECIO-RESERVADO-CLIENTE). El POS los carga como cualquier otro, pero
 * nunca los elige solo, y al cobrar avisa si la venta no es por convenio o con factura a un cliente habilitado.
 * El control que vale es el de la filial al guardar; esto es para que el cajero no se entere con el error.
 */
export const SUFIJO_BLOQUEO =
  ': precio reservado para ciertos clientes. Cobrá por convenio o con factura a un cliente habilitado, o cambiá el precio.';

export function esReservado(p: PrecioPorSucursal | null | undefined): boolean {
  return p?.reservado === true;
}

/** Ítems con precio reservado que el cliente dado no puede usar. `null` y `0` (consumidor final) nunca habilitan. */
export function itemsBloqueados(items: VentaItem[] | null | undefined, clienteId: number | string | null | undefined): VentaItem[] {
  const cliente = clienteId == null || clienteId === '' ? null : Number(clienteId);
  return (items || []).filter((item) => {
    const precio = item?.precioVenta;
    if (!esReservado(precio)) return false;
    if (cliente == null || cliente === 0) return true;
    return !(precio.clientesReservadosIds || []).some((id) => Number(id) === cliente);
  });
}

/** Mismo texto que la filial: «PRODUCTO - PRESENTACION, …»: precio reservado… */
export function mensajeBloqueo(items: VentaItem[]): string {
  const nombres: string[] = [];
  for (const item of items) {
    const partes = [item?.producto?.descripcion?.trim(), item?.presentacion?.descripcion?.trim()].filter((t) => !!t);
    const nombre = partes.length > 0 ? partes.join(' - ') : `precio ${item?.precioVenta?.id ?? ''}`.trim();
    if (!nombres.includes(nombre)) nombres.push(nombre);
  }
  return `«${nombres.join(', ')}»${SUFIJO_BLOQUEO}`;
}
