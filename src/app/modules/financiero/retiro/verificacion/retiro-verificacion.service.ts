import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { GenericCrudService, PROPAGAR_ERROR_DE_RED } from '../../../../generics/generic-crud.service';
import { TIMEOUT_POR_DEFECTO_MS } from '../../../../shared/services/timeout-link';
import { PageInfo } from '../../../../app.component';
import {
  BorradorVerificacion, ConteoRetiroMonedaInput, EstadoCasoRetiro,
  RetiroCaso, RetiroVerificacion, claveBorrador, claveBorradorV1,
} from './retiro-verificacion.model';
import { VerificacionDeRetiroGQL } from './graphql/verificacionDeRetiro';
import { VerificarRetiroGQL } from './graphql/verificarRetiro';
import { AnularVerificacionRetiroGQL } from './graphql/anularVerificacionRetiro';
import { CorregirVerificacionRetiroGQL } from './graphql/corregirVerificacionRetiro';
import { RetiroCasosGQL } from './graphql/retiroCasos';
import { AsignarRetiroCasoGQL } from './graphql/asignarRetiroCaso';
import { ResolverRetiroCasoGQL } from './graphql/resolverRetiroCaso';
import { SoltarRetiroCasoGQL } from './graphql/soltarRetiroCaso';

@Injectable({ providedIn: 'root' })
export class RetiroVerificacionService {

  constructor(
    private genericService: GenericCrudService,
    private verificacionDeRetiroGQL: VerificacionDeRetiroGQL,
    private verificarRetiroGQL: VerificarRetiroGQL,
    private anularVerificacionGQL: AnularVerificacionRetiroGQL,
    private retiroCasosGQL: RetiroCasosGQL,
    private asignarCasoGQL: AsignarRetiroCasoGQL,
    private resolverCasoGQL: ResolverRetiroCasoGQL,
    private soltarCasoGQL: SoltarRetiroCasoGQL,
    private corregirVerificacionGQL: CorregirVerificacionRetiroGQL,
  ) {}

  onGetVerificacion(retiroId: number, sucursalId: number): Observable<RetiroVerificacion> {
    // null = el retiro no tiene verificación (legítimo). El error de red se propaga (#390).
    return this.genericService.onCustomQuery(this.verificacionDeRetiroGQL, { retiroId, sucursalId }, true,
      PROPAGAR_ERROR_DE_RED, undefined, { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true });
  }

  onVerificar(retiroId: number, sucursalId: number, cajaVirtualId: number,
              conteos: ConteoRetiroMonedaInput[], rapida: boolean,
              observacion: string): Observable<RetiroVerificacion> {
    return this.genericService.onSaveCustom(this.verificarRetiroGQL, {
      retiroId, sucursalId, cajaVirtualId, conteos, rapida,
      observacion: observacion ? observacion.toUpperCase() : null,
    });
  }

  onAnular(verificacionId: number, motivo?: string, opciones?: { avisarExito?: boolean }): Observable<RetiroVerificacion> {
    return this.genericService.onSaveCustom(this.anularVerificacionGQL, { verificacionId, motivo }, true, opciones);
  }

  /** Anula la verificación y verifica de nuevo en la misma caja, en una transacción. Devuelve la nueva. */
  onCorregir(verificacionId: number, conteos: ConteoRetiroMonedaInput[], rapida: boolean,
             observacion: string): Observable<RetiroVerificacion> {
    return this.genericService.onSaveCustom(this.corregirVerificacionGQL, {
      verificacionId, conteos, rapida,
      observacion: observacion ? observacion.toUpperCase() : null,
    }, true, { avisarExito: false });
  }

  onGetCasos(filtros: {
    estado?: EstadoCasoRetiro; sucursalId?: number; retiroId?: number;
    desde?: string; hasta?: string; soloMios?: boolean;
  }, page = 0, size = 20): Observable<PageInfo<RetiroCaso>> {
    return this.genericService.onCustomQuery(this.retiroCasosGQL, {
      estado: filtros?.estado || null,
      sucursalId: filtros?.sucursalId ?? null,
      retiroId: filtros?.retiroId ?? null,
      desde: filtros?.desde || null,
      hasta: filtros?.hasta || null,
      soloMios: filtros?.soloMios ? true : null,
      page, size,
    }, true, PROPAGAR_ERROR_DE_RED, undefined, { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true });
  }

  onAsignarCaso(casoId: number, usuarioId: number, opciones?: { avisarExito?: boolean }): Observable<RetiroCaso> {
    return this.genericService.onSaveCustom(this.asignarCasoGQL, { casoId, usuarioId }, true, opciones);
  }

  /** Devuelve el caso a ABIERTO: se tomó por error o no corresponde. */
  onSoltarCaso(casoId: number): Observable<RetiroCaso> {
    return this.genericService.onSaveCustom(this.soltarCasoGQL, { casoId });
  }

  onResolverCaso(casoId: number, datos: {
    veredicto: string; resolucion: string;
    responsablePersonaId?: number; reintegroRetiroId?: number; anularVerificacion?: boolean;
  }): Observable<RetiroCaso> {
    return this.genericService.onSaveCustom(this.resolverCasoGQL, {
      casoId,
      veredicto: datos.veredicto,
      resolucion: datos.resolucion ? datos.resolucion.toUpperCase() : null,
      responsablePersonaId: datos.responsablePersonaId ?? null,
      reintegroRetiroId: datos.reintegroRetiroId ?? null,
      anularVerificacion: datos.anularVerificacion ? true : null,
    });
  }

  // ── Borrador local ───────────────────────────────────────────────────────────────────
  //
  // Contar plata se interrumpe todo el tiempo. El borrador deja retomar sin volver a contar.
  // Vive en el navegador: es de esta máquina, no del retiro. Si se cuenta desde otra PC no
  // está, y eso es aceptable — en el depósito hay una sola terminal de tesorería.

  leerBorrador(retiroId: number, sucursalId: number): BorradorVerificacion {
    try {
      const raw = localStorage.getItem(claveBorrador(retiroId, sucursalId))
        ?? localStorage.getItem(claveBorradorV1(retiroId, sucursalId));
      return raw ? JSON.parse(raw) as BorradorVerificacion : null;
    } catch {
      return null;
    }
  }

  guardarBorrador(retiroId: number, sucursalId: number, borrador: BorradorVerificacion) {
    try {
      localStorage.setItem(claveBorrador(retiroId, sucursalId), JSON.stringify(borrador));
    } catch {
      // Cuota llena o modo privado: el conteo sigue usable en memoria, solo no se retoma.
    }
  }

  /** Se borra al confirmar: el conteo ya quedó en el backend y el borrador solo confundiría. */
  borrarBorrador(retiroId: number, sucursalId: number) {
    try {
      localStorage.removeItem(claveBorrador(retiroId, sucursalId));
      localStorage.removeItem(claveBorradorV1(retiroId, sucursalId));
    } catch { /* nada que hacer */ }
  }

  hayBorrador(retiroId: number, sucursalId: number): boolean {
    const b = this.leerBorrador(retiroId, sucursalId);
    if (!b) return false;
    // Empezado = algún billete contado o algún monto cargado (un 0 tipeado también: el sobre llegó vacío).
    const hayBilletes = Object.values(b.cantidades || {}).some(porMoneda =>
      Object.values(porMoneda || {}).some(c => c > 0));
    return hayBilletes || Object.values(b.montos || {}).some(m => m != null);
  }
}
