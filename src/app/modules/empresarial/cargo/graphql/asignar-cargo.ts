import { Injectable } from '@angular/core';
import { Mutation } from 'apollo-angular';
import gql from 'graphql-tag';

/** Lista de Cargos > Asignar cargo: el mismo cargo a varios funcionarios. Devuelve cuantos cambiaron. */
@Injectable({ providedIn: 'root' })
export class AsignarCargoFuncionariosGQL extends Mutation {
  document = gql`
    mutation ($cargoId: ID!, $funcionarioIds: [ID!]!) {
      data: asignarCargoFuncionarios(cargoId: $cargoId, funcionarioIds: $funcionarioIds)
    }
  `;
}
