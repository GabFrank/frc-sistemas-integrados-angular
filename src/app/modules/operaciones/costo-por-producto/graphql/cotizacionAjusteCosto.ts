import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { Producto } from '../../../productos/producto/producto.model';
import { cotizacionAjusteCostoQuery } from './graphql-query';

export interface Response {
  data: Producto;
}

@Injectable({
  providedIn: 'root',
})
export class CotizacionAjusteCostoGQL extends Query<Response> {
  document = cotizacionAjusteCostoQuery;
}
