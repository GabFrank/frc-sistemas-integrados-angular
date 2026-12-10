import { VentaItem } from "../venta-item.model";

/** Fila de encabezado de un combo en la lista de ventas: va en el primer ítem del grupo. */
export interface GrupoCombo {
  descripcion: string;
  total: number;
}

export type VentaItemAgrupado = VentaItem & { grupoCombo?: GrupoCombo };

/**
 * Junta los ítems de cada combo, en el orden en que apareció su primer ítem; los sueltos quedan donde estaban.
 * `combos` trae de qué combo salió cada ítem (por id). Devuelve copias: los objetos de Apollo están congelados.
 */
export function agruparItemsPorCombo(items: VentaItem[], combos: VentaItem[]): VentaItemAgrupado[] {
  const porId = new Map((combos ?? []).filter((c) => c?.comboId != null).map((c) => [String(c.id), c]));
  if (porId.size === 0) return items;
  const grupos = new Map<string, VentaItemAgrupado[]>();
  (items ?? []).forEach((item, i) => {
    const c = porId.get(String(item?.id));
    const copia: VentaItemAgrupado = { ...item, comboId: c?.comboId, combo: c?.combo } as VentaItemAgrupado;
    const clave = c != null ? `combo-${c.comboId}` : `suelto-${i}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), copia]);
  });
  const resultado: VentaItemAgrupado[] = [];
  grupos.forEach((grupo) => {
    const primero = grupo[0];
    if (primero.comboId != null) {
      primero.grupoCombo = {
        descripcion: primero.combo?.descripcion ?? `#${primero.comboId}`,
        total: grupo.reduce((s, it) => s + (it.cantidad ?? 0) * (it.precio ?? 0), 0),
      };
    }
    resultado.push(...grupo);
  });
  return resultado;
}
