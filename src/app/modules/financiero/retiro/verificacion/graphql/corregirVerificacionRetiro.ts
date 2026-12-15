import { Injectable } from '@angular/core';
import { Mutation } from 'apollo-angular';
import { corregirVerificacionRetiroMutation } from './graphql-query';

export interface Response { data: any; }

@Injectable({ providedIn: 'root' })
export class CorregirVerificacionRetiroGQL extends Mutation<Response> {
  document = corregirVerificacionRetiroMutation;
}
