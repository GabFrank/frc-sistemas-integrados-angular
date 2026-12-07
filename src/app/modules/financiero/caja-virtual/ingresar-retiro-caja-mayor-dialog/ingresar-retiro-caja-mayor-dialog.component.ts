import { Component, Inject, OnInit } from '@angular/core';
import { MainService } from '../../../../main.service';
import { operaAcotadoCaja } from '../rol-tesoreria-caja';
import { FormControl } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { forkJoin, of } from 'rxjs';
import { PaginacionLista } from '../../../../shared/components/paginacion/paginacion-lista';
import { catchError, map, switchMap } from 'rxjs/operators';
import { CajaVirtual, ordenarSucursales, parseListaJson } from '../caja-virtual.model';
import { CajaVirtualService } from '../caja-virtual.service';
import { CajaSinRetiro, Retiro, formatMontosRetiro, nombreCajaSinRetiro, PREGUNTA_RETIROS_DE_LA_CAJA,
  textoCajaSinRetiroIngresada, textoRetiroIngresado } from '../../retiro/retiro.model';
import { IngresarCajaSinRetiroDialogComponent, IngresarCajaSinRetiroDialogData } from '../ingresar-caja-sin-retiro-dialog/ingresar-caja-sin-retiro-dialog.component';
import { RetiroService } from '../../retiro/retiro.service';
import { Sucursal } from '../../../empresarial/sucursal/sucursal.model';
import { SucursalService } from '../../../empresarial/sucursal/sucursal.service';
import { NotificacionSnackbarService, NotificacionColor } from '../../../../notificacion-snackbar.service';
import { dateToString } from '../../../../commons/core/utils/dateUtils';
import { RetiroVerificacionService } from '../../retiro/verificacion/retiro-verificacion.service';
import { VerificarRetiroDialogComponent, VerificarRetiroDialogData, VerificarRetiroDialogResultado } from '../../retiro/verificacion/verificar-retiro-dialog/verificar-retiro-dialog.component';
import { MatDialog } from '@angular/material/dialog';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';

export interface IngresarRetiroCajaMayorDialogData {
  cajaVirtual: CajaVirtual;
  /**
   * Retiros ya resueltos por el carrito de escaneo. Cuando vienen, el diálogo arranca
   * mostrando exactamente esos y no el listado de flotantes: si el operador escaneó tres
   * papeles, tiene que ver esos tres, no una página donde quizá ni aparezcan.
   */
  preseleccion?: Retiro[];
}

// Fila de display: clon del retiro (Apollo congela los resultados) + campos derivados.
interface RetiroRow extends Retiro {
  _sel: boolean;
  _montos: string;
  /** PENDIENTE | EN_PROCESO | VERIFICADO. Lo que muestra el chip de la fila. */
  _estadoVerif: string;
  _chipLabel: string;
  _chipColor: string;
  _chipBg: string;
}

@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-ingresar-retiro-caja-mayor-dialog',
  templateUrl: './ingresar-retiro-caja-mayor-dialog.component.html',
  styleUrls: ['./ingresar-retiro-caja-mayor-dialog.component.scss']
})
export class IngresarRetiroCajaMayorDialogComponent implements OnInit {

  displayedColumns = ['estado', 'id', 'sucursal', 'cajaSalida', 'montos', 'responsable', 'creadoEn', 'acciones'];
  dataSource = new MatTableDataSource<RetiroRow>([]);

  sucursalControl = new FormControl(null);
  cajaControl = new FormControl(null);
  desdeControl = new FormControl(null);
  hastaControl = new FormControl(null);
  sucursalList: Sucursal[] = [];
  /** Rol acotado: solo se listan los retiros que la caja destino puede recibir, y no carga cajas sin retiro. */
  acotado = false;

  // Selección multi por clave `${id}_${sucursalId}`.
  seleccionados = new Map<string, RetiroRow>();
  /** Algún retiro del lote ya entró a la caja mayor (aunque otros fallaran). */
  private huboIngresos = false;

  /** Lo que dice el contador: el total de flotantes, o los escaneados en modo escaneo. */
  totalElements = 0;

  /** Retiros flotantes paginados en el central (#772): gana la última página pedida; si falla, vuelve a la anterior. */
  pag: PaginacionLista<RetiroRow> = new PaginacionLista<RetiroRow>({
    cargar: (page, size) => {
      const sucId = this.sucursalControl.value?.id ?? null;
      const cajaId = this.cajaControl.value ? Number(this.cajaControl.value) : null;
      const desde = this.desdeControl.value ? dateToString(this.desdeControl.value) : null;
      const hasta = this.hastaControl.value ? dateToString(this.hastaControl.value) : null;
      const destinoId = this.acotado ? this.data?.cajaVirtual?.id : undefined;
      // Sin retiros flotantes la página llega vacía, no null: null es un error y no «no hay retiros» (#390).
      return this.retiroService.onGetFlotantes(sucId, cajaId, desde, hasta, page, size, true, destinoId).pipe(
        map(res => res == null ? null : {
          getTotalElements: res.getTotalElements ?? 0,
          // Clonar cada fila (Apollo congela los resultados en dev) + campos de display.
          getContent: (res.getContent ?? []).map((r: Retiro) => {
            const row = { ...r } as RetiroRow;
            row._montos = formatMontosRetiro(r);
            row._sel = this.seleccionados.has(`${r.id}_${r.sucursalId}`);
            this.marcarEstadoVerificacion(row);
            return row;
          }),
        }),
        catchError(() => of(null))
      );
    },
    pageSize: 10,
    pageSizeOptions: [10, 20, 50],
    alCargar: (res) => {
      if (this.modoEscaneo) return;
      this.dataSource.data = res.getContent ?? [];
      this.totalElements = res.getTotalElements ?? 0;
    },
    alFallar: (filtroNuevo) => {
      if (filtroNuevo && !this.modoEscaneo) {
        this.dataSource.data = [];
        this.totalElements = 0;
      }
      this.notificacion.openWarn('No se pudieron cargar los retiros: intentá de nuevo.', 5);
    },
  });

  isSaving = false;

  /**
   * true cuando el diálogo se abrió desde el escáner. La tabla muestra lo escaneado; el
   * operador puede pasar al listado completo con "Ver todos los flotantes".
   */
  modoEscaneo = false;

  constructor(
    private dialogRef: MatDialogRef<IngresarRetiroCajaMayorDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: IngresarRetiroCajaMayorDialogData,
    private retiroService: RetiroService,
    private sucursalService: SucursalService,
    private notificacion: NotificacionSnackbarService,
    private verificacionService: RetiroVerificacionService,
    private dialog: MatDialog,
    private mainService: MainService,
    private cajaVirtualService: CajaVirtualService,
    private dialogosService: DialogosService,
  ) {}

  /** Orden de sucursales configurado en la caja (desk #653). Vacío = como llegan. */
  private sucursalesOrden: number[] = [];

  ngOnInit(): void {
    // Llega en paralelo con las listas: si es la última en llegar, reordena la que ya esté. Nunca falla.
    this.cajaVirtualService.onGetOrdenes(this.data?.cajaVirtual?.id).pipe(untilDestroyed(this)).subscribe(o => {
      this.sucursalesOrden = parseListaJson<any>(o.sucursalesOrden).map(x => Number(x));
      this.sucursalList = ordenarSucursales(this.sucursalList, this.sucursalesOrden);
    });
    if (operaAcotadoCaja(this.mainService)) {
      // El rol acotado ingresa a su caja solo los retiros de las sucursales que la caja cubre.
      this.acotado = true;
      this.fijarSucursales(this.data?.cajaVirtual?.sucursal ? [this.data.cajaVirtual.sucursal] : []);
      this.cajaVirtualService.onGetSucursalesDeCaja(this.data?.cajaVirtual?.id).pipe(untilDestroyed(this)).subscribe({
        next: c => {
          if (c == null) return;
          const todas = [c.sucursal, ...(c.sucursalesAdicionales || [])].filter(s => s != null);
          if (todas.length > 1) { this.fijarSucursales(todas); this.onFiltroChange(); }
        },
        // Sin la lista queda la sucursal de la caja: el central igual devuelve los de todas las que cubre.
        error: () => {}
      });
    } else {
      this.sucursalService.onGetAllSucursales(true).pipe(untilDestroyed(this)).subscribe(res => {
        if (res != null) this.sucursalList = ordenarSucursales(res.filter(s => s.id != 0), this.sucursalesOrden);
      });
    }
    if (this.data?.preseleccion?.length) {
      this.modoEscaneo = true;
      this.data.preseleccion.forEach(r => {
        const row = { ...r } as RetiroRow;
        row._montos = formatMontosRetiro(r);
        row._sel = true;
        this.seleccionados.set(`${r.id}_${r.sucursalId}`, row);
      });
      this.mostrarEscaneados();
      return;
    }
    this.cargar();
  }

  /** Pinta en la tabla solo lo que vino del escáner, ya tildado. */
  private mostrarEscaneados() {
    this.dataSource.data = Array.from(this.seleccionados.values());
    this.dataSource.data.forEach(r => this.marcarEstadoVerificacion(r));
    this.totalElements = this.dataSource.data.length;
    this.recomputarTotales();
  }

  /** Sale del modo escaneo sin perder lo ya seleccionado. */
  verTodosLosFlotantes() {
    this.modoEscaneo = false;
    this.cargar(true);
  }

  /** N° de caja con el que se hizo la última carga: salir del campo sin cambiarlo no recarga. */
  private cajaCargada: any = null;

  /**
   * Al salir del filtro de caja se recarga solo si cambió. Recargar siempre redibuja la tabla justo cuando
   * el usuario hace clic en «Procesar» (el clic es lo que saca el foco del campo) y ese clic se pierde.
   */
  onCajaBlur() {
    if ((this.cajaControl.value ?? null) !== (this.cajaCargada ?? null)) this.onFiltroChange();
  }

  /** Una sola sucursal: filtro fijo en ella. Varias: se elige entre ellas, y «Todas» son solo esas. */
  private fijarSucursales(sucursales: Sucursal[]) {
    this.sucursalList = ordenarSucursales(sucursales, this.sucursalesOrden);
    if (sucursales.length > 1) {
      this.sucursalControl.setValue(null, { emitEvent: false });
      this.sucursalControl.enable({ emitEvent: false });
    } else {
      this.sucursalControl.setValue(sucursales[0] || null, { emitEvent: false });
      this.sucursalControl.disable({ emitEvent: false });
    }
  }

  /** `filtroNuevo`: vuelve a la página 1; si no, repite la página a la vista (después de ingresar). */
  cargar(filtroNuevo = false) {
    this.cajaCargada = this.cajaControl.value;
    const sucId = this.sucursalControl.value?.id ?? null;
    const cajaId = this.cajaControl.value ? Number(this.cajaControl.value) : null;
    const destinoId = this.acotado ? this.data?.cajaVirtual?.id : undefined;
    this.cargarProcesados(cajaId, sucId, destinoId);
    if (filtroNuevo) this.pag.filtrar();
    else this.pag.recargar();
  }

  /** Cuántos retiros procesados se listan en el aviso; el resto va como «y N más». */
  static readonly AVISOS_VISIBLES = 5;
  /** «Caja #N (sucursal): retiro #X procesado en … por …», los primeros AVISOS_VISIBLES. */
  avisosProcesados: string[] = [];
  avisosProcesadosExtra = 0;
  /** Cajas buscadas que cerraron sin retiros y todavía no se ingresaron: llevan el botón «Ingresar montos». */
  cajasSinRetiro: (CajaSinRetiro & { _nombre: string })[] = [];
  /** Cajas buscadas ya ingresadas sin retiro: van en el aviso de procesados. */
  avisosSinRetiro: string[] = [];
  /** Caja y sucursal del último aviso pedido: al paginar no cambian y el aviso no se vuelve a pedir. */
  private claveProcesados: string = null;
  private procesadosId = 0;

  /**
   * Con N° Caja, avisa qué retiros de esa caja ya se procesaron: la tabla lista solo los flotantes y, sin
   * esto, una caja ya ingresada se ve igual que una sin retiros. Es una ayuda: si falla, no hay aviso.
   */
  private cargarProcesados(cajaId: number, sucId: number, destinoId: number) {
    const clave = `${cajaId}|${sucId}|${destinoId}`;
    if (clave === this.claveProcesados) return;
    this.claveProcesados = clave;
    // Se vacía antes de pedir: el aviso de la caja anterior no puede quedar sobre la tabla de la nueva.
    this.avisosProcesados = [];
    this.avisosProcesadosExtra = 0;
    this.cajasSinRetiro = [];
    this.avisosSinRetiro = [];
    const id = ++this.procesadosId;
    if (!Number.isFinite(cajaId)) return;
    // Una caja sin retiros no está en la tabla: sin esto no hay cómo ingresar su plata.
    // Un central sin la query falla y no aparece nada, igual que el aviso.
    this.retiroService.onGetCajasSinRetiro(cajaId, sucId, destinoId).pipe(untilDestroyed(this)).subscribe({
      next: lista => {
        if (id !== this.procesadosId || !lista?.length) return;
        this.cajasSinRetiro = lista.filter(c => !c.cajaVirtualNombre).map(c => ({ ...c, _nombre: nombreCajaSinRetiro(c) }));
        this.avisosSinRetiro = lista.filter(c => !!c.cajaVirtualNombre).map(textoCajaSinRetiroIngresada);
      },
      // La clave la maneja el aviso de procesados: soltarla acá repetiría las dos consultas en cada página.
      error: () => {},
    });
    this.retiroService.onGetIngresadosDeCaja(cajaId, sucId, destinoId).pipe(untilDestroyed(this)).subscribe({
      next: lista => {
        if (id !== this.procesadosId || !lista?.length) return;
        this.avisosProcesados = lista.slice(0, IngresarRetiroCajaMayorDialogComponent.AVISOS_VISIBLES).map(textoRetiroIngresado);
        this.avisosProcesadosExtra = Math.max(0, lista.length - IngresarRetiroCajaMayorDialogComponent.AVISOS_VISIBLES);
      },
      // Sin aviso, pero sin fijar la clave: un Enter con la misma caja lo vuelve a pedir.
      error: () => { if (id === this.procesadosId) this.claveProcesados = null; },
    });
  }

  /**
   * Estado de verificación de la fila.
   *
   * "En proceso" sale del borrador local: alguien empezó a contar este retiro en esta máquina
   * y lo dejó a medias. Es lo que evita que se cuente dos veces por olvido.
   */
  private marcarEstadoVerificacion(row: RetiroRow) {
    // Fondo tenue + texto y borde del color: con diez filas iguales, un fondo sólido
    // saturado es ruido. El acento se lo da el punto de color.
    if (row.movimientoCajaVirtualId != null) {
      row._estadoVerif = 'VERIFICADO';
      row._chipLabel = 'Verificado';
      row._chipColor = '#81c784';
      row._chipBg = 'rgba(102, 187, 106, 0.16)';
      return;
    }
    if (this.verificacionService.hayBorrador(row.id, row.sucursalId)) {
      row._estadoVerif = 'EN_PROCESO';
      row._chipLabel = 'En proceso';
      row._chipColor = '#ffb74d';
      row._chipBg = 'rgba(255, 167, 38, 0.18)';
      return;
    }
    row._estadoVerif = 'PENDIENTE';
    row._chipLabel = 'Pendiente';
    row._chipColor = '#b0bec5';
    row._chipBg = 'rgba(176, 190, 197, 0.14)';
  }

  /** Evita abrir dos verificaciones con un doble clic mientras se consulta la caja. */
  private abriendo = false;

  /**
   * Abre la verificación del retiro. Si su caja tiene otros pendientes, pregunta si se traen: con Sí
   * se verifican apilados, cada uno con su conteo. Es el único camino de ingreso.
   */
  onProcesar(row: RetiroRow) {
    if (this.abriendo) return;
    const cajaId = row.cajaSalida?.id;
    if (cajaId == null) {
      this.abrirVerificacion([row]);
      return;
    }
    this.abriendo = true;
    const destinoId = this.acotado ? this.data?.cajaVirtual?.id : undefined;
    this.retiroService.onGetPendientesDeCaja(row.sucursalId, cajaId, destinoId).pipe(
      // Sin la consulta se verifica el retiro solo, como antes: la pregunta es una ayuda, no un requisito.
      catchError(() => of([] as Retiro[])),
      switchMap(pendientes => {
        const otros = pendientes.filter(r => r.id !== row.id);
        if (!otros.length) return of([row] as Retiro[]);
        return this.dialogosService.confirm(
          'Retiros de la misma caja', PREGUNTA_RETIROS_DE_LA_CAJA,
          `La caja ${cajaId} tiene ${otros.length} retiro${otros.length === 1 ? '' : 's'} más sin ingresar.`,
          null, true, 'Sí, traerlos', 'No',
        ).pipe(map(res => res === true ? [row, ...otros] : [row] as Retiro[]));
      }),
      untilDestroyed(this),
    ).subscribe(retiros => {
      this.abriendo = false;
      this.abrirVerificacion(retiros);
    });
  }

  private abrirVerificacion(retiros: Retiro[]) {
    const data: VerificarRetiroDialogData = { retiros, cajaVirtual: this.data.cajaVirtual };
    // Más ancho que antes: la tabla de conteo pone todas las monedas de todos los retiros en filas.
    this.dialog.open(VerificarRetiroDialogComponent, {
      width: '80vw', height: '75vh', maxWidth: '96vw', disableClose: true, data,
    }).afterClosed().pipe(untilDestroyed(this)).subscribe((res: VerificarRetiroDialogResultado) => {
      const ingresados = res?.ingresados || [];
      const fuera = res?.fuera || [];
      // Los que ya no están pendientes dejan de estar seleccionados: «Ingresar» los mandaría de nuevo.
      [...ingresados, ...fuera].forEach(r => this.seleccionados.delete(`${r.id}_${r.sucursalId}`));
      if (ingresados.length || fuera.length) {
        this.huboIngresos = true;
        this.claveProcesados = null; // lo recién ingresado tiene que aparecer en el aviso
      }
      if (fuera.length) {
        this.notificacion.openWarn(`${fuera.length} retiro(s) ya no estaban pendientes: los ingresó otra PC, `
          + 'se cancelaron o entraron sin que llegara la respuesta. Revisalos en la caja mayor.', 8);
      }
      if (ingresados.length) {
        this.notificacion.notification$.next({
          texto: ingresados.length === 1
            ? `Retiro #${ingresados[0].id} verificado e ingresado`
            : `${ingresados.length} retiros verificados e ingresados`,
          color: NotificacionColor.success, duracion: 3,
        });
      }
      // Se recarga siempre, no solo al confirmar: cerrar a medias cambia el chip a "En proceso".
      if (this.modoEscaneo) {
        this.mostrarEscaneados();
      } else {
        this.recomputarTotales();
        this.cargar();
      }
    });
  }

  /** Abre la carga de montos de una caja cerrada sin retiros; al ingresarla, recarga el aviso. */
  onIngresarSinRetiro(caja: CajaSinRetiro) {
    if (this.acotado) return;
    const data: IngresarCajaSinRetiroDialogData = { cajaVirtual: this.data.cajaVirtual, caja };
    this.dialog.open(IngresarCajaSinRetiroDialogComponent, { width: '440px', disableClose: true, data })
      .afterClosed().pipe(untilDestroyed(this)).subscribe(res => {
        if (res !== true) return;
        this.huboIngresos = true;
        this.claveProcesados = null;
        this.cargar();
      });
  }

  onFiltroChange() {
    this.cargar(true);
  }

  limpiarFiltros() {
    // Con el filtro fijo en una sola sucursal no hay nada que limpiar.
    if (this.sucursalControl.enabled) this.sucursalControl.reset();
    this.cajaControl.reset();
    this.desdeControl.reset();
    this.hastaControl.reset();
    this.onFiltroChange();
  }

  cantidadSeleccionada = 0;
  totalGs = 0;
  totalRs = 0;
  totalDs = 0;

  toggle(row: RetiroRow) {
    const k = `${row.id}_${row.sucursalId}`;
    if (row._sel) this.seleccionados.set(k, row);
    else this.seleccionados.delete(k);
    this.recomputarTotales();
  }

  private recomputarTotales() {
    let gs = 0, rs = 0, ds = 0;
    this.seleccionados.forEach(r => {
      gs += r.retiroGs || 0;
      rs += r.retiroRs || 0;
      ds += r.retiroDs || 0;
    });
    this.cantidadSeleccionada = this.seleccionados.size;
    this.totalGs = gs;
    this.totalRs = rs;
    this.totalDs = ds;
  }

  onIngresar() {
    if (this.seleccionados.size === 0) return;
    const caja = this.data.cajaVirtual;
    const items = Array.from(this.seleccionados.values());

    this.isSaving = true;
    // Resultado por retiro: forkJoin cortaría en el primer error mientras las demás llamadas siguen
    // y pueden impactar la caja mayor. Sin saber cuáles entraron, reintentar podría ingresarlos dos
    // veces. Los motivos de cada error ya los muestra onSaveCustom.
    forkJoin(
      items.map(r => this.retiroService.onIngresarACajaMayor(r.id, r.sucursalId, caja.id, true, { avisarExito: false }).pipe(
        map(() => ({ ok: true, r })),
        catchError(() => of({ ok: false, r }))
      ))
    ).pipe(untilDestroyed(this)).subscribe(resultados => {
      this.isSaving = false;
      const ingresados = resultados.filter(x => x.ok);
      if (ingresados.length === items.length) {
        this.notificacion.openSucess(`${items.length} retiro(s) ingresado(s) a ${caja.nombre}`);
        this.dialogRef.close(true);
        return;
      }
      if (ingresados.length === 0) return;
      this.huboIngresos = true;
      ingresados.forEach(x => this.seleccionados.delete(`${x.r.id}_${x.r.sucursalId}`));
      this.notificacion.openWarn(
        `${ingresados.length} de ${items.length} retiros ingresados; ${items.length - ingresados.length} con error. Los que entraron ya no están seleccionados.`, 8);
      if (this.modoEscaneo) {
        this.mostrarEscaneados();
      } else {
        this.recomputarTotales();
        this.cargar();
      }
    });
  }

  onCancel() {
    // Si algún retiro ya entró, la caja mayor cambió aunque el lote no terminara: que se recargue.
    this.dialogRef.close(this.huboIngresos ? true : null);
  }
}
