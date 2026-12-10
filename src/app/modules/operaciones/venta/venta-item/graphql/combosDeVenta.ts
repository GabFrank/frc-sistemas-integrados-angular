import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { VentaItem } from '../../venta-item.model';
import { combosDeVentaQuery } from './graphql-query';

class Response {
  data: VentaItem[];
}

@Injectable({
  providedIn: 'root',
})
export class CombosDeVentaGQL extends Query<Response> {
  document = combosDeVentaQuery;
}
