import { Injectable } from '@angular/core';
import { Mutation } from 'apollo-angular';
import { guardarConteoCajaVirtualMutation } from './graphql-query';

export interface Response {
  data: any;
}

@Injectable({ providedIn: 'root' })
export class GuardarConteoCajaVirtualGQL extends Mutation<Response> {
  document = guardarConteoCajaVirtualMutation;
}
