import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import { GenericCrudService } from "../../../generics/generic-crud.service";
import {
  ClienteGruposConvenioGQL,
  DeleteGrupoConvenioGQL,
  GruposConvenioActivosGQL,
  GruposConvenioPageGQL,
  SaveClienteGruposConvenioGQL,
  SaveGrupoConvenioGQL,
} from "./graphql/grupo-convenio-gql";
import { ClienteGrupoConvenio, GrupoConvenio, GrupoConvenioInput, GrupoConvenioPageResult } from "./grupo-convenio.model";

/** Grupos de convenio (#735). Todo va al central. */
@Injectable({ providedIn: "root" })
export class GrupoConvenioService {
  constructor(
    private genericService: GenericCrudService,
    private pageGQL: GruposConvenioPageGQL,
    private activosGQL: GruposConvenioActivosGQL,
    private saveGQL: SaveGrupoConvenioGQL,
    private deleteGQL: DeleteGrupoConvenioGQL,
    private saveClienteGruposGQL: SaveClienteGruposConvenioGQL,
    private clienteGruposGQL: ClienteGruposConvenioGQL
  ) {}

  /** Grupos del cliente, del central. */
  onGetDeCliente(clienteId: number): Observable<ClienteGrupoConvenio[]> {
    return this.genericService
      .onCustomQuery(this.clienteGruposGQL, { id: clienteId }, true, null, true)
      .pipe(map((res: any) => (res?.gruposConvenio ?? []).map((m: ClienteGrupoConvenio) => ({
        ...m,
        grupoConvenio: Object.assign(new GrupoConvenio(), m.grupoConvenio),
      }))));
  }

  /** activo: true = activos, false = inactivos, null = todos. */
  onSearch(texto: string | null, activo: boolean | null, page: number, size: number): Observable<GrupoConvenioPageResult> {
    return this.genericService
      .onCustomQuery(this.pageGQL, { texto: texto?.trim() || null, activo, page, size }, true, null, true)
      .pipe(map((res: GrupoConvenioPageResult) => ({
        getContent: (res?.getContent ?? []).map((g) => Object.assign(new GrupoConvenio(), g)),
        getTotalElements: res?.getTotalElements ?? 0,
      })));
  }

  /** Solo los activos, por nombre: para los selectores. */
  onGetActivos(): Observable<GrupoConvenio[]> {
    return this.genericService
      .onCustomQuery(this.activosGQL, {}, true, null, true)
      .pipe(map((res: GrupoConvenio[]) => (res ?? []).map((g) => Object.assign(new GrupoConvenio(), g))));
  }

  onSave(input: GrupoConvenioInput): Observable<GrupoConvenio> {
    return this.genericService.onSave(this.saveGQL, input, null, null, true, null, null, { avisarExito: false });
  }

  /** true = borrado; false = tenía clientes y quedó inactivo. */
  onDelete(id: number): Observable<boolean> {
    return this.genericService.onCustomMutation(this.deleteGQL, { id }, true);
  }

  onSaveClienteGrupos(clienteId: number, grupoIds: number[], principalId: number | null): Observable<ClienteGrupoConvenio[]> {
    return this.genericService.onCustomMutation(this.saveClienteGruposGQL, { clienteId, grupoIds, principalId }, true, true);
  }
}
