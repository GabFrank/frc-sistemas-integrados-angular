import gql from "graphql-tag";

const campos = `
  id
  nombre
  descripcion
  descuentoTopePorcentaje
  limiteCredito
  activo
`;

export const gruposConvenioPageQuery = gql`
  query ($texto: String, $activo: Boolean, $page: Int, $size: Int) {
    data: gruposConvenio(texto: $texto, activo: $activo, page: $page, size: $size) {
      getTotalElements
      getContent {
        ${campos}
        cantidadClientes
      }
    }
  }
`;

export const gruposConvenioActivosQuery = gql`
  query {
    data: gruposConvenioActivos {
      ${campos}
    }
  }
`;

export const saveGrupoConvenioMutation = gql`
  mutation ($entity: GrupoConvenioInput!) {
    data: saveGrupoConvenio(input: $entity) {
      ${campos}
    }
  }
`;

export const deleteGrupoConvenioMutation = gql`
  mutation ($id: ID!) {
    data: deleteGrupoConvenio(id: $id)
  }
`;

/** Grupos de un cliente: solo el central los tiene (la filial no expone gruposConvenio). */
export const clienteGruposConvenioQuery = gql`
  query ($id: ID!) {
    data: cliente(id: $id) {
      id
      gruposConvenio {
        id
        principal
        grupoConvenio {
          ${campos}
        }
      }
    }
  }
`;

export const saveClienteGruposConvenioMutation = gql`
  mutation ($clienteId: ID!, $grupoIds: [ID]!, $principalId: ID) {
    data: saveClienteGruposConvenio(clienteId: $clienteId, grupoIds: $grupoIds, principalId: $principalId) {
      id
      principal
      grupoConvenio {
        ${campos}
      }
    }
  }
`;
