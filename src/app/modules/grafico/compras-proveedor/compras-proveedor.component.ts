import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  inject,
} from "@angular/core";
import { FormControl } from "@angular/forms";
import { EChartsOption } from "echarts";
import {
  BehaviorSubject,
  Observable,
  Subject,
  catchError,
  combineLatest,
  debounceTime,
  finalize,
  map,
  of,
  startWith,
  tap,
} from "rxjs";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { GraficoService } from "../grafico.service";
import { GraficoFiltroMoneda } from "../utils/grafico-filtro-moneda.helper";
import { Moneda } from "../../financiero/moneda/moneda.model";
import { MonedaService } from "../../financiero/moneda/moneda.service";
import { formatoMontoDeSalida } from "../../../shared/utils/moneda-salida-reporte";
import { SucursalService } from "../../empresarial/sucursal/sucursal.service";
import { Sucursal } from "../../empresarial/sucursal/sucursal.model";
import { VistaGraficoShell } from "../../../shared/models/grafico-vista.model";
import {
  GRAFICO_COLORES,
  formatoEjeCompacto,
  formatoMonedaPy,
  tituloGraficoCentrado,
} from "../../../shared/utils/grafico-echarts.theme";
import { MESES_GRAFICO } from "../../../shared/constants/grafico.constants";
import { GraficoFiltrosPeriodo } from "../utils/grafico-filtro-rango-fechas.helper";
import { GraficoFiltroSucursalesMulti } from "../utils/grafico-filtro-sucursales-multi.helper";
import { periodosDesdeFiltro } from "../utils/grafico-consulta-multi.helper";
import { PeriodoGraficoInput } from "../utils/grafico-periodo.model";
import { formatearTooltipGraficoPeriodo } from "../utils/grafico-tooltip-periodo.util";
import { switchMapSinCortar } from "../../../commons/core/utils/rxjsUtils";
import { CompraPorProveedor } from "./interfaces/compra-por-proveedor.model";
import {
  CompraProveedorDetalle,
  CompraProveedorProducto,
} from "./interfaces/compra-proveedor-detalle.model";

/** Una fila de las tablas de productos, con los textos ya formateados (el template no llama funciones). */
interface FilaProductoVista {
  descripcion: string;
  comprado: string;
  montoComprado: string;
  vendido: string;
  montoVendido: string;
  /** "3,2×" = vendido / comprado; "—" si no se compró en el mes. */
  rotacion: string;
  rotacionBaja: boolean;
  otros: string;
  tieneOtros: boolean;
}

interface IndicadorVista {
  etiqueta: string;
  valor: string;
  detalle?: string;
  /** sube (rojo: se compró más), baja (verde) o neutro */
  tendencia?: "sube" | "baja";
}

interface DetalleVista {
  titulo: string;
  indicadores: IndicadorVista[];
  avisoProductos: string;
  evolucion: EChartsOption;
  hayEvolucion: boolean;
  comprados: FilaProductoVista[];
  vendidos: FilaProductoVista[];
}

const LIMITES_TOP = [10, 15, 20, 30];

@UntilDestroy({ checkProperties: true })
@Component({
  selector: "compras-proveedor",
  templateUrl: "./compras-proveedor.component.html",
  styleUrls: ["./compras-proveedor.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: "compras-proveedor-host",
  },
})
export class ComprasProveedorComponent implements OnInit {
  private graficoService = inject(GraficoService);
  private sucursalService = inject(SucursalService);
  private cdr = inject(ChangeDetectorRef);

  readonly filtroSucursales = new GraficoFiltroSucursalesMulti();
  readonly filtroPeriodo = new GraficoFiltrosPeriodo();
  readonly filtroMoneda = new GraficoFiltroMoneda(inject(MonedaService));
  /** La de los datos que se ven: cambia recién cuando llega la consulta. */
  private monedaAplicada: Moneda | null = null;
  readonly limiteControl = new FormControl<number>(LIMITES_TOP[0]);
  /** Proveedor elegido en el buscador (objeto Proveedor) o null = todos. */
  readonly proveedorControl = new FormControl<{ id: number | string } | null>(null);
  readonly limites = LIMITES_TOP;

  sucursales$: Observable<Sucursal[]>;

  private datos: CompraPorProveedor[] = [];
  private proveedorSeleccionadoId: number | null = null;
  private mesDetalle: string | null = null;

  private readonly opcionesSubject = new BehaviorSubject<EChartsOption | null>(null);
  private readonly cargandoSubject = new BehaviorSubject<boolean>(false);
  private readonly hayDatosSubject = new BehaviorSubject<boolean>(false);
  private readonly filtrarSubject = new Subject<void>();

  private readonly detalleSubject = new BehaviorSubject<DetalleVista | null>(null);
  private readonly cargandoDetalleSubject = new BehaviorSubject<boolean>(false);
  private readonly pedirDetalleSubject = new Subject<void>();

  readonly vista$: Observable<VistaGraficoShell> = combineLatest([
    this.opcionesSubject,
    this.cargandoSubject,
    this.hayDatosSubject,
  ]).pipe(
    map(([opciones, cargando, hayDatos]) => ({
      opciones,
      hayDatos,
      cargando,
      datosListos: opciones !== null,
    }))
  );
  readonly cargando$ = this.cargandoSubject.asObservable();
  readonly detalle$ = this.detalleSubject.asObservable();
  readonly cargandoDetalle$ = this.cargandoDetalleSubject.asObservable();
  readonly hayDatos$ = this.hayDatosSubject.asObservable();

  ngOnInit(): void {
    this.sucursales$ = this.sucursalService
      .onGetAllSucursales(true)
      .pipe(catchError(() => of([] as Sucursal[])));
    this.configurarDataStream();
    this.configurarDetalleStream();
  }

  limpiarFiltros(): void {
    this.filtroSucursales.limpiar();
    this.filtroPeriodo.limpiar();
    this.filtroMoneda.limpiar();
    this.limiteControl.setValue(LIMITES_TOP[0]);
    this.proveedorControl.setValue(null);
    this.cerrarDetalle();
    this.filtrar();
    this.cdr.markForCheck();
  }

  filtrar(): void {
    this.filtrarSubject.next();
  }

  /** Clic en una barra: abre el detalle de ese proveedor. */
  onChartClick(evento: unknown): void {
    const indice = (evento as { dataIndex?: number } | null)?.dataIndex;
    const item = indice != null ? this.datosOrdenadosAsc()[indice] : null;
    if (!item) {
      return;
    }
    this.proveedorSeleccionadoId = Number(item.proveedorId);
    this.pedirDetalleSubject.next();
  }

  cerrarDetalle(): void {
    this.proveedorSeleccionadoId = null;
    this.detalleSubject.next(null);
  }

  private configurarDataStream(): void {
    this.filtrarSubject
      .pipe(
        startWith(void 0),
        debounceTime(300),
        tap(() => this.cargandoSubject.next(true)),
        switchMapSinCortar(() => {
          const periodos = periodosDesdeFiltro(this.filtroPeriodo);
          this.mesDetalle = mesParaDetalle(periodos);
          const moneda = this.filtroMoneda.moneda;
          return this.graficoService
            .obtenerComprasPorProveedorMulti(
              periodos,
              this.filtroSucursales.normalizarIds(),
              this.limiteControl.value ?? LIMITES_TOP[0],
              this.proveedorFiltroId(),
              moneda?.id
            )
            .pipe(
              tap(() => (this.monedaAplicada = moneda)),
              finalize(() => this.cargandoSubject.next(false))
            );
        }),
        untilDestroyed(this)
      )
      .subscribe((res) => {
        this.datos = res || [];
        this.configurarGrafico();
        // Con un proveedor en el filtro, su detalle se abre solo (si se le compró en el período).
        const filtrado = this.proveedorFiltroId();
        if (filtrado != null) {
          this.proveedorSeleccionadoId = this.datos.length ? filtrado : null;
          if (!this.datos.length) {
            this.detalleSubject.next(null);
          }
        }
        // Con otro filtro, el detalle abierto se recalcula para el mes y las sucursales nuevas.
        if (this.proveedorSeleccionadoId != null) {
          this.pedirDetalleSubject.next();
        }
      });
  }

  private configurarDetalleStream(): void {
    this.pedirDetalleSubject
      .pipe(
        tap(() => this.cargandoDetalleSubject.next(true)),
        switchMapSinCortar(() => {
          // La del gráfico en el que se hizo clic, no la que se esté eligiendo.
          const moneda = this.monedaAplicada;
          return this.graficoService
            .obtenerCompraProveedorDetalle(
              this.proveedorSeleccionadoId,
              this.mesDetalle,
              this.filtroSucursales.normalizarIds(),
              this.limiteControl.value ?? LIMITES_TOP[0],
              moneda?.id
            )
            .pipe(
              map((detalle) => (detalle ? construirDetalleVista(detalle, moneda) : null)),
              finalize(() => this.cargandoDetalleSubject.next(false))
            );
        }),
        untilDestroyed(this)
      )
      .subscribe((detalle) => {
        this.detalleSubject.next(detalle);
        this.cdr.markForCheck();
      });
  }

  private proveedorFiltroId(): number | null {
    const id = this.proveedorControl.value?.id;
    return id != null ? Number(id) : null;
  }

  private datosOrdenadosAsc(): CompraPorProveedor[] {
    // ECharts dibuja la categoría 0 abajo: de menor a mayor deja el proveedor principal arriba.
    return [...this.datos].sort((a, b) => a.total - b.total);
  }

  private configurarGrafico(): void {
    const hayDatos = this.datos.some((d) => d.total > 0);
    this.hayDatosSubject.next(hayDatos);
    this.opcionesSubject.next(
      opcionesComprasPorProveedor(
        this.datosOrdenadosAsc(),
        "Clic en un proveedor para ver su detalle",
        this.monedaAplicada
      )
    );
  }
}

/**
 * Barras horizontales de lo comprado a cada proveedor. Se exporta para la vista previa del
 * tablero de gráficos. Recibe los datos ya ordenados de menor a mayor.
 */
export function opcionesComprasPorProveedor(
  datosAsc: CompraPorProveedor[],
  subtitulo?: string,
  moneda: Moneda | null = null
): EChartsOption {
  return {
    title: tituloGraficoCentrado("Compras por Proveedor", subtitulo),
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter: (params: unknown) => {
        const fila = Array.isArray(params) ? params[0] : params;
        const item = datosAsc[(fila as { dataIndex: number })?.dataIndex];
        if (!item) {
          return "";
        }
        return formatearTooltipGraficoPeriodo({
          titulo: item.nombre,
          total: item.total,
          // Sin cantidad: el tooltip compartido la rotula como "ventas".
          desglosePeriodos: (item.desglosePeriodos ?? []).map((d) => ({
            etiqueta: d.etiqueta,
            total: d.total,
          })),
          formatearMonto: (valor) => monto(valor, moneda),
          lineasExtra: [
            `${formatoNumero(item.cantidadNotas)} ${item.cantidadNotas === 1 ? "factura recibida" : "facturas recibidas"}`,
            `Es el ${formatoPorcentaje(item.porcentaje)} de lo comprado a todos los proveedores`,
          ],
        });
      },
    },
    grid: { left: "3%", right: "12%", top: 70, bottom: 20, containLabel: true },
    xAxis: {
      type: "value",
      axisLabel: {
        color: GRAFICO_COLORES.textSecondary,
        formatter: (value: number) => formatoEjeCompacto(value),
      },
      splitLine: { lineStyle: { color: GRAFICO_COLORES.splitLine } },
    },
    yAxis: {
      type: "category",
      data: datosAsc.map((d) => truncar(d.nombre, 32)),
      axisLabel: { color: GRAFICO_COLORES.text, fontSize: 13 },
      axisTick: { alignWithLabel: true },
    },
    series: [
      {
        name: "Comprado",
        type: "bar",
        data: datosAsc.map((d) => d.total),
        cursor: "pointer",
        barWidth: "60%",
        itemStyle: { color: GRAFICO_COLORES.accent, borderRadius: [0, 4, 4, 0] },
        label: {
          show: true,
          position: "right",
          color: GRAFICO_COLORES.text,
          formatter: (p) => {
            const item = datosAsc[p.dataIndex];
            return `${formatoEjeCompacto(Number(p.value))} · ${formatoPorcentaje(item?.porcentaje)}`;
          },
        },
      },
    ],
  };
}

/**
 * Mes del detalle (yyyy-MM): el más reciente de los períodos filtrados, sin pasar del mes actual
 * (con un año entero elegido, el último período termina en diciembre).
 */
export function mesParaDetalle(periodos: PeriodoGraficoInput[], hoy = new Date()): string {
  const actual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  const fines = periodos.map((p) => (p.fin || p.inicio || "").slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m));
  if (!fines.length) {
    return actual;
  }
  const ultimo = fines.sort()[fines.length - 1];
  return ultimo > actual ? actual : ultimo;
}

export function construirDetalleVista(
  d: CompraProveedorDetalle,
  moneda: Moneda | null = null
): DetalleVista {
  const indicadores: IndicadorVista[] = [
    {
      etiqueta: "Comprado en el mes",
      valor: monto(d.total ?? 0, moneda),
      detalle: `en ${formatoNumero(d.cantidadNotas)} ${d.cantidadNotas === 1 ? "factura recibida" : "facturas recibidas"}`,
    },
    indicadorVariacion("Contra el mes anterior", d.variacionMesAnterior, d.totalMesAnterior, moneda),
    indicadorVariacion("Contra el mismo mes del año pasado", d.variacionAnioAnterior, d.totalMismoMesAnioAnterior, moneda),
    {
      etiqueta: "Participación",
      valor: formatoPorcentaje(d.participacion),
      detalle: `de ${monto(d.totalComprasMes ?? 0, moneda)} comprados a todos los proveedores`,
    },
    {
      etiqueta: "A crédito / contado",
      valor: `${formatoEjeCompacto(d.totalCredito ?? 0)} / ${formatoEjeCompacto(d.totalContado ?? 0)}`,
      detalle: d.total ? `${formatoPorcentaje(((d.totalCredito ?? 0) * 100) / d.total)} a crédito` : undefined,
    },
    {
      etiqueta: "Bonificaciones",
      valor: `${formatoNumero(d.itemsBonificados)} ítems`,
      detalle: `${formatoNumero(d.unidadesBonificadas)} unidades`,
    },
    {
      etiqueta: "Ítems rechazados",
      valor: formatoPorcentaje(d.porcentajeRechazo),
      detalle: `${formatoNumero(d.itemsRechazados)} de ${formatoNumero(d.itemsTotales)}`,
    },
    {
      etiqueta: "Devoluciones al proveedor",
      valor: formatoNumero(d.devoluciones),
      detalle: monto(d.montoDevoluciones ?? 0, moneda),
    },
  ];

  const evolucion = d.evolucion ?? [];
  return {
    titulo: `${d.nombre} · ${nombreMes(d.mes)}`,
    indicadores,
    avisoProductos:
      `Productos que se le compraron alguna vez a este proveedor: ${formatoNumero(d.productosDelProveedor)}. ` +
      "La venta es la de todo el mes, sin repartirla entre proveedores.",
    evolucion: opcionesEvolucion(evolucion, moneda),
    hayEvolucion: evolucion.some((e) => e.total > 0),
    comprados: (d.productosComprados ?? []).map((p) => filaProducto(p, moneda)),
    vendidos: (d.productosVendidos ?? []).map((p) => filaProducto(p, moneda)),
  };
}

function indicadorVariacion(
  etiqueta: string,
  variacion: number | null,
  anterior: number,
  moneda: Moneda | null
): IndicadorVista {
  if (variacion == null) {
    return { etiqueta, valor: "—", detalle: "Sin compras para comparar" };
  }
  const signo = variacion > 0 ? "▲" : variacion < 0 ? "▼" : "";
  return {
    etiqueta,
    valor: `${signo} ${formatoPorcentaje(Math.abs(variacion))}`.trim(),
    detalle: `antes ${monto(anterior ?? 0, moneda)}`,
    tendencia: variacion > 0 ? "sube" : variacion < 0 ? "baja" : undefined,
  };
}

function filaProducto(p: CompraProveedorProducto, moneda: Moneda | null): FilaProductoVista {
  const comprado = p.cantidadComprada ?? 0;
  const vendido = p.cantidadVendida ?? 0;
  const rotacion = comprado > 0 ? vendido / comprado : null;
  return {
    descripcion: p.descripcion,
    comprado: formatoNumero(comprado),
    montoComprado: monto(p.totalComprado ?? 0, moneda),
    vendido: formatoNumero(vendido),
    montoVendido: monto(p.totalVendido ?? 0, moneda),
    rotacion: rotacion == null ? "—" : `${rotacion.toLocaleString("es-PY", { maximumFractionDigits: 1 })}×`,
    // Se vendió menos de la mitad de lo que entró: posible sobrestock.
    rotacionBaja: rotacion != null && rotacion < 0.5,
    otros: p.otrosProveedores > 0 ? `+${p.otrosProveedores}` : "—",
    tieneOtros: p.otrosProveedores > 0,
  };
}

function opcionesEvolucion(
  evolucion: { etiqueta: string; total: number; cantidad?: number }[],
  moneda: Moneda | null
): EChartsOption {
  return {
    tooltip: {
      trigger: "axis",
      formatter: (params: unknown) => {
        const fila = Array.isArray(params) ? params[0] : params;
        const item = evolucion[(fila as { dataIndex: number })?.dataIndex];
        if (!item) {
          return "";
        }
        return `<strong>${nombreMes(item.etiqueta)}</strong><br/>${monto(item.total, moneda)}<br/>${formatoNumero(item.cantidad ?? 0)} facturas`;
      },
    },
    grid: { left: "3%", right: "3%", top: 20, bottom: 10, containLabel: true },
    xAxis: {
      type: "category",
      data: evolucion.map((e) => nombreMesCorto(e.etiqueta)),
      axisLabel: { color: GRAFICO_COLORES.textSecondary },
    },
    yAxis: {
      type: "value",
      axisLabel: {
        color: GRAFICO_COLORES.textSecondary,
        formatter: (v: number) => formatoEjeCompacto(v),
      },
      splitLine: { lineStyle: { color: GRAFICO_COLORES.splitLine } },
    },
    series: [
      {
        name: "Comprado",
        type: "bar",
        data: evolucion.map((e, i) => ({
          value: e.total,
          // El mes del detalle resaltado.
          itemStyle: {
            color: i === evolucion.length - 1 ? GRAFICO_COLORES.accent : GRAFICO_COLORES.accentLight,
            opacity: i === evolucion.length - 1 ? 1 : 0.55,
            borderRadius: [4, 4, 0, 0],
          },
        })),
        barWidth: "55%",
      },
    ],
  };
}

function nombreMes(mes: string): string {
  const [anho, numero] = (mes || "").split("-").map(Number);
  const nombre = MESES_GRAFICO.find((m) => m.valor === numero)?.nombre;
  return nombre ? `${nombre} ${anho}` : mes;
}

function nombreMesCorto(mes: string): string {
  const [anho, numero] = (mes || "").split("-").map(Number);
  const nombre = MESES_GRAFICO.find((m) => m.valor === numero)?.nombre;
  return nombre ? `${nombre.substring(0, 3)} ${String(anho).slice(2)}` : mes;
}

/** ₲ sin decimales, porque los montos salen de cantidades × precio × cotización; o la moneda de salida con los suyos. */
function monto(valor: number | null | undefined, moneda: Moneda | null): string {
  const numero = Number(valor ?? 0);
  return moneda ? formatoMontoDeSalida(moneda, numero) : formatoMonedaPy(Math.round(numero));
}

function formatoNumero(valor: number | null | undefined): string {
  return Number(valor ?? 0).toLocaleString("es-PY", { maximumFractionDigits: 2 });
}

function formatoPorcentaje(valor: number | null | undefined): string {
  return `${Number(valor ?? 0).toLocaleString("es-PY", { maximumFractionDigits: 1 })}%`;
}

function truncar(texto: string, maximo: number): string {
  if (!texto) {
    return "Sin nombre";
  }
  return texto.length <= maximo ? texto : `${texto.substring(0, maximo - 1)}…`;
}
