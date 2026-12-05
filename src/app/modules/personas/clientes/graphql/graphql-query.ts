import gql from "graphql-tag";

export const clientesQuery = gql`
  {
    clientes {
      id
      persona {
        id
        nombre
      }
      nombre
      credito
      contactos {
        id
        telefono
      }
      usuario {
        id
        nickname
      }
    }
  }
`;

export const clientesSearchByPersona = gql`
  query ($texto: String) {
    data: clientePorPersona(texto: $texto) {
      id
      persona {
        id
        nombre
        direccion
      }
      tipo
      nombre
      credito
      creadoEn
      usuario {
        id
        nickname
      }
      saldo
      codigo
      sucursal {
        id
      }
      tributa
      verificadoSet
      activo
      contactos {
        id
        telefono
      }
    }
  }
`;

export const clientePorPersonaDocumento = gql`
  query ($texto: String) {
    data: clientePorPersonaDocumento(texto: $texto) {
      id
      persona {
        id
        nombre
        direccion
        email
      }
      tipo
      nombre
      documento
      credito
      creadoEn
      usuario {
        id
        nickname
      }
      saldo
      codigo
      sucursal {
        id
      }
      tributa
      verificadoSet
      activo
      contactos {
        id
        telefono
      }
    }
  }
`;

export const clientePorPersonaDocumentoDetallado = gql`
  query ($texto: String) {
    data: clientePorPersonaDocumentoDetallado(texto: $texto) {
      exito
      warnings
      errores
      cliente {
        id
        persona {
          id
          nombre
          direccion
          email
          documento
        }
        tipo
        nombre
        credito
        descuentoTopePorcentaje
        descuentoTopeEfectivo
        grupoPrincipal {
          id
          nombre
        }
        creadoEn
        usuario {
          id
          nickname
        }
        saldo
        codigo
        sucursal {
          id
        }
        tributa
        verificadoSet
        activo
        contactos {
          id
          telefono
        }
      }
      datosBasicos {
        ruc
        razonSocial
        direccion
        estado
        estadoContribuyente
        tributa
        tipoContribuyente
        telefono
        nombreFantasia
        dv
      }
    }
  }
`;

export const clienteConFiltros = gql`
  query ($texto: String, $tipo: TipoCliente, $page: Int, $size: Int, $grupoConvenioId: ID, $soloPrincipal: Boolean) {
    data: onSearchWithFilters(
      texto: $texto
      tipo: $tipo
      page: $page
      size: $size
      grupoConvenioId: $grupoConvenioId
      soloPrincipal: $soloPrincipal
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
        persona {
          id
          nombre
          apodo
          telefono
          email
          direccion
          documento
          nacimiento
        }
        nombre
        credito
        limiteCreditoEfectivo
        descuentoTopePorcentaje
        descuentoTopeEfectivo
        grupoPrincipal {
          id
          nombre
        }
        saldo
        codigo
        tipo
        contactos {
          id
          telefono
        }
        creadoEn
        usuario {
          id
          nickname
        }
        tributa
        verificadoSet
        sucursal {
          id
        }
      }
    }
  }
`;

export const clienteSearchByPersonaId = gql`
  query ($id: ID) {
    data: clientePorPersonaId(id: $id) {
      id
      persona {
        id
        nombre
      }
      nombre
      credito
      limiteCreditoEfectivo
      descuentoTopePorcentaje
      descuentoTopeEfectivo
      grupoPrincipal {
        id
        nombre
      }
      contactos {
        id
        telefono
      }
      saldo
      tipo
      codigo
      usuario {
        id
        nickname
      }
    }
  }
`;

export const clientePorPersonaIdFromServer = gql`
  query ($id: ID) {
    data: clientePorPersonaIdFromServer(id: $id) {
      id
      persona {
        id
        nombre
      }
      nombre
      credito
      contactos {
        id
        telefono
      }
      saldo
      tipo
      codigo
      usuario {
        id
        nickname
      }
    }
  }
`;

export const clientesSearchByTelefono = gql`
  query ($texto: String) {
    data: clientePorTelefono(texto: $texto) {
      id
      persona {
        id
        nombre
      }
      nombre
      credito
      contactos {
        id
        telefono
      }
      usuario {
        id
        nickname
      }
    }
  }
`;

export const clienteQuery = gql`
  query ($id: ID!) {
    data: cliente(id: $id) {
      id
      persona {
        id
        nombre
        apodo
        telefono
        email
        direccion
        documento
        nacimiento
      }
      nombre
      credito
      descuentoTopePorcentaje
      descuentoTopeEfectivo
      grupoPrincipal {
        id
        nombre
      }
      tipo
      contactos {
        id
        telefono
      }
      usuario {
        id
        nickname
      }
    }
  }
`;

export const saveCliente = gql`
  mutation saveCliente($entity: ClienteInput!) {
    data: saveCliente(cliente: $entity) {
      id
      persona {
        id
        nombre
        apodo
        telefono
        email
        direccion
        documento
        nacimiento
      }
      nombre
      credito
      saldo
      tipo
      contactos {
        id
        telefono
      }
      creadoEn
      usuario {
        id
        nickname
      }
    }
  }
`;

export const saveClienteDescuentoTope = gql`
  mutation saveClienteDescuentoTope($clienteId: ID!, $porcentaje: Float) {
    data: saveClienteDescuentoTope(clienteId: $clienteId, porcentaje: $porcentaje) {
      id
      descuentoTopePorcentaje
      descuentoTopeEfectivo
    }
  }
`;

export const deleteClienteQuery = gql`
  mutation deleteCliente($id: ID!) {
    deleteCliente(id: $id)
  }
`;

export const consultaRuc = gql`
  query ($ruc: String) {
    data: consultaRuc(ruc: $ruc) {
      procesamientoCorrecto
      mensajeProcesamiento
      ruc
      dv
      estado
      nombre
      direccion
    }
  }
`;
