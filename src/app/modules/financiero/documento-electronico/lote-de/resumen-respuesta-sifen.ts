const MAX_RECORTE = 80;

/** Primer elemento con ese nombre local, sin importar el prefijo (ns2:, ns3:, ninguno). */
function primero(raiz: Document | Element, nombre: string): Element | undefined {
  return raiz.getElementsByTagNameNS('*', nombre)[0];
}

function hijoDirecto(padre: Element, nombre: string): string | undefined {
  return Array.from(padre.children).find(e => e.localName === nombre)?.textContent?.trim();
}

function recortar(texto: string): string {
  const plano = texto.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return plano.length > MAX_RECORTE ? plano.slice(0, MAX_RECORTE) + '…' : plano;
}

function unir(codigo?: string, mensaje?: string): string {
  return [codigo, mensaje].filter(Boolean).join(' · ');
}

/**
 * Resume en una línea la respuesta de SIFEN guardada en lote_de.respuesta_sifen:
 * consulta (rResEnviConsLoteDe) → código del lote y conteo por documento; envío (rResEnviLoteDe) → código y
 * mensaje; cualquier otra cosa → el texto recortado.
 */
export function resumirRespuestaSifen(xml: string | null | undefined): string {
  if (!xml?.trim()) return '-';
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (primero(doc, 'parsererror')) return recortar(xml);

  const consulta = primero(doc, 'rResEnviConsLoteDe');
  if (consulta) {
    const codigo = hijoDirecto(consulta, 'dCodResLot');
    const estados = Array.from(consulta.getElementsByTagNameNS('*', 'gResProcLote'))
      .map(g => hijoDirecto(g, 'dEstRes') ?? '');
    if (estados.length === 0) return unir(codigo, hijoDirecto(consulta, 'dMsgResLot'));
    // «Aprobado con observación» también es aprobado (SifenService lo pasa a APROBADO).
    const aprobados = estados.filter(e => e.startsWith('Aprobado')).length;
    const rechazados = estados.filter(e => e.startsWith('Rechazado')).length;
    const partes = [`${aprobados} ${aprobados === 1 ? 'aprobado' : 'aprobados'}`,
      `${rechazados} ${rechazados === 1 ? 'rechazado' : 'rechazados'}`];
    const otros = estados.length - aprobados - rechazados;
    if (otros > 0) partes.push(`${otros} sin resultado`);
    return unir(codigo, partes.join(', '));
  }

  const envio = primero(doc, 'rResEnviLoteDe');
  if (envio) return unir(hijoDirecto(envio, 'dCodRes'), hijoDirecto(envio, 'dMsgRes'));

  return recortar(xml);
}
