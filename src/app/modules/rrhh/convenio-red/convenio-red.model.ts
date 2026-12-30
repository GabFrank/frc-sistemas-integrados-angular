/** Red de convenios (#746) F4 v2. Campos tal cual los devuelve el central (convenio-venta.graphqls). */
export type RolVentaRed = 'EMPLEADORA' | 'VENDEDORA';

export interface VentaRed {
  uuid: string;
  rol: RolVentaRed;
  empresa: string;
  empresa_par_id: number;
  funcionario_id: number;
  nombre: string;
  documento: string;
  fecha: string;
  periodo: string;
  fuera_termino: boolean;
  monto: string;
  monto_original: string;
  descontado: string;
  estado: string;
  motivo: string;
  nota: string;
  evidencia: string;
  numero_comprobante: string;
  sucursal_id: number;
  version: number;
}

export interface ReportePeriodoLinea {
  funcionario_id: number;
  documento: string;
  nombre: string;
  descontado: string;
  reintegro: string;
  neto: string;
}

/** Crédito de un funcionario propio en una empresa de la red. Los montos vienen como texto; null = no se sabe. */
export interface LimiteRed {
  empresa_par_id: number;
  empresa: string;
  funcionario_id: number;
  nombre: string;
  documento: string;
  limite_asignado: string;
  credito_actual: string;
  pendiente: string;
  estado_vinculo: string;
  envio: string;
}

export interface LimitesRed {
  /** Empresas que no contestaron; null si contestaron todas. */
  aviso: string;
  filas: LimiteRed[];
}

/** El crédito para mostrar: el que informa la otra empresa y, si no contestó, el que se le asignó desde acá. */
export function creditoVisible(l: LimiteRed): number {
  const v = l?.credito_actual ?? l?.limite_asignado;
  return v == null ? null : +v;
}

/** Aviso corto de la fila; null si no hay nada que avisar. */
export function avisoLimite(l: LimiteRed): string {
  switch (l.estado_vinculo) {
    case 'SIN_VINCULO': return 'Todavía no está registrado allá';
    case 'A_REVISAR': return 'La otra empresa lo tiene que revisar';
    case 'BAJA': return 'Dado de baja allá';
    case 'SUSPENDIDO': return 'Suspendido allá';
  }
  if (l.envio === 'PENDIENTE' || l.envio === 'ENVIANDO') { return 'Cambio en camino'; }
  return l.envio === 'ERROR' ? 'El cambio no se pudo enviar' : null;
}

export function filtrarLimites(filas: LimiteRed[], texto: string, empresaParId: number): LimiteRed[] {
  const t = (texto || '').trim().toUpperCase();
  return (filas || []).filter(f => (empresaParId == null || f.empresa_par_id === empresaParId)
    && (!t || (f.nombre || '').toUpperCase().includes(t) || (f.documento || '').includes(t)));
}

export const ESTADOS_VENTA_RED = ['VIGENTE', 'EN_RECLAMO', 'NO_DESCONTAR', 'PENDIENTE_VINCULO', 'ANULADA'];

export const MOTIVOS_RECLAMO: { valor: string; texto: string }[] = [
  { valor: 'NO_RECONOCIDA', texto: 'El funcionario no reconoce la compra' },
  { valor: 'MONTO', texto: 'El monto no es correcto' },
  { valor: 'NO_ES_FUNCIONARIO', texto: 'No es funcionario de esta empresa' },
];

export type AccionVentaRed = 'RECLAMAR' | 'RETIRAR_RECLAMO' | 'NO_DESCONTAR' | 'VINCULAR' | 'CORREGIR' | 'RECHAZAR_RECLAMO';

/** Lo que se puede hacer con una venta según quién la mira y en qué estado está (el central lo vuelve a validar). */
export function accionesVentaRed(v: Pick<VentaRed, 'rol' | 'estado'> & Partial<Pick<VentaRed, 'descontado'>>): AccionVentaRed[] {
  if (v == null) { return []; }
  if (v.rol === 'EMPLEADORA') {
    switch (v.estado) {
      // Ya descontada (aunque sea en parte), el central no acepta «no descontar».
      case 'VIGENTE': return (+v.descontado || 0) > 0 ? ['RECLAMAR'] : ['RECLAMAR', 'NO_DESCONTAR'];
      case 'EN_RECLAMO': return ['RETIRAR_RECLAMO'];
      case 'PENDIENTE_VINCULO': return ['VINCULAR', 'RECLAMAR'];
      default: return [];
    }
  }
  switch (v.estado) {
    case 'VIGENTE': return ['CORREGIR'];
    case 'EN_RECLAMO': return ['CORREGIR', 'RECHAZAR_RECLAMO'];
    default: return [];
  }
}

/** Una fila de la lista de convenios del legajo: compra propia o compra en otra empresa de la red. */
export interface FilaCreditoConvenio {
  origen: 'PROPIA' | 'RED';
  empresa: string;
  fecha: string;
  referencia: string;
  total: number;
  saldo: number;
  cuotas: number;
  estado: string;
  fueraTermino: boolean;
  venta?: VentaRed;
}

export const EMPRESA_PROPIA = 'Propia';

/** Une las compras propias con las de la red, ordenadas por fecha (más nuevas primero). Sin duplicados por uuid. */
export function unirCreditosConvenio(propias: any[], red: VentaRed[]): FilaCreditoConvenio[] {
  const filas: FilaCreditoConvenio[] = (propias || []).map(vc => ({
    origen: 'PROPIA' as const,
    empresa: EMPRESA_PROPIA,
    fecha: vc.creadoEn,
    referencia: vc.venta?.id != null ? '#' + vc.venta.id : '',
    total: +vc.valorTotal || 0,
    saldo: +vc.saldoTotal || 0,
    cuotas: vc.cantidadCuotas,
    estado: vc.estado,
    fueraTermino: false,
  }));
  const vistos = new Set<string>();
  for (const v of red || []) {
    if (v == null || vistos.has(v.uuid)) { continue; }
    vistos.add(v.uuid);
    const monto = +v.monto || 0;
    filas.push({
      origen: 'RED',
      empresa: v.empresa,
      fecha: v.fecha,
      referencia: v.numero_comprobante ? '#' + v.numero_comprobante : '',
      total: monto,
      saldo: v.estado === 'ANULADA' || v.estado === 'NO_DESCONTAR' ? 0 : Math.max(monto - (+v.descontado || 0), 0),
      cuotas: null,
      estado: v.estado,
      fueraTermino: !!v.fuera_termino,
      venta: v,
    });
  }
  return filas.sort((a, b) => fechaMs(b.fecha) - fechaMs(a.fecha));
}

export function empresasDe(filas: FilaCreditoConvenio[]): string[] {
  const otras = Array.from(new Set(filas.filter(f => f.origen === 'RED').map(f => f.empresa))).sort();
  return filas.some(f => f.origen === 'PROPIA') ? [EMPRESA_PROPIA, ...otras] : otras;
}

/** `empresa` null o vacía = todas. */
export function filtrarPorEmpresa(filas: FilaCreditoConvenio[], empresa: string): FilaCreditoConvenio[] {
  return empresa ? filas.filter(f => f.empresa === empresa) : filas;
}

function fechaMs(f: string): number {
  const t = f ? new Date(f).getTime() : NaN;
  return isNaN(t) ? 0 : t;
}

/** Período del mes anterior (aaaa-mm), el que normalmente se reporta. */
export function periodoAnterior(hoy = new Date()): string {
  const d = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

/** La respuesta de una acción no trae lo descontado (es un cálculo del listado): se conserva el que ya se veía. */
export function reemplazarVenta(lista: VentaRed[], nueva: VentaRed): VentaRed[] {
  return (lista || []).map(v => v.uuid === nueva.uuid
    ? { ...v, ...nueva, empresa: nueva.empresa ?? v.empresa, descontado: nueva.descontado ?? v.descontado } : v);
}
