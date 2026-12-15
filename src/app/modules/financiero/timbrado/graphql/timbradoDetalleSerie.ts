import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { timbradoDetalleSerieQuery } from './graphql-query';

@Injectable({ providedIn: 'root' })
export class TimbradoDetalleSerieGQL extends Query<any> {
  document = timbradoDetalleSerieQuery;
}
