import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { finalize } from 'rxjs';
import { MainService } from '../../../../main.service';
import { ROLES } from '../../../personas/roles/roles.enum';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { ConvenioRedService } from '../convenio-red.service';
import {
  accionesVentaRed, AccionVentaRed, reemplazarVenta, ESTADOS_VENTA_RED, periodoAnterior, ReportePeriodoLinea, RolVentaRed, VentaRed
} from '../convenio-red.model';
import { ejecutarAccionVentaRed } from '../ejecutar-accion-venta-red';
import { reportePeriodoPdf } from '../reporte-periodo-pdf';
import { ReporteService } from '../../../reportes/reporte.service';
import { ReportesComponent } from '../../../reportes/reportes/reportes.component';
import { TabService } from '../../../../layouts/tab/tab.service';
import { Tab } from '../../../../layouts/tab/tab.model';

const PAGINA = 100;

/** Red de convenios (#746) F4 v2: ventas recibidas y emitidas, acciones y reporte del período. */
@UntilDestroy()
@Component({
  selector: 'app-list-convenio-red',
  templateUrl: './list-convenio-red.component.html',
  styleUrls: ['./list-convenio-red.component.scss'],
})
export class ListConvenioRedComponent implements OnInit {
  rol: RolVentaRed = 'EMPLEADORA';
  estados = ESTADOS_VENTA_RED;
  filtroEmpresaParId: number = null;
  filtroEstado: string = null;
  filtroPeriodo: string = null;
  /** Empresas vistas en las ventas cargadas (la lista de empresas par es solo para el administrador del convenio). */
  empresas: { id: number; nombre: string }[] = [];
  ventas = new MatTableDataSource<VentaRed>([]);
  columnas = ['fecha', 'empresa', 'funcionario', 'comprobante', 'monto', 'descontado', 'estado', 'acciones'];
  hayMas = false;
  cargando = false;
  error = '';

  // Reporte del período
  puedeReporte = false;
  puedeDescuentoManual = false;
  reporteEmpresaParId: number = null;
  reportePeriodo = periodoAnterior();
  reporte = new MatTableDataSource<ReportePeriodoLinea>([]);
  reporteColumnas = ['documento', 'nombre', 'descontado', 'reintegro', 'neto'];
  reporteCargado = false;
  registrandoDescuento = false;

  constructor(
    private service: ConvenioRedService,
    private dialog: MatDialog,
    private dialogos: DialogosService,
    private notificacion: NotificacionSnackbarService,
    private mainService: MainService,
    private reporteService: ReporteService,
    private tabService: TabService
  ) { }

  ngOnInit(): void {
    // Datos personales (documento): solo quien también puede leerlos en el central.
    this.puedeReporte = this.tieneRol([ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.CONVENIO_ADMIN]);
    // Los mismos roles que exige el central (ConvenioVentaGraphQL.ROLES_RRHH).
    this.puedeDescuentoManual = this.tieneRol([ROLES.RRHH_GESTIONAR, ROLES.CONVENIO_ADMIN]);
    this.buscar();
  }

  private tieneRol(roles: string[]): boolean {
    const r: string[] = this.mainService?.usuarioActual?.roles || [];
    return r.includes(ROLES.ADMIN) || roles.some(x => r.includes(x));
  }

  cambiarRol(rol: RolVentaRed): void {
    this.rol = rol;
    this.buscar();
  }

  buscar(): void {
    this.ventas.data = [];
    this.cargarPagina(0);
  }

  cargarMas(): void {
    this.cargarPagina(this.ventas.data.length);
  }

  private cargarPagina(offset: number): void {
    this.cargando = true;
    this.error = '';
    this.service.onGetVentas({
      rol: this.rol, empresaParId: this.filtroEmpresaParId, estado: this.filtroEstado,
      periodo: this.filtroPeriodo || null, limite: PAGINA, offset,
    }, true).pipe(finalize(() => this.cargando = false), untilDestroyed(this)).subscribe({
      next: (res) => {
        const lista = res || [];
        this.ventas.data = offset === 0 ? lista : [...this.ventas.data, ...lista];
        this.hayMas = lista.length === PAGINA;
        this.recordarEmpresas(lista);
      },
      error: (e) => this.error = 'No se pudo leer la red de convenios' + (e?.message ? ': ' + e.message : '.'),
    });
  }

  private recordarEmpresas(lista: VentaRed[]): void {
    for (const v of lista) {
      if (v.empresa_par_id != null && !this.empresas.some(e => e.id === v.empresa_par_id)) {
        this.empresas = [...this.empresas, { id: v.empresa_par_id, nombre: v.empresa }]
          .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
      }
    }
  }

  acciones(v: VentaRed): AccionVentaRed[] {
    return accionesVentaRed(v);
  }

  textoAccion(a: AccionVentaRed): string {
    return {
      RECLAMAR: 'Reclamar', RETIRAR_RECLAMO: 'Retirar reclamo', NO_DESCONTAR: 'No descontar al funcionario',
      VINCULAR: 'Asignar a un funcionario', CORREGIR: 'Corregir monto', RECHAZAR_RECLAMO: 'Rechazar reclamo',
    }[a];
  }

  hacer(accion: AccionVentaRed, venta: VentaRed): void {
    ejecutarAccionVentaRed(this.dialog, this.service, accion, venta)
      .pipe(untilDestroyed(this)).subscribe(nueva => {
        if (nueva == null) { return; }
        this.ventas.data = reemplazarVenta(this.ventas.data, nueva);
      });
  }

  // ------------------------------------------------------------ reporte del período

  private reporteValido(): boolean {
    if (this.reporteEmpresaParId == null || !/^\d{4}-\d{2}$/.test(this.reportePeriodo || '')) {
      this.notificacion.openWarn('Elegí la empresa y el período (aaaa-mm).');
      return false;
    }
    return true;
  }

  verReporte(): void {
    if (!this.reporteValido()) { return; }
    this.service.onGetReportePeriodo(this.reporteEmpresaParId, this.reportePeriodo)
      .pipe(untilDestroyed(this)).subscribe(res => {
        this.reporte.data = res || [];
        this.reporteCargado = res != null;
      });
  }

  get reporteTotal(): number {
    return this.reporte.data.reduce((a, l) => a + (+l.neto || 0), 0);
  }

  private nombreEmpresa(id: number): string {
    return this.empresas.find(e => e.id === id)?.nombre || '';
  }

  private nombreArchivo(ext: string): string {
    return `convenio-${this.nombreEmpresa(this.reporteEmpresaParId).replace(/[^\w-]+/g, '_')}-${this.reportePeriodo}.${ext}`;
  }

  descargarExcel(): void {
    this.service.onGetReportePeriodoExcel(this.reporteEmpresaParId, this.reportePeriodo)
      .pipe(untilDestroyed(this)).subscribe(b64 => {
        if (!b64) { return; }
        const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        descargar(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
          this.nombreArchivo('xlsx'));
      });
  }

  /** Abre el PDF en el visor de reportes (desde ahí se descarga o se imprime), como los demás reportes del sistema. */
  verPdf(): void {
    const empresa = this.nombreEmpresa(this.reporteEmpresaParId);
    const doc = reportePeriodoPdf(empresa, this.reportePeriodo, this.reporte.data);
    const base64 = doc.output('datauristring').split(',')[1];
    this.reporteService.onAdd(`Red de convenios - ${empresa} - ${this.reportePeriodo}`, base64);
    this.tabService.addTab(new Tab(ReportesComponent, 'Reportes', null, ListConvenioRedComponent));
  }

  /** Una sola vez: el botón queda bloqueado mientras se envía y el central no vuelve a marcar lo ya marcado. */
  registrarDescuentoManual(): void {
    if (this.registrandoDescuento || !this.reporteValido()) { return; }
    this.dialogos.confirm('Registrar descuento manual',
      `¿Confirmás que las compras de ${this.reportePeriodo} en ${this.nombreEmpresa(this.reporteEmpresaParId)} ` +
      'ya se descontaron en la planilla de sueldos? Quedan marcadas como descontadas. ' +
      'ATENCIÓN: no se puede deshacer desde el sistema; si fue un error, avisá al administrador del convenio.')
      .pipe(untilDestroyed(this)).subscribe(ok => {
        if (!ok) { return; }
        this.registrandoDescuento = true;
        this.service.onDescuentoManual(this.reporteEmpresaParId, this.reportePeriodo)
          .pipe(finalize(() => this.registrandoDescuento = false), untilDestroyed(this))
          .subscribe(n => {
            if (n != null) {
              this.notificacion.openSucess(`Descuento manual registrado: ${n} compra(s).`);
              this.verReporte();
            }
          });
      });
  }
}

function descargar(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
