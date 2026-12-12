import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { PageInfo } from '../../../../app.component';
import { Cheque } from '../cheque.model';
import { chequesDashboardPageQuery } from './graphql-query';

export interface Response {
  data: PageInfo<Cheque>;
}

@Injectable({
  providedIn: 'root',
})
export class GetChequesDashboardPageGQL extends Query<Response> {
  document = chequesDashboardPageQuery;
}
