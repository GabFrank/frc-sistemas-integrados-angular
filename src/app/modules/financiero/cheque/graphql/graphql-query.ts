import gql from 'graphql-tag';

export const chequeQuery = gql`
  query chequeQuery($id: ID!) {
    data: cheque(id: $id) {
      id
      chequera {
        id
      }
      pagoDetalleCuota {
        id
      }
      numero
      fechaEntrega
      fechaPago
      orden
      concepto
      diferido
      total
      firmante {
        id
      }
      creadoEn
      usuario {
        id
      }
    }
  }
`;

export const chequesQuery = gql`
  query chequesQuery($page: Int, $size: Int) {
    data: cheques(page: $page, size: $size) {
      id
      chequera {
        id
      }
      pagoDetalleCuota {
        id
      }
      numero
      fechaEntrega
      fechaPago
      orden
      concepto
      diferido
      total
      firmante {
        id
      }
      creadoEn
      usuario {
        id
      }
    }
  }
`;

export const chequesSearchQuery = gql`
  query chequesSearchQuery($texto: String) {
    data: chequesSearch(texto: $texto) {
      id
      chequera {
        id
      }
      pagoDetalleCuota {
        id
      }
      numero
      fechaEntrega
      fechaPago
      orden
      concepto
      diferido
      total
      firmante {
        id
      }
      creadoEn
      usuario {
        id
      }
    }
  }
`;

export const chequesPorChequeraIdQuery = gql`
  query chequesPorChequeraIdQuery($chequeraId: ID!) {
    data: chequesPorChequeraId(chequeraId: $chequeraId) {
      id
      chequera {
        id
      }
      pagoDetalleCuota {
        id
      }
      numero
      fechaEntrega
      fechaPago
      orden
      concepto
      diferido
      total
      firmante {
        id
      }
      creadoEn
      usuario {
        id
      }
    }
  }
`;

export const chequePorPagoDetalleCuotaIdQuery = gql`
  query chequePorPagoDetalleCuotaIdQuery($pagoDetalleCuotaId: ID!) {
    data: chequePorPagoDetalleCuotaId(pagoDetalleCuotaId: $pagoDetalleCuotaId) {
      id
      chequera {
        id
      }
      pagoDetalleCuota {
        id
      }
      numero
      fechaEntrega
      fechaPago
      orden
      concepto
      diferido
      total
      firmante {
        id
      }
      creadoEn
      usuario {
        id
      }
    }
  }
`;

export const countChequeQuery = gql`
  query {
    data: countCheque
  }
`;

export const saveCheque = gql`
  mutation saveCheque($entity: ChequeInput!) {
    data: saveCheque(entity: $entity) {
      id
      chequera {
        id
      }
      pagoDetalleCuota {
        id
      }
      numero
      fechaEntrega
      fechaPago
      orden
      concepto
      diferido
      total
      firmante {
        id
      }
      creadoEn
      usuario {
        id
      }
    }
  }
`;

export const deleteCheque = gql`
  mutation deleteCheque($id: ID!) {
    data: deleteCheque(id: $id)
  }
`;

// ── Dashboard de cheques ──

// Campos de un cheque para la lista del dashboard (todo por fecha de pago).
const chequeDashboardFields = `
  id
  numero
  fechaEntrega
  fechaPago
  fechaCobro
  diferido
  nominal
  total
  beneficiario
  concepto
  estado
  motivoAnulacion
  motivoAnulacionTipo
  observacionAnulacion
  fechaAnulacion
  moneda { id simbolo denominacion }
  cuentaBancaria { id numero banco { id nombre } }
  chequera { id nombre }
  pagoDetalleCuota { id }
  creadoEn
  usuario { id persona { nombre } }
  proveedor { id persona { id nombre } }
  pagoId
  numeroLiberado
`;

export const chequesDashboardQuery = gql`
  query chequesDashboard($desde: String!, $hasta: String!, $cuentaBancariaId: ID, $chequeraId: ID, $estado: EstadoCheque,
                         $tipoFecha: String, $estados: [EstadoCheque], $texto: String, $proveedorId: ID) {
    data: chequesDashboard(desde: $desde, hasta: $hasta, cuentaBancariaId: $cuentaBancariaId, chequeraId: $chequeraId,
                           estado: $estado, tipoFecha: $tipoFecha, estados: $estados, texto: $texto, proveedorId: $proveedorId) {
      ${chequeDashboardFields}
    }
  }
`;

/** El tablero paginado en el central: fechas opcionales, orden por columna. */
export const chequesDashboardPageQuery = gql`
  query chequesDashboardPage($desde: String, $hasta: String, $cuentaBancariaId: ID, $chequeraId: ID, $tipoFecha: String,
                             $estados: [EstadoCheque], $texto: String, $proveedorId: ID, $page: Int, $size: Int,
                             $orden: String, $direccion: String) {
    data: chequesDashboardPage(desde: $desde, hasta: $hasta, cuentaBancariaId: $cuentaBancariaId, chequeraId: $chequeraId,
                               tipoFecha: $tipoFecha, estados: $estados, texto: $texto, proveedorId: $proveedorId,
                               page: $page, size: $size, orden: $orden, direccion: $direccion) {
      getTotalElements
      getContent {
        ${chequeDashboardFields}
      }
    }
  }
`;

export const chequesResumenPorDiaQuery = gql`
  query chequesResumenPorDia($desde: String, $hasta: String, $cuentaBancariaId: ID, $chequeraId: ID, $estado: EstadoCheque,
                             $tipoFecha: String, $estados: [EstadoCheque], $texto: String, $proveedorId: ID) {
    data: chequesResumenPorDia(desde: $desde, hasta: $hasta, cuentaBancariaId: $cuentaBancariaId, chequeraId: $chequeraId,
                               estado: $estado, tipoFecha: $tipoFecha, estados: $estados, texto: $texto, proveedorId: $proveedorId) {
      fecha
      total
      cantidad
    }
  }
`;

export const chequesSaldosPorChequeraQuery = gql`
  query chequesSaldosPorChequera($hasta: String!, $estado: EstadoCheque) {
    data: chequesSaldosPorChequera(hasta: $hasta, estado: $estado) {
      pendienteHastaFecha
      saldoCuenta
      saldoReservado
      hojasDisponibles
      chequera { id nombre siguienteNumero rangoHasta estado }
      cuentaBancaria { id numero banco { id nombre } moneda { id simbolo } }
    }
  }
`;

export const cobrarChequeMutation = gql`
  mutation cobrarCheque($chequeId: ID!) {
    data: cobrarCheque(chequeId: $chequeId) {
      ${chequeDashboardFields}
    }
  }
`;

export const anularChequeMutation = gql`
  mutation anularCheque($chequeId: ID!, $motivo: String, $anulacionCheque: AnulacionChequeInput) {
    data: anularCheque(chequeId: $chequeId, motivo: $motivo, anulacionCheque: $anulacionCheque) {
      ${chequeDashboardFields}
    }
  }
`;

/** Comprobante térmico (base64 ESC/POS) de un cheque anulado (#807). */
export const imprimirChequeAnuladoQuery = gql`
  query imprimirChequeAnulado($chequeId: ID!, $anchoMm: Int) {
    data: imprimirChequeAnulado(chequeId: $chequeId, anchoMm: $anchoMm)
  }
`;

/** Los cheques que anula la anulación de un pago, una liquidación o un finiquito (#807). */
export const chequesAAnularQuery = gql`
  query chequesAAnular($pagoId: ID, $liquidacionId: ID, $liquidacionFinalId: ID) {
    data: chequesAAnular(pagoId: $pagoId, liquidacionId: $liquidacionId, liquidacionFinalId: $liquidacionFinalId) {
      id
      numero
      total
      diferido
      estado
      beneficiario
      moneda { id simbolo }
      cuentaBancaria { id numero banco { id nombre } }
    }
  }
`;

export const emitirChequeMutation = gql`
  mutation emitirCheque($chequeraId: Int!, $total: Float!, $diferido: Boolean!, $monedaId: Int, $cuentaBancariaId: Int, $fechaPago: String, $concepto: String, $claveIdempotencia: String) {
    data: emitirCheque(chequeraId: $chequeraId, total: $total, diferido: $diferido, monedaId: $monedaId, cuentaBancariaId: $cuentaBancariaId, fechaPago: $fechaPago, concepto: $concepto, claveIdempotencia: $claveIdempotencia) {
      ${chequeDashboardFields}
    }
  }
`; 
/**
 * N cheques de una chequera en una sola operación (central #601): todos o ninguno, con una clave para el lote. Lo usa
 * Emitir cheque también para uno solo.
 */
export const emitirChequesMutation = gql`
  mutation emitirCheques($chequeraId: Int!, $cheques: [CuotaChequeInput!]!, $diferido: Boolean!, $nominal: Boolean,
                         $beneficiario: String, $proveedorId: Int, $fechaEmision: String, $concepto: String,
                         $claveIdempotencia: String) {
    data: emitirCheques(chequeraId: $chequeraId, cheques: $cheques, diferido: $diferido, nominal: $nominal,
                        beneficiario: $beneficiario, proveedorId: $proveedorId, fechaEmision: $fechaEmision,
                        concepto: $concepto, claveIdempotencia: $claveIdempotencia) {
      ${chequeDashboardFields}
      avisoFondos
    }
  }
`;

/** Corrige un cheque mal cargado (central #786). */
export const editarChequeMutation = gql`
  mutation editarCheque($edicion: EdicionChequeInput!) {
    data: editarCheque(edicion: $edicion) {
      ${chequeDashboardFields}
    }
  }
`;

/** El cheque que ya tiene ese número en la chequera (null = libre), para avisar antes de guardar la edición. */
export const chequeEnNumeroQuery = gql`
  query chequeEnNumero($chequeId: ID!, $numero: Float!) {
    data: chequeEnNumero(chequeId: $chequeId, numero: $numero) {
      ${chequeDashboardFields}
    }
  }
`;

/** El historial de ediciones de un cheque, lo más nuevo primero. */
export const chequeEdicionesQuery = gql`
  query chequeEdiciones($chequeId: ID!) {
    data: chequeEdiciones(chequeId: $chequeId) {
      id
      campo
      valorAnterior
      valorNuevo
      creadoEn
      usuario { id persona { nombre } }
    }
  }
`;
