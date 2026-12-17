import gql from 'graphql-tag';

export const solicitudesPagoPendientesQuery = gql`
  query ($proveedorId: ID) {
    data: solicitudesPagoPendientes(proveedorId: $proveedorId) {
      id
      numeroSolicitud
      fechaSolicitud
      montoTotal
      montoPagado
      estado
      proveedor { id persona { id nombre } }
      moneda { id denominacion simbolo principal decimales }
      detalles {
        id
        orden
        valor
        fechaPago
        diferido
        nominal
        formaPago { id descripcion }
      }
    }
  }
`;

export const gastosPendientesQuery = gql`
  query {
    data: gastosPendientes {
      id
      numeroSolicitud
      fechaSolicitud
      montoTotal
      montoPagado
      estado
      tipo
      observaciones
      tipoGasto { id descripcion }
      proveedor { id persona { id nombre } }
      moneda { id denominacion simbolo principal decimales }
    }
  }
`;

// Con y sin `claveIdempotencia`: un central anterior al cambio no conoce el argumento y rechaza el pedido
// entero, así que el servicio cae a la versión sin clave (franco-system-backend-servidor#376).
const crearGastoParaPago = (conClave: boolean) => gql`
  mutation ($input: GastoParaPagoInput!${conClave ? ', $claveIdempotencia: String' : ''}) {
    data: crearGastoParaPago(input: $input${conClave ? ', claveIdempotencia: $claveIdempotencia' : ''}) {
      id
      numeroSolicitud
      montoTotal
      montoPagado
      estado
      tipo
      observaciones
      proveedor { id persona { id nombre } }
      moneda { id denominacion simbolo principal decimales }
    }
  }
`;
export const crearGastoParaPagoMutation = crearGastoParaPago(true);
export const crearGastoParaPagoSinClaveMutation = crearGastoParaPago(false);

export const chequerasPorCuentaQuery = gql`
  query ($cuentaBancariaId: ID!, $soloActivas: Boolean) {
    data: chequerasPorCuenta(cuentaBancariaId: $cuentaBancariaId, soloActivas: $soloActivas) {
      id
      nombre
      siguienteNumero
      rangoHasta
      estado
      hojasDisponibles
      cuentaBancaria { id numero moneda { id denominacion simbolo principal decimales } }
    }
  }
`;

export const pagarSolicitudesLoteCajaMayorMutation = gql`
  mutation ($cajaVirtualId: ID!, $pagos: [PagoLoteInput!]!) {
    data: pagarSolicitudesLoteCajaMayor(cajaVirtualId: $cajaVirtualId, pagos: $pagos) {
      id
      estado
    }
  }
`;

export const pagarSolicitudesMixtoMutation = gql`
  mutation ($pagos: [SolicitudConLineasInput!]!, $claveIdempotencia: String) {
    data: pagarSolicitudesMixto(pagos: $pagos, claveIdempotencia: $claveIdempotencia) {
      id
      estado
    }
  }
`;

export const anularPagoCppMutation = gql`
  mutation ($pagoId: ID!, $motivo: String, $anulacionCheque: AnulacionChequeInput) {
    data: anularPagoCpp(pagoId: $pagoId, motivo: $motivo, anulacionCheque: $anulacionCheque) {
      id
      estado
    }
  }
`;

// Tesorería devuelve a compras una solicitud que no va a pagar (SOLICITADO → PENDIENTE, con motivo).
export const devolverSolicitudPagoMutation = gql`
  mutation ($id: ID!, $motivo: String!) {
    data: devolverSolicitudPago(id: $id, motivo: $motivo) {
      id
      estado
    }
  }
`;

// Tesorería cancela un gasto sin pagos, con motivo (franco-system-backend-servidor#599).
export const cancelarGastoParaPagoMutation = gql`
  mutation ($solicitudId: ID!, $motivo: String!) {
    data: cancelarGastoParaPago(solicitudId: $solicitudId, motivo: $motivo) {
      id
      estado
    }
  }
`;

// ── Modo VALES ──
// El vale es la unidad pagable (no la SolicitudPago): su obligacion de pago se crea/resuelve
// en el backend. Por eso la query devuelve ValePendiente y la mutation toma valeId.
export const valesPendientesQuery = gql`
  query {
    data: valesPendientes {
      id
      fecha
      monto
      saldoPendiente
      esAdelanto
      observacion
      funcionarioNombre
      motivoDescripcion
      funcionario { id persona { id nombre } }
      motivo { id descripcion }
      moneda { id denominacion simbolo principal decimales }
    }
  }
`;

const crearValeParaPago = (conClave: boolean) => gql`
  mutation ($input: ValeParaPagoInput!${conClave ? ', $claveIdempotencia: String' : ''}) {
    data: crearValeParaPago(input: $input${conClave ? ', claveIdempotencia: $claveIdempotencia' : ''}) {
      id
      monto
      estado
      esAdelanto
      observacion
      funcionario { id persona { id nombre } }
      moneda { id denominacion simbolo principal decimales }
    }
  }
`;
export const crearValeParaPagoMutation = crearValeParaPago(true);
export const crearValeParaPagoSinClaveMutation = crearValeParaPago(false);

export const pagarValesMixtoMutation = gql`
  mutation ($pagos: [ValeConLineasInput!]!) {
    data: pagarValesMixto(pagos: $pagos) {
      id
      estado
    }
  }
`;

// ── Pago de documentos de RRHH desde la caja (liquidacion / finiquito / aguinaldo) ──
// Mismo puente que el vale: la obligacion de pago es una SolicitudPago tipo RRHH y el
// pago va por el motor de CPP. Los tres conceptos comparten proyeccion.
const pagoRrhhPendienteFields = `
  concepto
  id
  requiereRevision
  fecha
  periodo
  monto
  saldoPendiente
  descripcion
  funcionarioNombre
  funcionario { id persona { id nombre } }
  moneda { id denominacion simbolo principal decimales }
`;

export const liquidacionesPendientesPagoQuery = gql`
  query {
    data: liquidacionesPendientesPago { ${pagoRrhhPendienteFields} }
  }
`;

export const finiquitosPendientesPagoQuery = gql`
  query {
    data: finiquitosPendientesPago { ${pagoRrhhPendienteFields} }
  }
`;

export const aguinaldosPendientesPagoQuery = gql`
  query {
    data: aguinaldosPendientesPago { ${pagoRrhhPendienteFields} }
  }
`;

export const pagarRrhhMixtoMutation = gql`
  mutation ($pagos: [PagoRrhhConLineasInput!]!) {
    data: pagarRrhhMixto(pagos: $pagos) {
      id
      estado
    }
  }
`;

// Desglose de un evento de pago: que documentos se pagaron y cuanto se imputo a cada uno.
// Lo necesita el detalle del movimiento consolidado, cuya descripcion no puede nombrar a los N.
export const detalleDePagoQuery = gql`
  query ($pagoId: ID!) {
    data: detalleDePago(pagoId: $pagoId) {
      solicitudPagoId
      tipo
      descripcion
      proveedorNombre
      monedaDenominacion
      monedaSimbolo
      decimales
      montoImputado
      montoTotal
      montoPagado
      estado
    }
  }
`;
