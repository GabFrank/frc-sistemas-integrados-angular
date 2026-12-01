import { Injectable } from '@angular/core';
import { Mutation, Query } from 'apollo-angular';
import { cajasSinRetiroQuery, ingresarCajaSinRetiroMutation } from './graphql-query';

export interface Response {
  data: any;
}

@Injectable({ providedIn: 'root' })
export class CajasSinRetiroGQL extends Query<Response> {
  document = cajasSinRetiroQuery;
}

@Injectable({ providedIn: 'root' })
export class IngresarCajaSinRetiroGQL extends Mutation<Response> {
  document = ingresarCajaSinRetiroMutation;
}
