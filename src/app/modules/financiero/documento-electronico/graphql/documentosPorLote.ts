import { Query } from "apollo-angular";
import { documentosPorLoteQuery } from "./graphql-query";
import { DocumentoElectronico } from "../documento-electronico.model";
import { Injectable } from "@angular/core";

export interface Response {
  data: DocumentoElectronico[];
}

@Injectable({
  providedIn: 'root',
})
export class DocumentosPorLoteGQL extends Query<Response> {
  document = documentosPorLoteQuery;
}
