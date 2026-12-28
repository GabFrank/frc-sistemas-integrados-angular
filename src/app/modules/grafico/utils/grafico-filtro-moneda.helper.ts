import { FormControl } from "@angular/forms";
import { Observable, shareReplay } from "rxjs";
import { Moneda } from "../../financiero/moneda/moneda.model";
import { MonedaService } from "../../financiero/moneda/moneda.service";
import { monedasDeSalida } from "../../../shared/utils/moneda-salida-reporte";

/**
 * Selector de moneda de salida de los gráficos (#807 del central), con la misma regla que los reportes de
 * lucro: `null` = guaraníes, el gráfico de siempre.
 */
export class GraficoFiltroMoneda {
  readonly control = new FormControl<Moneda | null>(null);
  /** Las que se ofrecen además de Gs. */
  readonly monedas$: Observable<Moneda[]>;

  constructor(monedaService: MonedaService) {
    this.monedas$ = monedasDeSalida(monedaService).pipe(
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

  get moneda(): Moneda | null {
    return this.control.value;
  }

  limpiar(): void {
    this.control.setValue(null);
  }
}
