import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { Cheque } from '../cheque.model';
import { chequeEnNumeroQuery } from './graphql-query';

export interface Response {
  data: Cheque | null;
}

@Injectable({
  providedIn: 'root',
})
export class GetChequeEnNumeroGQL extends Query<Response> {
  document = chequeEnNumeroQuery;
}
