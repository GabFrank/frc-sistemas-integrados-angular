import gql from "graphql-tag";

const VALE_FIELDS = `
  id
  funcionario { id persona { id nombre } }
  motivo { id nombre }
  monto
  montoSolicitado
  moneda { id denominacion simbolo decimales }
  fecha
  estado
  esAdelanto
  cantidadCuotas
  enEspecie
  saldoPendiente
  cajaVirtualId
  observacion
  motivoRechazo
  autorizadoPor { id nickname }
`;

export const valesPorFuncionarioQuery = gql`
  query ($funcionarioId: ID!) {
    data: valesPorFuncionario(funcionarioId: $funcionarioId) { ${VALE_FIELDS} }
  }
`;

export const valesPorEstadoQuery = gql`
  query ($estado: ValeEstado) {
    data: valesPorEstado(estado: $estado) { ${VALE_FIELDS} }
  }
`;

export const valesPageQuery = gql`
  query ($page: Int, $size: Int, $funcionarioId: ID, $estado: ValeEstado, $desde: String, $hasta: String) {
    data: valesPage(page: $page, size: $size, funcionarioId: $funcionarioId, estado: $estado, desde: $desde, hasta: $hasta) {
      getTotalPages
      getTotalElements
      getNumberOfElements
      isFirst
      isLast
      hasNext
      hasPrevious
      getContent { ${VALE_FIELDS} }
    }
  }
`;

export const saveValeMutation = gql`
  mutation saveVale($entity: ValeRrhhInput!) {
    data: saveVale(vale: $entity) { ${VALE_FIELDS} }
  }
`;

export const confirmarValeMutation = gql`
  mutation confirmarVale($id: ID!, $cajaVirtualId: ID!, $autorizadoPorId: ID, $monto: Float) {
    data: confirmarVale(id: $id, cajaVirtualId: $cajaVirtualId, autorizadoPorId: $autorizadoPorId, monto: $monto) { ${VALE_FIELDS} }
  }
`;

export const cambiarMontoValeMutation = gql`
  mutation cambiarMontoVale($id: ID!, $monto: Float!) {
    data: cambiarMontoVale(id: $id, monto: $monto) { ${VALE_FIELDS} }
  }
`;

export const anularValeMutation = gql`
  mutation anularVale($id: ID!) {
    data: anularVale(id: $id) { ${VALE_FIELDS} }
  }
`;

export const rechazarValeMutation = gql`
  mutation rechazarVale($id: ID!, $motivo: String!) {
    data: rechazarVale(id: $id, motivo: $motivo) { ${VALE_FIELDS} }
  }
`;

export const crearValeConfirmadoMutation = gql`
  mutation crearValeConfirmado($entity: ValeRrhhInput!, $cajaVirtualId: ID!, $autorizadoPorId: ID) {
    data: crearValeConfirmado(vale: $entity, cajaVirtualId: $cajaVirtualId, autorizadoPorId: $autorizadoPorId) { ${VALE_FIELDS} }
  }
`;

export const crearValeEnEspecieMutation = gql`
  mutation crearValeEnEspecie($entity: ValeRrhhInput!, $autorizadoPorId: ID) {
    data: crearValeEnEspecie(vale: $entity, autorizadoPorId: $autorizadoPorId) { ${VALE_FIELDS} }
  }
`;

export const valeCuotasQuery = gql`
  query ($valeId: ID!) {
    data: valeCuotas(valeId: $valeId) {
      id
      numero
      monto
      fechaDescuento
      estado
      liquidacionId
      liquidacionFinalId
    }
  }
`;
