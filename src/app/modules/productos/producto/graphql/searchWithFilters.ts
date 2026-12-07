import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { Producto } from '../producto.model';
import { searchProductoWithFilters, searchProductoWithFiltersCosteo } from './graphql-query';

export interface Response {
  data: Producto[];
}

@Injectable({
  providedIn: 'root',
})
export class SearchProductoWithFiltersGQL extends Query<Response> {
  document = searchProductoWithFilters;
}

/** La misma búsqueda con el costo en la moneda de costeo: la usa la lista de productos (#836). */
@Injectable({
  providedIn: 'root',
})
export class SearchProductoWithFiltersCosteoGQL extends Query<Response> {
  document = searchProductoWithFiltersCosteo;
}

/** El central todavía no tiene los campos de costeo (anterior a V259.5): rechaza la consulta en la validación. */
export function esServidorSinCosteo(error: any): boolean {
  const textos: string[] = [];
  if (typeof error?.message === 'string') textos.push(error.message);
  for (const lista of [error?.errors, error?.graphQLErrors, error?.error?.errors, error?.networkError?.result?.errors]) {
    for (const e of (Array.isArray(lista) ? lista : [])) {
      if (typeof e?.message === 'string') textos.push(e.message);
    }
  }
  return textos.some(t => /FieldUndefined|Cannot query field/.test(t) && /[Cc]osteo/.test(t));
}
