import { Injectable } from '@angular/core';
import { Mutation, Query } from 'apollo-angular';
import gql from 'graphql-tag';

/** Avisos push por cargo (rol opcional). Ver NotificacionCargoGraphQL en el central. */

const NOTIFICACION_CARGO_FIELDS = `
  id
  tipoNotificacion
  nombre
  role { id nombre }
`;

export const tiposNotificacionAsignablesQuery = gql`
  query {
    data: tiposNotificacionAsignables { tipo nombre }
  }
`;

export const notificacionesPorCargoQuery = gql`
  query ($cargoId: ID!) {
    data: notificacionesPorCargo(cargoId: $cargoId) { ${NOTIFICACION_CARGO_FIELDS} }
  }
`;

export const agregarNotificacionCargoMutation = gql`
  mutation ($cargoId: ID!, $tipoNotificacion: String!, $roleId: ID) {
    data: agregarNotificacionCargo(cargoId: $cargoId, tipoNotificacion: $tipoNotificacion, roleId: $roleId) {
      ${NOTIFICACION_CARGO_FIELDS}
    }
  }
`;

export const quitarNotificacionCargoMutation = gql`
  mutation ($id: ID!) {
    data: quitarNotificacionCargo(id: $id)
  }
`;

@Injectable({ providedIn: 'root' })
export class TiposNotificacionAsignablesGQL extends Query<any> { document = tiposNotificacionAsignablesQuery; }

@Injectable({ providedIn: 'root' })
export class NotificacionesPorCargoGQL extends Query<any> { document = notificacionesPorCargoQuery; }

@Injectable({ providedIn: 'root' })
export class AgregarNotificacionCargoGQL extends Mutation<any> { document = agregarNotificacionCargoMutation; }

@Injectable({ providedIn: 'root' })
export class QuitarNotificacionCargoGQL extends Mutation<any> { document = quitarNotificacionCargoMutation; }
