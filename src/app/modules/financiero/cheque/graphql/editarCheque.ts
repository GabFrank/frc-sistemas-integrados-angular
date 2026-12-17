import { Injectable } from '@angular/core';
import { Mutation } from 'apollo-angular';
import { Cheque } from '../cheque.model';
import { editarChequeMutation } from './graphql-query';

export interface Response {
  data: Cheque;
}

@Injectable({
  providedIn: 'root',
})
export class EditarChequeGQL extends Mutation<Response> {
  document = editarChequeMutation;
}
