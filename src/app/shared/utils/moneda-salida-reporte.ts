import { Observable, of } from "rxjs";
import { catchError, map } from "rxjs/operators";
import { Moneda } from "../../modules/financiero/moneda/moneda.model";
import { MonedaService } from "../../modules/financiero/moneda/moneda.service";
import { formatoMonedaPy } from "./grafico-echarts.theme";

/**
 * Moneda de salida de los reportes de lucro (#745 del central): Gs (la de siempre) o US$. El central
 * convierte cada venta con su propia cotización; acá solo se elige la moneda y se formatean los montos.
 * `null` = guaraníes, el reporte de siempre.
 */

/**
 * Las monedas que se ofrecen además de Gs: el dólar, como pide la issue. `getAllMonedas` no trae el
 * código ISO, así que se reconoce por denominación o símbolo. Si la lectura falla, la lista queda
 * vacía y el reporte sigue en Gs.
 */
export function monedasDeSalida(monedaService: MonedaService): Observable<Moneda[]> {
  return monedaService.onGetAllEnSegundoPlano().pipe(
    map((monedas) => (monedas || []).filter(esDolar)),
    catchError(() => of([] as Moneda[]))
  );
}

function esDolar(m: Moneda): boolean {
  if (!m || m.principal || m.activo === false) return false;
  const denominacion = (m.denominacion || "").toUpperCase();
  const simbolo = (m.simbolo || "").toUpperCase();
  return denominacion.includes("DOLAR") || denominacion.includes("DÓLAR")
    || simbolo.includes("US$") || simbolo === "USD";
}

/** Decimales de los montos: 0 en Gs, los de la moneda (2 si no los tiene cargados) en otra. */
export function decimalesDeSalida(moneda: Moneda | null): number {
  if (!moneda) return 0;
  return moneda.decimales != null && moneda.decimales >= 0 ? moneda.decimales : 2;
}

/** Formato del DecimalPipe para los montos del reporte. */
export function formatoDeSalida(moneda: Moneda | null): string {
  const d = decimalesDeSalida(moneda);
  return `1.${d}-${d}`;
}

/** Lo que sigue al monto: «Gs.» como siempre, o el símbolo de la moneda. */
export function sufijoDeSalida(moneda: Moneda | null): string {
  if (!moneda) return "Gs.";
  return (moneda.simbolo || moneda.denominacion || "").trim();
}

/** Un monto de un gráfico con su moneda delante: «₲ 1.234» como siempre, o «US$ 1.234,56». */
export function formatoMontoDeSalida(moneda: Moneda | null, valor: number): string {
  if (!moneda) return formatoMonedaPy(valor);
  const d = decimalesDeSalida(moneda);
  const monto = Number(valor).toLocaleString("es-PY", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
  return `${sufijoDeSalida(moneda)} ${monto}`;
}

/**
 * Un costo unitario de un gráfico: en Gs sin decimales, como siempre; en otra moneda, los suyos y hasta 4,
 * que es como lo guarda el costeo (US$ 0,4014, no US$ 0,40).
 */
export function formatoCostoDeSalida(moneda: Moneda | null, valor: number): string {
  if (!moneda) return formatoMonedaPy(Math.round(valor));
  const d = decimalesDeSalida(moneda);
  const costo = Number(valor).toLocaleString("es-PY", {
    minimumFractionDigits: d,
    maximumFractionDigits: Math.max(d, 4),
  });
  return `${sufijoDeSalida(moneda)} ${costo}`;
}
