import { Injectable } from '@angular/core';
import { Mutation } from 'apollo-angular';
import { Cliente } from '../cliente.model';
import { saveClienteDescuentoTope } from './graphql-query';

export interface Response {
  data: Cliente;
}

@Injectable({
  providedIn: 'root',
})
export class SaveClienteDescuentoTopeGQL extends Mutation<Response> {
  document = saveClienteDescuentoTope;
}
