import { StockLotePresentacion } from '../../../../operaciones/lote/lote.model';
import { OrigenLoteElegido, VentaItemLoteInput } from '../../../../operaciones/venta/venta-item.model';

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
    return { tipo: 'unico', lote: { loteId: l.loteId, cantidad: Math.min(l.cantidadDisponible, unidades), origen: 'UNICO' } };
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

/** Vencimiento corto «dd/mm/aa». Acepta Date, ISO («2027-06-30…») o «dd/mm/yyyy». Vacío si no hay fecha. */
export function vencimientoCorto(vencimiento?: Date | string | null): string {
  if (vencimiento instanceof Date || (typeof vencimiento === 'string' && /^\d{4}-\d{2}-\d{2}/.test(vencimiento))) {
    const d = new Date(vencimiento);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      return `${dd}/${mm}/${String(d.getUTCFullYear()).slice(-2)}`;
    }
  } else if (typeof vencimiento === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(vencimiento)) {
    return vencimiento.slice(0, 6) + vencimiento.slice(-2);
  }
  return '';
}

/** Texto bajo el ítem antes de cobrar: "Lote X · Vto dd/mm/aa" (sin fecha, solo el número). */
export function etiquetaLote(numeroLote: string, vencimiento?: Date | string | null): string {
  const numero = numeroLote || '-';
  const vto = vencimientoCorto(vencimiento);
  return vto ? `Lote ${numero} · Vto ${vto}` : `Lote ${numero}`;
}

/** Lo que hace falta para mostrar un lote elegido bajo el ítem y ordenarlo (#892). */
export interface InfoLote {
  numeroLote: string;
  /** «dd/mm/aa» o vacío. */
  vencimiento: string;
  /** Retiro o, si no tiene, vencimiento, en ms. Sin fecha va al final. Es el orden de FEFO. */
  orden: number;
}

/** Info de cada lote elegido, por loteId EN TEXTO: GraphQL manda el ID como texto y así 106 y "106" son el mismo lote. */
export type InfoPorLote = Record<string, InfoLote>;

/** Arma la info de un lote a partir de sus fechas (retiro primero, como el premarcado y FEFO). */
export function infoLote(
  numeroLote: string,
  fechaVencimiento?: Date | string | null,
  fechaRetiro?: Date | string | null
): InfoLote {
  const referencia = fechaRetiro || fechaVencimiento;
  const ms = referencia ? new Date(referencia as any).getTime() : NaN;
  return {
    numeroLote: numeroLote || '-',
    vencimiento: vencimientoCorto(fechaVencimiento),
    orden: isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms
  };
}

/** Lo que una línea de la venta sabe de sus lotes. `unidades` es la cantidad de la línea EN UNIDADES. */
export interface LotesDeLinea {
  lotes: VentaItemLoteInput[] | null;
  info?: InfoPorLote | null;
  /** Texto bajo el ítem: «Lote automático» o vacío cuando no hay lotes elegidos. */
  etiqueta?: string | null;
  /** El cajero cerró el selector sin elegir. Null o sin definir: producto sin control de lote. */
  automatico?: boolean | null;
  unidades: number;
}

/** Lo que queda en la línea después de juntar o partir. */
export interface LotesResultado {
  lotes: VentaItemLoteInput[] | null;
  info: InfoPorLote | null;
  /** Texto corto bajo el ítem: como mucho MAX_LOTES_VISIBLES lotes. */
  etiqueta: string | null;
  /** Todos los lotes, uno por renglón, para el tooltip. Null si el texto corto ya los muestra a todos. */
  etiquetaCompleta: string | null;
  /** Ver LotesDeLinea. */
  automatico: boolean | null;
}

export const ETIQUETA_AUTOMATICO = 'Lote automático';

/** Cuántos lotes se muestran bajo el ítem; el resto va al tooltip (#892). */
export const MAX_LOTES_VISIBLES = 3;

const clave = (loteId: number | string): string => String(loteId);

function totalDeLotes(lotes: VentaItemLoteInput[] | null): number {
  return (lotes || []).reduce((t, l) => t + (l?.cantidad || 0), 0);
}

/** Del más dudoso al menos dudoso. */
const ORIGENES_POR_DUDA: OrigenLoteElegido[] = ['SUGERIDO', 'UNICO', 'ELEGIDO'];

/** Un mismo lote cargado dos veces viaja como uno solo: queda el origen más dudoso, que es el que se controla. */
function origenMasDudoso(a?: OrigenLoteElegido, b?: OrigenLoteElegido): OrigenLoteElegido | undefined {
  return ORIGENES_POR_DUDA.find((o) => o === a || o === b);
}

/** Con una sola carga en «Lote automático» alcanza para que lo no elegido de la línea sea automático. */
function juntarAutomatico(a?: boolean | null, b?: boolean | null): boolean | null {
  return a == null && b == null ? null : a === true || b === true;
}

/**
 * Suma dos listas de lotes por loteId: A:1 + B:1 queda A:1 y B:1; A:1 + A:1 queda A:2.
 *
 * Tiene que quedar una sola entrada por lote: la filial ignora un lote repetido en las preferencias
 * del ítem, así que A:1 + A:1 sin sumar registraría 1 de A y la otra unidad por FEFO (#892). Se
 * compara como texto porque GraphQL manda el ID como texto.
 */
export function sumarLotes(
  a: VentaItemLoteInput[] | null,
  b: VentaItemLoteInput[] | null
): VentaItemLoteInput[] | null {
  const total = new Map<string, VentaItemLoteInput>();
  [...(a || []), ...(b || [])].forEach((l) => {
    if (l?.loteId == null || !((l.cantidad || 0) > EPSILON)) {
      return;
    }
    const previo = total.get(clave(l.loteId));
    const origen = origenMasDudoso(previo?.origen, l.origen);
    total.set(clave(l.loteId), {
      loteId: previo ? previo.loteId : l.loteId,
      cantidad: (previo ? previo.cantidad : 0) + l.cantidad,
      ...(origen ? { origen } : {})
    });
  });
  return total.size > 0 ? Array.from(total.values()) : null;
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
      tomados.push({ ...l, cantidad: toma });
      falta -= toma;
    }
    const sobra = l.cantidad - toma;
    if (sobra > EPSILON) {
      resto.push({ ...l, cantidad: sobra });
    }
  });
  return {
    tomados: tomados.length > 0 ? tomados : null,
    resto: resto.length > 0 ? resto : null
  };
}

/**
 * Textos de una línea con lotes elegidos (#892).
 *
 * Una línea puede juntar muchas cargas, así que bajo el ítem van como mucho MAX_LOTES_VISIBLES
 * lotes, los que salen primero (retiro o vencimiento más próximo, el orden de FEFO), y «… y N
 * lotes más»; la lista completa queda para el tooltip. Con más de un lote se muestra cuánto sale de
 * cada uno. Si los lotes no cubren todas las unidades, «Lote automático» va al final, porque eso lo
 * asigna la filial.
 */
export function etiquetaDeLotes(
  lotes: VentaItemLoteInput[] | null,
  info: InfoPorLote | null,
  unidades: number
): { etiqueta: string | null; etiquetaCompleta: string | null } {
  const conCantidad = (lotes || []).filter((l) => (l?.cantidad || 0) > EPSILON);
  if (conCantidad.length === 0) {
    return { etiqueta: null, etiquetaCompleta: null };
  }
  const variosLotes = conCantidad.length > 1;
  const textos = conCantidad
    .map((l) => ({ l, i: info?.[clave(l.loteId)] }))
    .sort((x, y) => (x.i?.orden ?? Number.MAX_SAFE_INTEGER) - (y.i?.orden ?? Number.MAX_SAFE_INTEGER))
    .map(({ l, i }) => {
      const numero = i ? `Lote ${i.numeroLote}` : 'Lote elegido';
      const cantidad = variosLotes ? ` ×${+l.cantidad.toFixed(4)}` : '';
      const vto = i?.vencimiento ? ` · Vto ${i.vencimiento}` : '';
      return `${numero}${cantidad}${vto}`;
    });
  const automatico = totalDeLotes(conCantidad) < (unidades || 0) - EPSILON;
  const visibles = textos.slice(0, MAX_LOTES_VISIBLES);
  const ocultos = textos.length - visibles.length;
  let etiqueta = visibles.join(' + ');
  if (ocultos > 0) {
    etiqueta += ` … y ${ocultos} ${ocultos === 1 ? 'lote' : 'lotes'} más`;
  }
  if (automatico) {
    etiqueta += ` + ${ETIQUETA_AUTOMATICO}`;
  }
  const etiquetaCompleta = ocultos > 0
    ? [...textos, ...(automatico ? [ETIQUETA_AUTOMATICO] : [])].join('\n')
    : null;
  return { etiqueta, etiquetaCompleta };
}

function soloInfoDe(lotes: VentaItemLoteInput[] | null, info: InfoPorLote | null): InfoPorLote | null {
  if (!lotes?.length || info == null) {
    return null;
  }
  const res: InfoPorLote = {};
  lotes.forEach((l) => {
    const i = info[clave(l.loteId)];
    if (i != null) {
      res[clave(l.loteId)] = i;
    }
  });
  return res;
}

/** Resultado de una línea con lotes elegidos: lotes, su info y los dos textos. */
export function lotesDeLineaConTextos(
  lotes: VentaItemLoteInput[] | null,
  info: InfoPorLote | null,
  unidades: number,
  automatico: boolean | null
): LotesResultado {
  const propia = soloInfoDe(lotes, info);
  return { lotes, info: propia, ...etiquetaDeLotes(lotes, propia, unidades), automatico };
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
  const automatico = juntarAutomatico(linea.automatico, nueva.automatico);
  const lotes = sumarLotes(
    repartirLotes(linea.lotes, linea.unidades).tomados,
    repartirLotes(nueva.lotes, nueva.unidades).tomados
  );
  if (lotes == null) {
    return { lotes: null, info: null, etiqueta: linea.etiqueta || nueva.etiqueta || null, etiquetaCompleta: null, automatico };
  }
  return lotesDeLineaConTextos(lotes, { ...(linea.info || {}), ...(nueva.info || {}) }, unidades, automatico);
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
  const automatico = linea.automatico ?? null;
  if (!linea.lotes?.length) {
    const igual: LotesResultado = { lotes: null, info: null, etiqueta: linea.etiqueta || null, etiquetaCompleta: null, automatico };
    return { caja: { ...igual }, sueltas: { ...igual } };
  }
  const unidadesSueltas = Math.max(0, (linea.unidades || 0) - (unidadesCaja || 0));
  const { tomados, resto } = repartirLotes(linea.lotes, unidadesCaja);
  const sueltas = repartirLotes(resto, unidadesSueltas).tomados;
  const parte = (lotes: VentaItemLoteInput[] | null, unidades: number): LotesResultado => lotes
    ? lotesDeLineaConTextos(lotes, linea.info || null, unidades, automatico)
    : { lotes: null, info: null, etiqueta: ETIQUETA_AUTOMATICO, etiquetaCompleta: null, automatico };
  return { caja: parte(tomados, unidadesCaja), sueltas: parte(sueltas, unidadesSueltas) };
}
