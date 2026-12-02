import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ContextoConsulta, GenericCrudService, QueryError } from '../../../generics/generic-crud.service';
import { TIMEOUT_CONSULTA_DE_FONDO_MS } from '../../../generics/generic-crud.constantes';
import { ClientesDePrecioGQL, QuitarClienteDePrecioGQL, ReservarPrecioParaClientesGQL } from './graphql/precio-cliente.gql';
import { PrecioCliente } from './precio-cliente.model';

/** El error de red y el del servidor llegan al diálogo, que avisa: sin esto un error parecería «sin clientes». */
const LECTURA: QueryError = {
  networkError: { propagate: true, show: false },
  graphError: { propagate: true, show: false },
};
const CONSULTA_DIALOGO: ContextoConsulta = { timeoutMs: TIMEOUT_CONSULTA_DE_FONDO_MS, silenciarAvisoTimeout: true };

/** Todo va al central (servidor = true): la filial solo lee la tabla por replicación. */
@Injectable({ providedIn: 'root' })
export class PrecioClienteService {
  constructor(
    private genericService: GenericCrudService,
    private clientesGQL: ClientesDePrecioGQL,
    private reservarGQL: ReservarPrecioParaClientesGQL,
    private quitarGQL: QuitarClienteDePrecioGQL
  ) {}

  onGetClientes(precioId: number): Observable<PrecioCliente[]> {
    return this.genericService.onCustomQuery(this.clientesGQL, { precioId: Number(precioId) }, true,
      LECTURA, true, CONSULTA_DIALOGO);
  }

  onReservar(precioId: number, clienteIds: number[]): Observable<PrecioCliente[]> {
    return this.genericService.onSaveCustom(this.reservarGQL,
      { precioId: Number(precioId), clienteIds: clienteIds.map(Number) }, true, { avisarExito: true });
  }

  onQuitar(id: number): Observable<PrecioCliente> {
    return this.genericService.onSaveCustom(this.quitarGQL, { id: Number(id) }, true, { avisarExito: true });
  }
}
