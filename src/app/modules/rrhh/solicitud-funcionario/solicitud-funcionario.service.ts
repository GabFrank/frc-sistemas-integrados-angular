import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { GenericCrudService } from '../../../generics/generic-crud.service';
import { ResponderSolicitudFuncionarioGQL } from './graphql/ResponderSolicitudFuncionario';
import { SolicitudesFuncionarioGQL } from './graphql/SolicitudesFuncionario';

/** Pedidos que los funcionarios cargan desde la app. Todo va al central. */
@Injectable({ providedIn: 'root' })
export class SolicitudFuncionarioService {
  constructor(
    private genericService: GenericCrudService,
    private solicitudesGQL: SolicitudesFuncionarioGQL,
    private responderGQL: ResponderSolicitudFuncionarioGQL,
  ) { }

  /** `estado` y `tipo` nulos: todos. */
  onGetPage(estado: string | null, tipo: string | null, page: number, size: number): Observable<any> {
    return this.genericService.onCustomQuery(this.solicitudesGQL, { estado, tipo, page, size }, true);
  }

  onResponder(id: number, aprobar: boolean, respuesta: string): Observable<any> {
    return this.genericService.onCustomMutation(this.responderGQL, { id, aprobar, respuesta }, true);
  }
}
