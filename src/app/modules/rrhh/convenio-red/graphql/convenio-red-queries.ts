import gql from 'graphql-tag';

// Red de convenios (#746) F4 v2, venta por venta. Esquema: convenio-venta.graphqls del central (PR #765).
export const VENTA_RED_FIELDS = `
  uuid rol empresa empresa_par_id funcionario_id nombre documento fecha periodo fuera_termino
  monto monto_original descontado estado motivo nota evidencia numero_comprobante sucursal_id version
`;

export const ventasRedQuery = gql`
  query ($rol: String!, $empresaParId: ID, $estado: String, $periodo: String, $funcionarioId: ID, $limite: Int, $offset: Int) {
    data: convenioVentasRed(rol: $rol, empresaParId: $empresaParId, estado: $estado, periodo: $periodo,
      funcionarioId: $funcionarioId, limite: $limite, offset: $offset) { ${VENTA_RED_FIELDS} }
  }
`;

export const limitesRedQuery = gql`
  query {
    data: convenioLimites {
      aviso
      filas {
        empresa_par_id empresa funcionario_id nombre documento limite_asignado credito_actual pendiente estado_vinculo envio
      }
    }
  }
`;

export const limiteAsignarMutation = gql`
  mutation ($empresaParId: ID!, $funcionarioId: ID!, $limite: String!) {
    data: convenioLimiteAsignar(empresaParId: $empresaParId, funcionarioId: $funcionarioId, limite: $limite)
  }
`;

export const reportePeriodoQuery = gql`
  query ($empresaParId: ID!, $periodo: String!) {
    data: convenioReportePeriodo(empresaParId: $empresaParId, periodo: $periodo) {
      funcionario_id documento nombre descontado reintegro neto
    }
  }
`;

export const reportePeriodoExcelQuery = gql`
  query ($empresaParId: ID!, $periodo: String!) {
    data: convenioReportePeriodoExcel(empresaParId: $empresaParId, periodo: $periodo)
  }
`;

export const reclamarMutation = gql`
  mutation ($uuid: String!, $motivo: String!, $nota: String) {
    data: convenioVentaReclamar(uuid: $uuid, motivo: $motivo, nota: $nota) { ${VENTA_RED_FIELDS} }
  }
`;

export const retirarReclamoMutation = gql`
  mutation ($uuid: String!) {
    data: convenioVentaRetirarReclamo(uuid: $uuid) { ${VENTA_RED_FIELDS} }
  }
`;

export const noDescontarMutation = gql`
  mutation ($uuid: String!, $motivo: String!) {
    data: convenioVentaNoDescontar(uuid: $uuid, motivo: $motivo) { ${VENTA_RED_FIELDS} }
  }
`;

export const vincularMutation = gql`
  mutation ($uuid: String!, $funcionarioId: ID!) {
    data: convenioVentaVincular(uuid: $uuid, funcionarioId: $funcionarioId) { ${VENTA_RED_FIELDS} }
  }
`;

export const corregirMutation = gql`
  mutation ($uuid: String!, $monto: String!, $motivo: String!) {
    data: convenioVentaCorregir(uuid: $uuid, monto: $monto, motivo: $motivo) { ${VENTA_RED_FIELDS} }
  }
`;

export const rechazarReclamoMutation = gql`
  mutation ($uuid: String!, $evidencia: String!) {
    data: convenioVentaRechazarReclamo(uuid: $uuid, evidencia: $evidencia) { ${VENTA_RED_FIELDS} }
  }
`;

export const descuentoManualMutation = gql`
  mutation ($empresaParId: ID!, $periodo: String!, $excepciones: [String]) {
    data: convenioDescuentoManual(empresaParId: $empresaParId, periodo: $periodo, excepciones: $excepciones)
  }
`;
