import { StockLotePresentacion } from '../../../../operaciones/lote/lote.model';
import { VentaItemLoteInput } from '../../../../operaciones/venta/venta-item.model';

/** Qué hacer al agregar a la venta un producto con control de lote (lotes flexibles, #429). */
export type DecisionLoteCaja =
  | { tipo: 'unico'; lote: VentaItemLoteInput }
  | { tipo: 'automatico' }
  | { tipo: 'selector' };

const EPSILON = 0.0001;

/** Lotes vendibles: con id (la fila SIN LOTE no se elige) y con saldo. */
export function lotesVendibles(lotes: StockLotePresentacion[]): StockLotePresentacion[] {
  return (lotes || []).filter((l) => l?.loteId != null && (l.cantidadDisponible || 0) > EPSILON);
}

/**
 * Un solo lote vendible: se asigna sin abrir el selector (lo que no cubra lo completa el servidor).
 * Ninguno: se agrega y el servidor resuelve (FEFO / SIN LOTE). Varios: selector.
 */
export function loteUnicoParaAsignar(lotes: StockLotePresentacion[], unidades: number): DecisionLoteCaja {
  const vendibles = lotesVendibles(lotes);
  if (vendibles.length === 0) {
    return { tipo: 'automatico' };
  }
  if (vendibles.length === 1) {
    const l = vendibles[0];
    return { tipo: 'unico', lote: { loteId: l.loteId, cantidad: Math.min(l.cantidadDisponible, unidades) } };
  }
  return { tipo: 'selector' };
}

/** El lote que sale primero: retiro o vencimiento más próximo; sin fecha, al final. */
export function loteMasProximoAVencer(lotes: StockLotePresentacion[]): StockLotePresentacion | null {
  const fecha = (l: StockLotePresentacion) => {
    const f = l.fechaRetiro || l.fechaVencimiento;
    return f ? new Date(f).getTime() : Number.MAX_SAFE_INTEGER;
  };
  const vendibles = lotesVendibles(lotes);
  if (vendibles.length === 0) {
    return null;
  }
  return vendibles.reduce((a, b) => (fecha(b) < fecha(a) ? b : a));
}

/** Texto bajo el ítem antes de cobrar: "Lote X · Vto dd/mm/aa" (sin fecha, solo el número). */
export function etiquetaLote(numeroLote: string, vencimiento?: Date | string | null): string {
  const numero = numeroLote || '-';
  let vto = '';
  if (vencimiento instanceof Date || (typeof vencimiento === 'string' && /^\d{4}-\d{2}-\d{2}/.test(vencimiento))) {
    const d = new Date(vencimiento);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      vto = `${dd}/${mm}/${String(d.getUTCFullYear()).slice(-2)}`;
    }
  } else if (typeof vencimiento === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(vencimiento)) {
    vto = vencimiento.slice(0, 6) + vencimiento.slice(-2);
  }
  return vto ? `Lote ${numero} · Vto ${vto}` : `Lote ${numero}`;
}

/** Texto de cada lote elegido, por loteId («Lote X · Vto dd/mm/aa»): con él se rearma el texto de la línea. */
export type EtiquetasPorLote = Record<number, string>;

/** Lo que una línea de la venta sabe de sus lotes. `unidades` es la cantidad de la línea EN UNIDADES. */
export interface LotesDeLinea {
  lotes: VentaItemLoteInput[] | null;
  etiquetas?: EtiquetasPorLote | null;
  /** Texto bajo el ítem: «Lote automático» o vacío cuando no hay lotes elegidos. */
  etiqueta?: string | null;
  unidades: number;
}

/** Lo que queda en la línea después de juntar o partir. */
export interface LotesResultado {
  lotes: VentaItemLoteInput[] | null;
  etiquetas: EtiquetasPorLote | null;
  etiqueta: string | null;
}

const ETIQUETA_AUTOMATICO = 'Lote automático';

function totalDeLotes(lotes: VentaItemLoteInput[] | null): number {
  return (lotes || []).reduce((t, l) => t + (l?.cantidad || 0), 0);
}

/**
 * Suma dos listas de lotes por loteId: A:1 + B:1 queda A:1 y B:1; A:1 + A:1 queda A:2.
 *
 * Tiene que quedar una sola entrada por lote: la filial ignora un lote repetido en las preferencias
 * del ítem, así que A:1 + A:1 sin sumar registraría 1 de A y la otra unidad por FEFO (#892).
 */
export function sumarLotes(
  a: VentaItemLoteInput[] | null,
  b: VentaItemLoteInput[] | null
): VentaItemLoteInput[] | null {
  const total = new Map<number, number>();
  [...(a || []), ...(b || [])].forEach((l) => {
    if (l?.loteId == null || !((l.cantidad || 0) > EPSILON)) {
      return;
    }
    total.set(l.loteId, (total.get(l.loteId) || 0) + l.cantidad);
  });
  return total.size > 0
    ? Array.from(total, ([loteId, cantidad]) => ({ loteId, cantidad }))
    : null;
}

/**
 * Separa de los lotes las primeras `unidades` (en el orden en que se eligieron). `tomados` es lo
 * que cabe en esas unidades y `resto`, lo que sobra. Sirve para recortar los lotes a lo que tiene
 * una línea y para repartirlos cuando el POS pasa parte de la cantidad a una caja.
 */
export function repartirLotes(
  lotes: VentaItemLoteInput[] | null,
  unidades: number
): { tomados: VentaItemLoteInput[] | null; resto: VentaItemLoteInput[] | null } {
  let falta = Math.max(0, unidades || 0);
  const tomados: VentaItemLoteInput[] = [];
  const resto: VentaItemLoteInput[] = [];
  (lotes || []).forEach((l) => {
    if (l?.loteId == null || !((l.cantidad || 0) > EPSILON)) {
      return;
    }
    const toma = Math.min(l.cantidad, falta);
    if (toma > EPSILON) {
      tomados.push({ loteId: l.loteId, cantidad: toma });
      falta -= toma;
    }
    const sobra = l.cantidad - toma;
    if (sobra > EPSILON) {
      resto.push({ loteId: l.loteId, cantidad: sobra });
    }
  });
  return {
    tomados: tomados.length > 0 ? tomados : null,
    resto: resto.length > 0 ? resto : null
  };
}

/**
 * Texto bajo el ítem para una línea con lotes elegidos: los lotes unidos con « + » y, si no cubren
 * todas las unidades, «Lote automático» al final, porque eso lo asigna la filial.
 */
export function etiquetaDeLotes(
  lotes: VentaItemLoteInput[] | null,
  etiquetas: EtiquetasPorLote | null,
  unidades: number
): string | null {
  const partes = (lotes || [])
    .filter((l) => (l?.cantidad || 0) > EPSILON)
    .map((l) => etiquetas?.[l.loteId] || 'Lote elegido');
  if (partes.length === 0) {
    return null;
  }
  if (totalDeLotes(lotes) < (unidades || 0) - EPSILON) {
    partes.push(ETIQUETA_AUTOMATICO);
  }
  return partes.join(' + ');
}

function soloEtiquetasDe(lotes: VentaItemLoteInput[] | null, etiquetas: EtiquetasPorLote | null): EtiquetasPorLote | null {
  if (!lotes?.length || etiquetas == null) {
    return null;
  }
  const res: EtiquetasPorLote = {};
  lotes.forEach((l) => {
    if (etiquetas[l.loteId] != null) {
      res[l.loteId] = etiquetas[l.loteId];
    }
  });
  return res;
}

/**
 * Junta los lotes de dos cargas del mismo producto en una línea (#892). Antes se sumaba la
 * cantidad y los lotes de la segunda carga se perdían.
 *
 * Cada lado se recorta primero a sus propias unidades, por si arrastra lotes de más. Si ninguno
 * tiene lotes elegidos, queda el texto que ya tenía la línea (o el de la carga nueva).
 */
export function juntarLotesDeLinea(linea: LotesDeLinea, nueva: LotesDeLinea): LotesResultado {
  const unidades = (linea.unidades || 0) + (nueva.unidades || 0);
  const lotes = sumarLotes(
    repartirLotes(linea.lotes, linea.unidades).tomados,
    repartirLotes(nueva.lotes, nueva.unidades).tomados
  );
  if (lotes == null) {
    return { lotes: null, etiquetas: null, etiqueta: linea.etiqueta || nueva.etiqueta || null };
  }
  const etiquetas = soloEtiquetasDe(lotes, { ...(linea.etiquetas || {}), ...(nueva.etiquetas || {}) });
  return { lotes, etiquetas, etiqueta: etiquetaDeLotes(lotes, etiquetas, unidades) };
}

/**
 * Reparte los lotes de una línea cuando el POS pasa parte de la cantidad a una caja: la caja se
 * lleva las primeras `unidadesCaja` de los lotes elegidos y las sueltas, el resto. Los lotes ya
 * están en unidades, así que valen igual para las dos presentaciones.
 *
 * Una línea sin lotes elegidos («Lote automático» o sin control de lote) deja el mismo texto en
 * las dos partes.
 */
export function partirLotesDeLinea(
  linea: LotesDeLinea,
  unidadesCaja: number
): { caja: LotesResultado; sueltas: LotesResultado } {
  if (!linea.lotes?.length) {
    const igual = { lotes: null, etiquetas: null, etiqueta: linea.etiqueta || null };
    return { caja: { ...igual }, sueltas: { ...igual } };
  }
  const unidadesSueltas = Math.max(0, (linea.unidades || 0) - (unidadesCaja || 0));
  const { tomados, resto } = repartirLotes(linea.lotes, unidadesCaja);
  const sueltas = repartirLotes(resto, unidadesSueltas).tomados;
  const parte = (lotes: VentaItemLoteInput[] | null, unidades: number): LotesResultado => {
    const etiquetas = soloEtiquetasDe(lotes, linea.etiquetas || null);
    return {
      lotes,
      etiquetas,
      etiqueta: lotes ? etiquetaDeLotes(lotes, etiquetas, unidades) : ETIQUETA_AUTOMATICO
    };
  };
  return { caja: parte(tomados, unidadesCaja), sueltas: parte(sueltas, unidadesSueltas) };
}
