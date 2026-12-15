import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

/** Lo que hace falta del timbrado detalle para la serie: su punto de expedición y el establecimiento de su sucursal. */
export interface TimbradoDetalleSerie {
  puntoExpedicion?: string;
  sucursal?: { codigoEstablecimientoFactura?: string };
}

/** Nota de crédito o de remisión: PK compuesta (id, sucursalId) y el timbrado con el que se numeró. */
export interface NotaConTimbrado {
  id?: number;
  sucursalId?: number;
  timbradoDetalleId?: number;
}

/** Tres dígitos, o "001" si falta o no es numérico: la regla de SifenTimbradoHelper.codigoEstablecimiento. */
function tresDigitos(valor: string): string {
  const v = valor?.trim();
  return v && /^\d+$/.test(v) ? String(parseInt(v, 10)).padStart(3, '0') : '001';
}

/**
 * est-pexp-0000001, igual que el XML y el KuDE del central (KudeNota*Service.numeroFormateado): establecimiento
 * de la sucursal del timbrado y punto de expedición del timbrado. Sin timbrado, 001-001.
 */
export function numeroDocumentoSifen(timbradoDetalle: TimbradoDetalleSerie, numero: number): string {
  if (!numero) return '';
  return `${tresDigitos(timbradoDetalle?.sucursal?.codigoEstablecimientoFactura)}-`
    + `${tresDigitos(timbradoDetalle?.puntoExpedicion)}-${String(numero).padStart(7, '0')}`;
}

/** Clave de una nota en los mapas de las listas: el id solo se repite entre sucursales. */
export function claveNota(nota: NotaConTimbrado): string {
  return `${nota?.sucursalId}-${nota?.id}`;
}

/**
 * Número con serie de cada nota de una página, con una consulta por timbrado distinto (no por nota). Si la
 * consulta de un timbrado falla, sus notas quedan solo con el número: mejor sin serie que con una inventada.
 */
export function numerosConSerie<T extends NotaConTimbrado>(
  notas: T[],
  numero: (nota: T) => number,
  serie: (timbradoDetalleId: number, sucursalId: number) => Observable<TimbradoDetalleSerie>
): Observable<{ [clave: string]: string }> {
  const claveTimbrado = (n: T) => `${n.sucursalId}-${n.timbradoDetalleId}`;
  const timbrados = new Map<string, T>();
  (notas ?? []).filter(n => n?.timbradoDetalleId != null).forEach(n => timbrados.set(claveTimbrado(n), n));
  const consultas = [...timbrados.entries()].map(([clave, n]) =>
    serie(n.timbradoDetalleId, n.sucursalId).pipe(
      map(td => [clave, td ?? null] as [string, TimbradoDetalleSerie]),
      // undefined = no se sabe (la consulta falló); null = el central no tiene ese timbrado.
      catchError(() => of([clave, undefined] as [string, TimbradoDetalleSerie]))
    ));
  return (consultas.length ? forkJoin(consultas) : of([] as [string, TimbradoDetalleSerie][])).pipe(
    map(respuestas => {
      const porTimbrado = new Map(respuestas);
      const numeros: { [clave: string]: string } = {};
      (notas ?? []).forEach(n => {
        const td = n.timbradoDetalleId != null ? porTimbrado.get(claveTimbrado(n)) : null;
        numeros[claveNota(n)] = td === undefined
          ? (numero(n) ? String(numero(n)).padStart(7, '0') : '')
          : numeroDocumentoSifen(td, numero(n));
      });
      return numeros;
    })
  );
}
