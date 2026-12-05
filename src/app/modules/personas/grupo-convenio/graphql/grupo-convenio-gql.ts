import { Injectable } from "@angular/core";
import { Mutation, Query } from "apollo-angular";
import {
  clienteGruposConvenioQuery,
  deleteGrupoConvenioMutation,
  gruposConvenioActivosQuery,
  gruposConvenioPageQuery,
  saveClienteGruposConvenioMutation,
  saveGrupoConvenioMutation,
} from "./graphql-query";

@Injectable({ providedIn: "root" })
export class GruposConvenioPageGQL extends Query<any> {
  document = gruposConvenioPageQuery;
}

@Injectable({ providedIn: "root" })
export class GruposConvenioActivosGQL extends Query<any> {
  document = gruposConvenioActivosQuery;
}

@Injectable({ providedIn: "root" })
export class SaveGrupoConvenioGQL extends Mutation<any> {
  document = saveGrupoConvenioMutation;
}

@Injectable({ providedIn: "root" })
export class DeleteGrupoConvenioGQL extends Mutation<any> {
  document = deleteGrupoConvenioMutation;
}

@Injectable({ providedIn: "root" })
export class ClienteGruposConvenioGQL extends Query<any> {
  document = clienteGruposConvenioQuery;
}

@Injectable({ providedIn: "root" })
export class SaveClienteGruposConvenioGQL extends Mutation<any> {
  document = saveClienteGruposConvenioMutation;
}
