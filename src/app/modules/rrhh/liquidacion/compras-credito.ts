import { ItemConMoneda } from './moneda-item';

/** Cuota de compra a credito del convenio de la empresa: la que agrupa la pantalla (#764). */
export const REFERENCIA_CUOTA_CREDITO = 'CREDITO_CONVENIO_CUOTA';
/** Mismo defecto que el central cuando la instancia no configuro el texto. */
export const DESCRIPCION_COMPRAS_POR_DEFECTO = 'COMPRAS A CREDITO';

export interface AgrupacionCredito {
  consolidar: boolean;
  descripcion: string;
}

/** Lo que la agrupacion necesita de un item de liquidacion o de finiquito. */
export interface ItemAgrupable extends ItemConMoneda {
  id?: number;
  descripcion?: string;
  monto?: number;
  tipo?: string;
  referenciaTipo?: string;
  manual?: boolean;
}

/**
 * Fila de la tabla: un item tal cual, la fila agrupada (`agrupado`, con sus `cuotas`) o una cuota mostrada
 * debajo de la agrupada cuando esta abierta (`detalleCuota`).
 */
export type FilaItem<T extends ItemAgrupable> = T & {
  agrupado?: boolean;
  cuotas?: T[];
  detalleCuota?: boolean;
};

export function esCuotaCredito(it: ItemAgrupable): boolean {
  return it?.referenciaTipo === REFERENCIA_CUOTA_CREDITO && it.tipo === 'DESCUENTO';
}

export function textoComprasCredito(agrupacion: AgrupacionCredito | null): string {
  return agrupacion?.descripcion?.trim() || DESCRIPCION_COMPRAS_POR_DEFECTO;
}

/**
 * La lista que muestra la tabla. Sin agrupacion (apagada, o no se pudo leer) devuelve los items tal cual.
 * Con agrupacion, las cuotas de credito (solo DESCUENTO: una pasada a HABER a mano queda suelta) se juntan en
 * una fila en el lugar de la primera, con la suma; si `abierta`, las cuotas siguen debajo con sus botones.
 * Solo presentacion: en la base cada cuota sigue siendo un item, que es lo que cierra la venta al pagar.
 */
export function filasItems<T extends ItemAgrupable>(items: T[], agrupacion: AgrupacionCredito | null,
                                                    abierta: boolean): FilaItem<T>[] {
  const lista = items || [];
  if (!agrupacion?.consolidar) { return lista; }
  const cuotas = lista.filter(esCuotaCredito);
  if (cuotas.length === 0) { return lista; }

  const primera = cuotas[0];
  const montoMoneda = cuotas.some(c => c.montoMoneda != null)
    ? cuotas.reduce((s, c) => s + (c.montoMoneda ?? 0), 0) : null;
  const agrupada = {
    descripcion: textoComprasCredito(agrupacion),
    monto: cuotas.reduce((s, c) => s + (c.monto ?? 0), 0),
    tipo: 'DESCUENTO',
    referenciaTipo: REFERENCIA_CUOTA_CREDITO,
    manual: false,
    // Las cuotas nacen siempre en guaranies: la moneda y la cotizacion de la primera valen para la suma.
    moneda: primera.moneda,
    cotizacion: primera.cotizacion,
    montoMoneda,
    agrupado: true,
    cuotas
  } as FilaItem<T>;

  const filas: FilaItem<T>[] = [];
  for (const it of lista) {
    if (!esCuotaCredito(it)) { filas.push(it); continue; }
    if (it !== primera) { continue; }
    filas.push(agrupada);
    if (abierta) { cuotas.forEach(c => filas.push({ ...c, detalleCuota: true })); }
  }
  return filas;
}

/**
 * ¿Un item manual repite las compras a credito que ya se descuentan solas? Solo si quedan cuotas en la lista
 * (si las borraron, cargarlas a mano es lo que corresponde) y el texto empieza con el configurado:
 * «COMPRAS EN LA FARMACIA» o «COMPRAS EN DON FRANCO» son compras en otras empresas, no cuotas de este convenio.
 */
export function pareceCompraACredito(descripcion: string, agrupacion: AgrupacionCredito | null,
                                     items: ItemAgrupable[]): boolean {
  const d = (descripcion || '').trim().toUpperCase();
  if (!d || !(items || []).some(esCuotaCredito)) { return false; }
  return d.startsWith(textoComprasCredito(agrupacion).toUpperCase());
}
