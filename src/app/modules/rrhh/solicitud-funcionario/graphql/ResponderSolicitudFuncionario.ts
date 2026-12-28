import { Injectable } from '@angular/core';
import { Mutation } from 'apollo-angular';
import { SolicitudFuncionario } from '../solicitud-funcionario.model';
import { responderSolicitudFuncionarioMutation } from './graphql-query';

export interface Response { data: SolicitudFuncionario; }

@Injectable({ providedIn: 'root' })
export class ResponderSolicitudFuncionarioGQL extends Mutation<Response> {
  document = responderSolicitudFuncionarioMutation;
}
