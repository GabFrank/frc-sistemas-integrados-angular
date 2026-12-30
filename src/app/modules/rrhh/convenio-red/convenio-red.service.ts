import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { GenericCrudService, LECTURA_ESTRICTA, PROPAGAR_ERROR_DE_RED } from '../../../generics/generic-crud.service';
import { TIMEOUT_POR_DEFECTO_MS } from '../../../shared/services/timeout-link';
import {
  DescuentoManualGQL, LimiteAsignarGQL, LimitesRedGQL, ReportePeriodoExcelGQL, ReportePeriodoGQL, VentaRedCorregirGQL,
  VentaRedNoDescontarGQL, VentaRedRechazarReclamoGQL, VentaRedReclamarGQL, VentaRedRetirarReclamoGQL, VentaRedVincularGQL, VentasRedGQL
} from './graphql/convenio-red-gql';
import { LimitesRed, ReportePeriodoLinea, RolVentaRed, VentaRed } from './convenio-red.model';

export interface FiltroVentasRed {
  rol: RolVentaRed;
  empresaParId?: number;
  estado?: string;
  periodo?: string;
  funcionarioId?: number;
  limite?: number;
  offset?: number;
}

/**
 * Red de convenios (#746) F4 v2: ventas a crédito entre empresas, venta por venta.
 * Los permisos los valida el central (RRHH GESTIONAR / CONVENIO ADMIN / tesorería); acá solo se llama.
 */
@Injectable({ providedIn: 'root' })
export class ConvenioRedService {
  constructor(
    private genericService: GenericCrudService,
    private ventasRedGQL: VentasRedGQL,
    private reportePeriodoGQL: ReportePeriodoGQL,
    private reportePeriodoExcelGQL: ReportePeriodoExcelGQL,
    private reclamarGQL: VentaRedReclamarGQL,
    private retirarReclamoGQL: VentaRedRetirarReclamoGQL,
    private noDescontarGQL: VentaRedNoDescontarGQL,
    private vincularGQL: VentaRedVincularGQL,
    private corregirGQL: VentaRedCorregirGQL,
    private rechazarReclamoGQL: VentaRedRechazarReclamoGQL,
    private descuentoManualGQL: DescuentoManualGQL,
    private limitesRedGQL: LimitesRedGQL,
    private limiteAsignarGQL: LimiteAsignarGQL
  ) { }

  /** Sin `limite` el central devuelve 100 (tope 500). Con `silencioso`, un error no abre aviso: lo maneja quien llama. */
  onGetVentas(filtro: FiltroVentasRed, silencioso = false): Observable<VentaRed[]> {
    return this.genericService.onCustomQuery(this.ventasRedGQL, filtro, true,
      silencioso ? PROPAGAR_ERROR_DE_RED : undefined, silencioso,
      { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: silencioso });
  }

  /** Crédito de los funcionarios adheridos en cada empresa de la red. Un error lo muestra la pantalla. */
  onGetLimites(): Observable<LimitesRed> {
    return this.genericService.onCustomQuery(this.limitesRedGQL, {}, true, LECTURA_ESTRICTA, true,
      { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true });
  }

  /** `limite` en guaraníes enteros. Reemplaza el crédito que el funcionario tiene en esa empresa. */
  onAsignarLimite(empresaParId: number, funcionarioId: number, limite: number): Observable<boolean> {
    return this.genericService.onSaveCustom<boolean>(this.limiteAsignarGQL,
      { empresaParId, funcionarioId, limite: String(limite) });
  }

  onGetReportePeriodo(empresaParId: number, periodo: string): Observable<ReportePeriodoLinea[]> {
    return this.genericService.onCustomQuery(this.reportePeriodoGQL, { empresaParId, periodo });
  }

  /** El Excel del período en base64 (xlsx), armado por el central. */
  onGetReportePeriodoExcel(empresaParId: number, periodo: string): Observable<string> {
    return this.genericService.onCustomQuery(this.reportePeriodoExcelGQL, { empresaParId, periodo });
  }

  onReclamar(uuid: string, motivo: string, nota?: string): Observable<VentaRed> {
    return this.genericService.onSaveCustom<VentaRed>(this.reclamarGQL, { uuid, motivo, nota: nota || null });
  }

  onRetirarReclamo(uuid: string): Observable<VentaRed> {
    return this.genericService.onSaveCustom<VentaRed>(this.retirarReclamoGQL, { uuid });
  }

  onNoDescontar(uuid: string, motivo: string): Observable<VentaRed> {
    return this.genericService.onSaveCustom<VentaRed>(this.noDescontarGQL, { uuid, motivo });
  }

  onVincular(uuid: string, funcionarioId: number): Observable<VentaRed> {
    return this.genericService.onSaveCustom<VentaRed>(this.vincularGQL, { uuid, funcionarioId });
  }

  /** `monto` va como texto exacto (sin decimales flotantes), igual que lo espera el central. */
  onCorregir(uuid: string, monto: string, motivo: string): Observable<VentaRed> {
    return this.genericService.onSaveCustom<VentaRed>(this.corregirGQL, { uuid, monto, motivo });
  }

  onRechazarReclamo(uuid: string, evidencia: string): Observable<VentaRed> {
    return this.genericService.onSaveCustom<VentaRed>(this.rechazarReclamoGQL, { uuid, evidencia });
  }

  /** Marca como descontadas a mano (planilla fuera del sistema) las ventas del período, salvo `excepciones` (uuids). */
  onDescuentoManual(empresaParId: number, periodo: string, excepciones: string[] = []): Observable<number> {
    return this.genericService.onSaveCustom<number>(this.descuentoManualGQL, { empresaParId, periodo, excepciones });
  }
}
