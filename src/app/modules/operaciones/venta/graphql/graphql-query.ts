import gql from "graphql-tag";

export const ventasQuery = gql`
  query ($sucId: ID) {
    data: ventas(sucId: $sucId) {
      id
      sucursalId
      cliente {
        id
      }
      formaPago {
        id
        descripcion
      }
      estado
      creadoEn
      usuario {
        id
      }
      ventaItemList {
        id
        producto {
          id
          descripcionFactura
        }
        cantidad
        precioCosto
        precioVenta {
          precio
        }
        precio
        valorDescuento
        unidadMedida
        creadoEn
        usuario {
          id
        }
        sucursalId
        valorTotal
      }
      valorDescuento
      valorTotal
      totalGs
      totalRs
      totalDs
    }
  }
`;

export const ventaQuery = gql`
  query ($id: ID!, $sucId: ID) {
    data: venta(id: $id, sucId: $sucId) {
      id
      sucursalId
      cliente {
        id
      }
      formaPago {
        id
        descripcion
      }
      caja {
        id
      }
      estado
      creadoEn
      usuario {
        id
        nickname
      }
      ventaItemList {
        id
        sucursalId
        producto {
          id
          descripcion
          descripcionFactura
          isEnvase
        }
        presentacion {
          cantidad
        }
        cantidad
        precioCosto
        precioVenta {
          precio
          tipoPrecio {
            descripcion
          }
        }
        precio
        valorDescuento
        unidadMedida
        creadoEn
        usuario {
          id
        }
        valorTotal
      }
      valorDescuento
      valorTotal
      totalGs
      totalRs
      totalDs
      cobro {
        id
        cobroDetalleList {
          id
          moneda {
            denominacion
          }
          valor
          cambio
          formaPago {
            descripcion
          }
          descuento
          aumento
          vuelto
          pago
          identificadorTransaccion
        }
      }
      delivery {
        id
        precio {
          valor
        }
        estado
        fechaConcluido
      }
    }
  }
`;

export const saveVenta = gql`
  mutation saveVenta(
    $ventaInput: VentaInput!
    $ventaItemList: [VentaItemInput]
    $cobro: CobroInput
    $cobroDetalleList: [CobroDetalleInput]
    $ticket: Boolean
    $facturar: Boolean
    $printerName: String
    $local: String
    $pdvId: Int
    $ventaCreditoInput: VentaCreditoInput
    $ventaCreditoCuotaInputList: [VentaCreditoCuotaInput]
  ) {
    data: saveVenta(
      ventaInput: $ventaInput
      ventaItemList: $ventaItemList
      cobro: $cobro
      cobroDetalleList: $cobroDetalleList
      ticket: $ticket
      facturar: $facturar
      printerName: $printerName
      local: $local
      pdvId: $pdvId
      ventaCreditoInput: $ventaCreditoInput
      ventaCreditoCuotaInputList: $ventaCreditoCuotaInputList
    ) {
      id
    }
  }
`;

/**
 * saveVenta para "Imprimir desde esta PC": la filial no imprime y devuelve el comprobante en
 * `ticketEscpos`. Documento aparte a propósito: el de arriba no se toca, así una PC en modo servidor
 * sigue funcionando contra filiales que no conocen `imprimirEnCliente`.
 */
export const saveVentaCliente = gql`
  mutation saveVentaCliente(
    $ventaInput: VentaInput!
    $ventaItemList: [VentaItemInput]
    $cobro: CobroInput
    $cobroDetalleList: [CobroDetalleInput]
    $ticket: Boolean
    $facturar: Boolean
    $local: String
    $pdvId: Int
    $ventaCreditoInput: VentaCreditoInput
    $ventaCreditoCuotaInputList: [VentaCreditoCuotaInput]
  ) {
    data: saveVenta(
      ventaInput: $ventaInput
      ventaItemList: $ventaItemList
      cobro: $cobro
      cobroDetalleList: $cobroDetalleList
      ticket: $ticket
      facturar: $facturar
      local: $local
      pdvId: $pdvId
      ventaCreditoInput: $ventaCreditoInput
      ventaCreditoCuotaInputList: $ventaCreditoCuotaInputList
      imprimirEnCliente: true
    ) {
      id
      ticketEscpos
    }
  }
`;

/**
 * saveVenta con participante de sorteo. Documento aparte a propósito, igual que saveVentaCliente: los de
 * arriba no se tocan porque una filial sin sorteos no conoce `sorteoCliente` ni `sorteoTickets` y
 * rechazaría la venta entera. Solo se usa cuando hay un participante.
 */
export const saveVentaSorteo = gql`
  mutation saveVentaSorteo(
    $ventaInput: VentaInput!
    $ventaItemList: [VentaItemInput]
    $cobro: CobroInput
    $cobroDetalleList: [CobroDetalleInput]
    $ticket: Boolean
    $facturar: Boolean
    $printerName: String
    $local: String
    $pdvId: Int
    $ventaCreditoInput: VentaCreditoInput
    $ventaCreditoCuotaInputList: [VentaCreditoCuotaInput]
    $sorteoCliente: SorteoClienteInput
  ) {
    data: saveVenta(
      ventaInput: $ventaInput
      ventaItemList: $ventaItemList
      cobro: $cobro
      cobroDetalleList: $cobroDetalleList
      ticket: $ticket
      facturar: $facturar
      printerName: $printerName
      local: $local
      pdvId: $pdvId
      ventaCreditoInput: $ventaCreditoInput
      ventaCreditoCuotaInputList: $ventaCreditoCuotaInputList
      sorteoCliente: $sorteoCliente
    ) {
      id
      sorteoTickets {
        nombreSorteo
        cantidad
      }
    }
  }
`;

/** saveVentaCliente ("Imprimir desde esta PC") con participante de sorteo. Ver saveVentaSorteo. */
export const saveVentaClienteSorteo = gql`
  mutation saveVentaClienteSorteo(
    $ventaInput: VentaInput!
    $ventaItemList: [VentaItemInput]
    $cobro: CobroInput
    $cobroDetalleList: [CobroDetalleInput]
    $ticket: Boolean
    $facturar: Boolean
    $local: String
    $pdvId: Int
    $ventaCreditoInput: VentaCreditoInput
    $ventaCreditoCuotaInputList: [VentaCreditoCuotaInput]
    $sorteoCliente: SorteoClienteInput
  ) {
    data: saveVenta(
      ventaInput: $ventaInput
      ventaItemList: $ventaItemList
      cobro: $cobro
      cobroDetalleList: $cobroDetalleList
      ticket: $ticket
      facturar: $facturar
      local: $local
      pdvId: $pdvId
      ventaCreditoInput: $ventaCreditoInput
      ventaCreditoCuotaInputList: $ventaCreditoCuotaInputList
      imprimirEnCliente: true
      sorteoCliente: $sorteoCliente
    ) {
      id
      ticketEscpos
      sorteoTickets {
        nombreSorteo
        cantidad
      }
    }
  }
`;

export const saveVentaDelivery = gql`
  mutation saveVentaDelivery(
    $ventaInput: VentaInput!
    $deliveryInput: DeliveryInput!
    $cobroDetalleList: [CobroDetalleInput]
    $ventaCreditoInput: VentaCreditoInput
    $ventaCreditoCuotaInputList: [VentaCreditoCuotaInput]
  ) {
    data: saveVentaDelivery(
      ventaInput: $ventaInput
      deliveryInput: $deliveryInput
      cobroDetalleList: $cobroDetalleList
      ventaCreditoInput: $ventaCreditoInput
      ventaCreditoCuotaInputList: $ventaCreditoCuotaInputList
    ) {
      id
    }
  }
`;

export const deleteVentaQuery = gql`
  mutation deleteVenta($id: ID!, $sucId: ID) {
    deleteVenta(id: $id, sucId: $sucId)
  }
`;

export const deleteVentaItemQuery = gql`
  mutation deleteVentaItem($id: ID!, $sucId: ID) {
    deleteVentaItem(id: $id, sucId: $sucId)
  }
`;

export const cancelarVentaQuery = gql`
  mutation cancelarVenta($id: ID!, $sucId: ID) {
    data: cancelarVenta(id: $id, sucId: $sucId)
  }
`;

export const imprimirPagareQuery = gql`
  mutation imprimirPagare(
    $id: ID!
    $itens: [VentaCreditoCuotaInput]!
    $printerName: String
    $local: String
    $sucId: ID
  ) {
    data: imprimirPagare(
      id: $id
      itens: $itens
      printerName: $printerName
      local: $local
      sucId: $sucId
    )
  }
`;

export const reimprimirVentaQuery = gql`
  mutation reimprimirVenta(
    $id: ID!
    $printerName: String
    $local: String
    $sucId: ID
  ) {
    data: reimprimirVenta(
      id: $id
      printerName: $printerName
      local: $local
      sucId: $sucId
    )
  }
`;

export const reimprimirSorteoQuery = gql`
  mutation reimprimirSorteo($ventaId: ID!, $printerName: String, $local: String) {
    data: reimprimirSorteo(ventaId: $ventaId, printerName: $printerName, local: $local)
  }
`;

// Consulta aparte (no va en ventaQuery ni ventasPorCajaId, que tambien se piden al central y a filiales sin
// sorteos): si el campo no existe, solo falla esta lectura y el boton no se muestra.
export const ventaTieneSorteoQuery = gql`
  query ($id: ID!, $sucId: ID) {
    data: venta(id: $id, sucId: $sucId) {
      id
      tieneSorteo
    }
  }
`;

// Quien cancelo la venta (central, V274.1). Consulta aparte por la misma razon que ventaTieneSorteoQuery: las
// listas tambien se piden a filiales, que no tienen el campo. Solo se manda al central.
export const ventaCancelacionQuery = gql`
  query ($id: ID!, $sucId: ID) {
    data: venta(id: $id, sucId: $sucId) {
      id
      cancelacion {
        id
        creadoEn
        usuario {
          id
          nickname
        }
      }
    }
  }
`;

//ventasPorCajaId

export const ventasPorCajaIdQuery = gql`
  query (
    $idVenta: ID
    $idCaja: ID!
    $page: Int
    $size: Int
    $asc: Boolean
    $sucId: ID
    $formaPago: ID
    $estado: VentaEstado
    $isDelivery: Boolean
    $monedaId: Int
    $conDescuento: Boolean
    $conAumento: Boolean
  ) {
    data: ventasPorCajaId(
      idVenta: $idVenta
      idCaja: $idCaja
      page: $page
      size: $size
      asc: $asc
      sucId: $sucId
      formaPago: $formaPago
      estado: $estado
      isDelivery: $isDelivery
      monedaId: $monedaId
      conDescuento: $conDescuento
      conAumento: $conAumento
    ) {
      getTotalPages
      getTotalElements
      getNumberOfElements
      isFirst
      isLast
      hasNext
      hasPrevious
      getContent {
        id
        sucursalId
        cliente {
          id
          persona {
            nombre
          }
        }
        estado
        creadoEn
        totalGs
        totalRs
        totalDs
        ventaObservacionList {
          id
        }
        delivery {
          id
          precio {
            valor
          }
          estado
          fechaConcluido
        }
      }
    }
  }
`;

export const ventaPorPeriodoQuery = gql`
  query ($inicio: String, $fin: String, $sucId: ID) {
    data: ventaPorPeriodo(inicio: $inicio, fin: $fin, sucId: $sucId) {
      valorGs
      valorRs
      valorDs
      valorTotalGs
      creadoEn
    }
  }
`;

export const countVentaQuery = gql`
  {
    data: countVenta
  }
`;

export const saveVentaItemQuery = gql`
  mutation saveVentaItem($entity: VentaItemInput!) {
    data: saveVentaItem(entity: $entity) {
      id
      sucursalId
    }
  }
`;

export const saveCobroDetalleQuery = gql`
  mutation saveCobroDetalle($entity: CobroDetalleInput!) {
    data: saveCobroDetalle(entity: $entity) {
      id
    }
  }
`;

export const deleteCobroDetalleQuery = gql`
  mutation deleteCobroDetalle($id: ID!, $sucId: ID) {
    deleteCobroDetalle(id: $id, sucId: $sucId)
  }
`;

export const ventaItemQuery = gql`
  query ($id: ID!, $sucId: ID) {
    data: ventaItem(id: $id, sucId: $sucId) {
      id
      sucursalId
      venta {
        id
        sucursalId
      }
    }
  }
`;

export const ventasGenericFilterQuery = gql`
  query (
    $idVenta: ID
    $idCaja: ID
    $page: Int
    $size: Int
    $asc: Boolean
    $sucId: ID
    $formaPago: ID
    $estado: VentaEstado
    $isDelivery: Boolean
    $monedaId: Int
    $conDescuento: Boolean
    $conAumento: Boolean
    $conObservacion: Boolean
    $clienteId: ID
    $fechaInicio: String
    $fechaFin: String
  ) {
    data: ventasGenericFilter(
      idVenta: $idVenta
      idCaja: $idCaja
      page: $page
      size: $size
      asc: $asc
      sucId: $sucId
      formaPago: $formaPago
      estado: $estado
      isDelivery: $isDelivery
      monedaId: $monedaId
      conDescuento: $conDescuento
      conAumento: $conAumento
      conObservacion: $conObservacion
      clienteId: $clienteId
      fechaInicio: $fechaInicio
      fechaFin: $fechaFin
    ) {
      getTotalPages
      getTotalElements
      getNumberOfElements
      isFirst
      isLast
      hasNext
      hasPrevious
      getContent {
        id
        sucursalId
        sucursal {
          id
          nombre
        }
        cliente {
          id
          persona {
            nombre
          }
        }
        formaPago {
          id
          descripcion
        }
        estado
        creadoEn
        totalGs
        totalRs
        totalDs
        usuario {
          id
          nickname
        }
        ventaObservacionList {
          id
        }
        delivery {
          id
          precio {
            valor
          }
          estado
          fechaConcluido
        }
      }
    }
  }
`;

export const reporteGenericVentasQuery = gql`
  query (
    $idVenta: ID
    $idCaja: ID
    $sucId: ID
    $formaPago: ID
    $estado: VentaEstado
    $isDelivery: Boolean
    $monedaId: Int
    $conDescuento: Boolean
    $conAumento: Boolean
    $conObservacion: Boolean
    $clienteId: ID
    $fechaInicio: String
    $fechaFin: String
    $usuarioId: ID
    $monedaSalidaId: ID
  ) {
    data: reporteGenericVentas(
      idVenta: $idVenta
      idCaja: $idCaja
      sucId: $sucId
      formaPago: $formaPago
      estado: $estado
      isDelivery: $isDelivery
      monedaId: $monedaId
      conDescuento: $conDescuento
      conAumento: $conAumento
      conObservacion: $conObservacion
      clienteId: $clienteId
      fechaInicio: $fechaInicio
      fechaFin: $fechaFin
      usuarioId: $usuarioId
      monedaSalidaId: $monedaSalidaId
    )
  }
`;

export const reporteGenericVentasDetalladoQuery = gql`
  query (
    $idVenta: ID
    $idCaja: ID
    $sucId: ID
    $formaPago: ID
    $estado: VentaEstado
    $isDelivery: Boolean
    $monedaId: Int
    $conDescuento: Boolean
    $conAumento: Boolean
    $conObservacion: Boolean
    $clienteId: ID
    $fechaInicio: String
    $fechaFin: String
    $usuarioId: ID
    $monedaSalidaId: ID
  ) {
    data: reporteGenericVentasDetallado(
      idVenta: $idVenta
      idCaja: $idCaja
      sucId: $sucId
      formaPago: $formaPago
      estado: $estado
      isDelivery: $isDelivery
      monedaId: $monedaId
      conDescuento: $conDescuento
      conAumento: $conAumento
      conObservacion: $conObservacion
      clienteId: $clienteId
      fechaInicio: $fechaInicio
      fechaFin: $fechaFin
      usuarioId: $usuarioId
      monedaSalidaId: $monedaSalidaId
    )
  }
`;

export const lucroPorFuncionarioQuery = gql`
  query lucroPorFuncionario(
    $fechaInicio: String
    $fechaFin: String
    $sucursalIdList: [ID]
    $usuarioId: ID!
    $usuarioIdList: [ID]
    $productoIdList: [ID]
    $subfamiliaId: ID
    $familiaId: ID
    $monedaSalidaId: ID
  ) {
    data: lucroPorFuncionario(
      fechaInicio: $fechaInicio
      fechaFin: $fechaFin
      sucursalIdList: $sucursalIdList
      usuarioId: $usuarioId
      usuarioIdList: $usuarioIdList
      productoIdList: $productoIdList
      subfamiliaId: $subfamiliaId
      familiaId: $familiaId
      monedaSalidaId: $monedaSalidaId
    )
  }
`;

export const lucroPorFuncionarioListQuery = gql`
  query lucroPorFuncionarioList(
    $fechaInicio: String
    $fechaFin: String
    $sucursalIdList: [ID]
    $usuarioIdList: [ID]
    $productoIdList: [ID]
    $subfamiliaId: ID
    $page: Int
    $size: Int
    $familiaId: ID
    $monedaSalidaId: ID
  ) {
    data: lucroPorFuncionarioList(
      fechaInicio: $fechaInicio
      fechaFin: $fechaFin
      sucursalIdList: $sucursalIdList
      usuarioIdList: $usuarioIdList
      productoIdList: $productoIdList
      subfamiliaId: $subfamiliaId
      page: $page
      size: $size
      familiaId: $familiaId
      monedaSalidaId: $monedaSalidaId
    ) {
      content {
        usuarioId
        nombreFuncionario
        cantidad
        costoTotal
        costoUnitario
        totalVenta
        lucro
        percent
        ventaMedia
        margen
        totalDescuento
        totalAumento
      }
      totalElements
      summary {
        cantidad
        costoTotal
        totalVenta
        lucro
        margen
        margenCosto
        totalDescuento
        totalAumento
      }
    }
  }
`;
