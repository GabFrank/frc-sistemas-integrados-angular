import gql from "graphql-tag";

export const retirosQuery = gql`
  query ($page: Int, $size: Int, $sucId: ID) {
    data: retiros(page: $page, size: $size, sucId: $sucId) {
      id
      responsable {
        id
      }
      estado
      observacion
      cajaSalida {
        id
      }
      cajaEntrada {
        id
      }
      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
      retiroGs
      retiroRs
      retiroDs
    }
  }
`;

export const retiroQuery = gql`
  query ($id: ID!, $sucId: ID) {
    data: retiro(id: $id, sucId: $sucId) {
      id
      responsable {
        id
      }
      estado
      observacion
      cajaSalida {
        id
      }
      cajaEntrada {
        id
      }
      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
      retiroGs
      retiroRs
      retiroDs
    }
  }
`;

export const retiroListPorCajaSalidaIdQuery = gql`
  query ($id: ID!, $sucId: ID) {
    data: retiroListPorCajaSalidaId(id: $id, sucId: $sucId) {
      id
      responsable {
        id
        persona {
          nombre
        }
      }
      estado
      observacion
      cajaSalida {
        id
      }
      cajaEntrada {
        id
      }
      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
      retiroGs
      retiroRs
      retiroDs
    }
  }
`;

export const saveRetiro = gql`
  mutation saveRetiro(
    $entity: RetiroInput!
    $retiroDetalleInputList: [RetiroDetalleInput]
    $printerName: String
    $local: String
  ) {
    data: saveRetiro(
      retiro: $entity
      retiroDetalleInputList: $retiroDetalleInputList
      printerName: $printerName
      local: $local
    ) {
      id
      responsable {
        id
      }
      estado
      observacion
      cajaSalida {
        id
      }
      cajaEntrada {
        id
      }
      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
      retiroGs
      retiroRs
      retiroDs
    }
  }
`;

/**
 * saveRetiro para "Imprimir desde esta PC": la filial guarda y no imprime; el ticket se pide con
 * ticketEscpos(RETIRO). Documento aparte: el de arriba no cambia.
 */
export const saveRetiroCliente = gql`
  mutation saveRetiroCliente(
    $entity: RetiroInput!
    $retiroDetalleInputList: [RetiroDetalleInput]
    $local: String
  ) {
    data: saveRetiro(
      retiro: $entity
      retiroDetalleInputList: $retiroDetalleInputList
      local: $local
      imprimirEnCliente: true
    ) {
      id
      responsable {
        id
      }
      estado
      observacion
      cajaSalida {
        id
      }
      cajaEntrada {
        id
      }
      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
      retiroGs
      retiroRs
      retiroDs
    }
  }
`;

export const reimprimirRetiro = gql`
  query reimprimirRetiro(
    $id: ID!
    $printerName: String
    $local: String
    $sucId: ID
  ) {
    data: reimprimirRetiro(
      id: $id
      printerName: $printerName
      local: $local
      sucId: $sucId
    )
  }
`;

export const deleteRetiroQuery = gql`
  mutation deleteRetiro($id: ID!, $sucId: ID) {
    deleteRetiro(id: $id, sucId: $sucId)
  }
`;

export const cancelarRetiroQuery = gql`
  mutation cancelarRetiro($id: ID!, $sucId: ID, $cancelar: Boolean) {
    data: cancelarRetiro(id: $id, sucId: $sucId, cancelar: $cancelar)
  }
`;

export const filterRetirosQuery = gql`
  query (
    $id: ID
    $cajaId: ID
    $sucId: ID
    $responsableId: ID
    $cajeroId: ID
    $page: Int
    $size: Int
  ) {
    data: filterRetiros(
      id: $id
      cajaId: $cajaId
      sucId: $sucId
      responsableId: $responsableId
      cajeroId: $cajeroId
      page: $page
      size: $size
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
        responsable {
          id
          persona {
            nombre
          }
        }
        estado
        observacion
        cajaSalida {
          id
          sucursalId
        }
        cajaEntrada {
          id
          sucursalId
        }
        creadoEn
        usuario {
          id
          persona {
            nombre
          }
          nickname
        }
        retiroGs
        retiroRs
        retiroDs
        cajaVirtualId
        movimientoCajaVirtualId
        sucursal {
          nombre
        }
      }
    }
  }
`;

export const retirosFlotantesQuery = gql`
  query ($sucId: ID, $cajaId: ID, $desde: String, $hasta: String, $page: Int, $size: Int) {
    data: retirosFlotantes(sucId: $sucId, cajaId: $cajaId, desde: $desde, hasta: $hasta, page: $page, size: $size) {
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
        responsable {
          id
          persona {
            nombre
          }
        }
        estado
        cajaSalida {
          id
          sucursalId
        }
        creadoEn
        retiroGs
        retiroRs
        retiroDs
        cajaVirtualId
        movimientoCajaVirtualId
        retiroDetalleList {
          id
          cantidad
          moneda { id denominacion simbolo decimales }
        }
        sucursal {
          nombre
        }
      }
    }
  }
`;

/**
 * Los flotantes que puede recibir una caja mayor. Va en un documento aparte y solo lo usa el rol acotado:
 * así un central que todavía no conoce el argumento no le rompe el listado al resto.
 */
export const retirosFlotantesDeCajaQuery = gql`
  query ($sucId: ID, $cajaId: ID, $desde: String, $hasta: String, $page: Int, $size: Int, $cajaVirtualDestinoId: ID) {
    data: retirosFlotantes(sucId: $sucId, cajaId: $cajaId, desde: $desde, hasta: $hasta, page: $page, size: $size, cajaVirtualDestinoId: $cajaVirtualDestinoId) {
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
        responsable {
          id
          persona {
            nombre
          }
        }
        estado
        cajaSalida {
          id
          sucursalId
        }
        creadoEn
        retiroGs
        retiroRs
        retiroDs
        cajaVirtualId
        movimientoCajaVirtualId
        retiroDetalleList {
          id
          cantidad
          moneda { id denominacion simbolo decimales }
        }
        sucursal {
          nombre
        }
      }
    }
  }
`;

/** Retiros de una caja del PDV que ya se procesaron (aviso del diálogo de ingreso a caja mayor). */
export const retirosIngresadosDeCajaQuery = gql`
  query ($cajaId: ID!, $sucId: ID, $cajaVirtualDestinoId: ID) {
    data: retirosIngresadosDeCaja(cajaId: $cajaId, sucId: $sucId, cajaVirtualDestinoId: $cajaVirtualDestinoId) {
      retiroId
      sucursalId
      sucursalNombre
      cajaSalidaId
      cajaVirtualId
      cajaVirtualNombre
      movimientoId
      usuario
      ingresadoEn
      retiroGs
      retiroRs
      retiroDs
    }
  }
`;

/** Cajas del PDV sin retiros con ese número (cerradas sin ingresar, o ya ingresadas sin retiro). */
export const cajasSinRetiroQuery = gql`
  query ($cajaId: ID!, $sucId: ID, $cajaVirtualDestinoId: ID) {
    data: cajasSinRetiro(cajaId: $cajaId, sucId: $sucId, cajaVirtualDestinoId: $cajaVirtualDestinoId) {
      cajaId
      sucursalId
      sucursalNombre
      cajero
      fechaCierre
      abierta
      cajaVirtualNombre
      usuario
      ingresadoEn
      montoGs
      montoRs
      montoDs
    }
  }
`;

export const ingresarCajaSinRetiroMutation = gql`
  mutation ingresarCajaSinRetiro($cajaId: ID!, $sucId: ID!, $cajaVirtualId: ID!, $montos: [MontoMonedaCajaInput!]!,
                                 $observacion: String) {
    data: ingresarCajaSinRetiro(cajaId: $cajaId, sucId: $sucId, cajaVirtualId: $cajaVirtualId, montos: $montos,
                                observacion: $observacion)
  }
`;

export const ingresarRetiroACajaMayorMutation = gql`
  mutation ingresarRetiroACajaMayor($retiroId: ID!, $sucId: ID!, $cajaVirtualId: ID!) {
    data: ingresarRetiroACajaMayor(retiroId: $retiroId, sucId: $sucId, cajaVirtualId: $cajaVirtualId) {
      id
      sucursalId
      movimientoCajaVirtualId
      cajaVirtualId
    }
  }
`;
