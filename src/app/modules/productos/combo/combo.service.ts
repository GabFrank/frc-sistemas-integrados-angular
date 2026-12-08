import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PageInfo } from '../../../app.component';
import { ContextoConsulta, GenericCrudService, QueryError } from '../../../generics/generic-crud.service';
import { TIMEOUT_CONSULTA_MOSTRADOR_MS } from '../../../generics/generic-crud.constantes';
import { TIMEOUT_POR_DEFECTO_MS } from '../../../shared/services/timeout-link';
import { ComboPorCodigoGQL, CombosGQL, ComboVentasGQL, DeleteComboGQL, SaveComboGQL } from './graphql/combo.gql';
import { Combo, ComboInput, ComboVentasSucursal } from './combo.model';
import { TicketEscposCentralGQL } from '../../../shared/services/impresion-pos/graphql/ticketEscposCentral';

/** El error de red y el del servidor llegan al llamador, que decide qué hacer (#390). */
const PROPAGAR_TODO: QueryError = {
  networkError: { propagate: true, show: false },
  graphError: { propagate: true, show: false },
};
const CONSULTA_LISTA: ContextoConsulta = { timeoutMs: TIMEOUT_POR_DEFECTO_MS, silenciarAvisoTimeout: true };
/** El cajero espera de pie; sin aviso propio: si falla, el buscador abre el diálogo de productos. */
const CONSULTA_PDV: ContextoConsulta = { timeoutMs: TIMEOUT_CONSULTA_MOSTRADOR_MS, silenciarAvisoTimeout: true, sinAviso: true };

/** El ABM va al central (la filial recibe las tablas por replicación); la búsqueda del PDV, a la filial. */
@Injectable({ providedIn: 'root' })
export class ComboService {
  constructor(
    private genericService: GenericCrudService,
    private combosGQL: CombosGQL,
    private saveGQL: SaveComboGQL,
    private deleteGQL: DeleteComboGQL,
    private porCodigoGQL: ComboPorCodigoGQL,
    private ticketGQL: TicketEscposCentralGQL,
    private ventasGQL: ComboVentasGQL
  ) {}

  /** Combos vendidos por sucursal entre inicio y fin (yyyy-MM-dd, incluidas). Errores al llamador. */
  onVentas(id: number, inicio: string, fin: string): Observable<ComboVentasSucursal[]> {
    return this.genericService.onCustomQuery(this.ventasGQL, { id, inicio, fin }, true, PROPAGAR_TODO, true, CONSULTA_LISTA);
  }

  onFiltrar(params: { texto?: string; activo?: boolean; page: number; size: number }): Observable<PageInfo<Combo>> {
    return this.genericService.onCustomQuery(this.combosGQL, params, true, PROPAGAR_TODO, true, CONSULTA_LISTA);
  }

  /** Ticket del combo en ESC/POS (base64) armado por el central; se imprime con ImpresionPosService.imprimir. */
  onTicket(id: number, local: string): Observable<string> {
    return this.genericService.onCustomQuery(this.ticketGQL, { tipo: 'COMBO', id, sucId: 0, local }, true, PROPAGAR_TODO, true, CONSULTA_LISTA);
  }

  onGuardar(input: ComboInput): Observable<Combo> {
    return this.genericService.onSaveCustom(this.saveGQL, { input }, true, { avisarExito: true });
  }

  /** `true` si se borró, `null` si no; si el usuario cancela la confirmación, completa sin emitir. */
  onBorrar(combo: Combo): Observable<boolean> {
    return this.genericService.onDelete(this.deleteGQL, combo.id, '¿Eliminar combo?', null, true, true,
      `¿Eliminar el combo ${combo.codigo} - ${combo.descripcion}?`);
  }

  /** null si no hay combo activo con ese código para esta sucursal. Errores al llamador, sin avisos. */
  onPorCodigo(texto: string): Observable<Combo> {
    return this.genericService.onCustomQuery(this.porCodigoGQL, { texto }, false, PROPAGAR_TODO, true, CONSULTA_PDV);
  }
}
