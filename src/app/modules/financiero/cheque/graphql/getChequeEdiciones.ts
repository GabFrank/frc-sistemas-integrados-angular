import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { ChequeEdicion } from '../cheque.model';
import { chequeEdicionesQuery } from './graphql-query';

export interface Response {
  data: ChequeEdicion[];
}

@Injectable({
  providedIn: 'root',
})
export class GetChequeEdicionesGQL extends Query<Response> {
  document = chequeEdicionesQuery;
}
