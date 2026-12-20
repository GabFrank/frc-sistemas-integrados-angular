import gql from 'graphql-tag';

const FIELDS = `id tipo detalle fechaDesde fechaHasta estado respuesta resueltoEn creadoEn
  funcionario { id persona { id nombre documento } }
  resueltoPor { id nickname }`;

export const solicitudesFuncionarioQuery = gql`
  query ($estado: SolicitudFuncionarioEstado, $tipo: SolicitudFuncionarioTipo, $page: Int, $size: Int) {
    data: solicitudesFuncionario(estado: $estado, tipo: $tipo, page: $page, size: $size) {
      getTotalElements
      getContent { ${FIELDS} }
    }
  }
`;

export const responderSolicitudFuncionarioMutation = gql`
  mutation ($id: ID!, $aprobar: Boolean!, $respuesta: String) {
    data: responderSolicitudFuncionario(id: $id, aprobar: $aprobar, respuesta: $respuesta) { ${FIELDS} }
  }
`;
