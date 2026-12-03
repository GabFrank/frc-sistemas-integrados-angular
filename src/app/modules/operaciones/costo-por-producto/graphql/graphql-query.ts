import gql from "graphql-tag";

export const costosPorProductoIdQuery = gql`
  query ($id: ID!, $page: Int, $size: Int) {
    data: costosPorProductoId(id: $id, page: $page, size: $size) {
      getTotalPages
      getTotalElements
      getNumberOfElements
      isFirst
      isLast
      hasNext
      hasPrevious
      getContent {
        id
        sucursal {
          id
        }
        producto {
          id
          descripcion
        }
        movimientoStock {
          id
          referencia
          tipoMovimiento
        }
        ultimoPrecioCompra
        ultimoPrecioVenta
        costoMedio
        moneda {
          id
        }
        cotizacion
        existencia
        creadoEn
        usuario {
          id
        }
      }
    }
  }
`;

export const costoQuery = gql`
  query ($id: ID!) {
    data: costo(id: $id) {
      id
      sucursal {
        id
      }
      producto {
        id
        descripcion
      }
      movimientoStock {
        id
        referencia
        tipoMovimiento
      }
      ultimoPrecioCompra
      ultimoPrecioVenta
      costoMedio
      moneda {
        id
      }
      cotizacion
      existencia
      creadoEn
      usuario
    }
  }
`;

export const saveCostoPorProductoMutation = gql`
  mutation saveCostoPorProducto($costoPorProducto: CostoPorProductoInput!) {
    data: saveCostoPorProducto(costoPorProducto: $costoPorProducto) {
      id
      sucursal {
        id
        nombre
      }
      producto {
        id
        descripcion
      }
      movimientoStock {
        id
        referencia
        tipoMovimiento
      }
      ultimoPrecioCompra
      ultimoPrecioVenta
      costoMedio
      moneda {
        id
      }
      cotizacion
      existencia
      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
    }
  }
`;

/**
 * Costo del producto en la moneda de costeo. Va aparte de las consultas de costo de siempre: contra
 * un central sin estos campos falla esta sola y la pantalla sigue mostrando el costo de la empresa.
 */
export const costoCosteoDeProductoQuery = gql`
  query ($id: ID!) {
    data: producto(id: $id) {
      id
      costo {
        id
        monedaCosteo {
          id
          denominacion
          simbolo
          decimales
        }
        costoMedioCosteo
        ultimoPrecioCompraCosteo
      }
    }
  }
`;

/**
 * Cotización de compras con que el central convierte un ajuste de costo cargado en la moneda de costeo
 * (#836). Va aparte de costoCosteoDeProductoQuery: contra un central sin el campo falla esta sola, el
 * diálogo queda en la moneda de la empresa y la referencia en la moneda de costeo sigue a la vista.
 */
export const cotizacionAjusteCostoQuery = gql`
  query ($id: ID!) {
    data: producto(id: $id) {
      id
      costo {
        id
        cotizacionCompraCosteo
      }
    }
  }
`;
