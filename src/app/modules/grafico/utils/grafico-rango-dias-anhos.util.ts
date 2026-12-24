import { RangoFechaPeriodo } from "../../../commons/core/utils/dateUtils";

/**
 * Rango de días con varios años seleccionados.
 *
 * - Si el rango cae dentro de un mismo año (ej. 17/12 – 21/12), se repite en cada año
 *   seleccionado: 17/12/2025 – 21/12/2025, 17/12/2026 – 21/12/2026. Así se comparan los
 *   mismos días de cada año.
 * - Si el rango cruza el fin de año (ej. 01/06/2025 – 21/12/2026), se parte por año y se
 *   quedan solo los años seleccionados: 01/06/2025 – 31/12/2025 y 01/01/2026 – 21/12/2026.
 * - Con un solo año, el rango va tal cual.
 *
 * Fechas en formato `yyyy-MM-dd HH:mm:ss`.
 */
export function rangosDiasPorAnho(
  rango: RangoFechaPeriodo,
  anhos: number[]
): RangoFechaPeriodo[] {
  const anhoInicio = anhoDeFecha(rango.inicio);
  const anhoFin = anhoDeFecha(rango.fin);
  if (anhos.length <= 1 || anhoInicio == null || anhoFin == null) {
    return [rango];
  }

  if (anhoInicio === anhoFin) {
    return anhos.map((anho) => ({
      inicio: trasladarAnho(rango.inicio, anho),
      fin: trasladarAnho(rango.fin, anho),
    }));
  }

  const partes: RangoFechaPeriodo[] = [];
  for (let anho = anhoInicio; anho <= anhoFin; anho++) {
    if (!anhos.includes(anho)) {
      continue;
    }
    partes.push({
      inicio: anho === anhoInicio ? rango.inicio : `${anho}-01-01 00:00:00`,
      fin: anho === anhoFin ? rango.fin : `${anho}-12-31 23:59:59`,
    });
  }
  return partes.length ? partes : [rango];
}

function anhoDeFecha(fecha: string): number | null {
  const match = /^(\d{4})-/.exec(fecha ?? "");
  return match ? Number(match[1]) : null;
}

/** Cambia el año de `yyyy-MM-dd ...`; el 29/02 pasa a 28/02 en años no bisiestos. */
function trasladarAnho(fecha: string, anho: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})(.*)$/.exec(fecha);
  if (!match) {
    return fecha;
  }
  const mes = Number(match[2]);
  const ultimoDiaMes = new Date(anho, mes, 0).getDate();
  const dia = Math.min(Number(match[3]), ultimoDiaMes);
  return `${anho}-${match[2]}-${String(dia).padStart(2, "0")}${match[4]}`;
}
