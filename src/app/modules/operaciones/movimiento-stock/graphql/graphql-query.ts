import gql from "graphql-tag";

export const movimientosQuery = gql`
  {
    data: movimientos {
      id
      sucursalId
      producto {
        id
        descripcion
      }
      tipoMovimiento
      referencia
      creadoEn
      usuario {
        id
      }
      cantidad
      estado
      sucursal {
        id
      }
    }
  }
`;

export const movimientoQuery = gql`
  query ($id: ID!) {
    data: movimiento(id: $id) {
      id
      sucursalId
      producto {
        id
        descripcion
      }
      tipoMovimiento
      referencia
      creadoEn
      usuario {
        id
      }
      cantidad
      estado
      sucursal {
        id
      }
    }
  }
`;

export const movimientoPorFechaQuery = gql`
  query ($inicio: String, $fin: String) {
    data: movimientoStockByFecha(inicio: $inicio, fin: $fin) {
      id
      sucursalId
      producto {
        id
        descripcion
      }
      tipoMovimiento
      referencia
      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
      cantidad
      estado
      sucursal {
        id
      }
    }
  }
`;

export const saveMovimiento = gql`
  mutation saveMovimiento($entity: MovimientoInput!) {
    data: saveMovimiento(movimiento: $entity) {
      id
      sucursalId
      producto {
        id
        descripcion
      }
      tipoMovimiento
      referencia
      creadoEn
      usuario {
        id
      }
      cantidad
      estado
      sucursal {
        id
      }
    }
  }
`;

export const deleteMovimientoQuery = gql`
  mutation deleteMovimiento($id: ID!) {
    deleteMovimiento(id: $id)
  }
`;

export const stockPorProductoQuery = gql`
  query ($id: ID!, $sucId: ID) {
    data: stockPorProducto(id: $id, sucId: $sucId)
  }
`;

export const findMovimientoStockByFiltersQuery = gql`
  query (
    $inicio: String
    $fin: String
    $sucursalList: [ID]
    $productoId: ID
    $tipoMovimientoList: [TipoMovimiento]
    $usuarioId: ID
    $page: Int
    $size: Int
  ) {
    data: findMovimientoStockByFilters(
      inicio: $inicio
      fin: $fin
      sucursalList: $sucursalList
      productoId: $productoId
      tipoMovimientoList: $tipoMovimientoList
      usuarioId: $usuarioId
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
        producto {
          id
          descripcion
        }
        tipoMovimiento
        referencia
        creadoEn
        usuario {
          id
          nickname
        }
        cantidad
        estado
        proveedor {
          id
        }
        sucursalId
        sucursal {
          id
          nombre
        }
      }
    }
  }
`;

export const findStockWithFiltersQuery = gql`
  query (
    $inicio: String
    $fin: String
    $sucursalList: [ID]
    $productoId: ID
    $tipoMovimientoList: [TipoMovimiento]
    $usuarioId: ID
  ) {
    data: findStockWithFilters(
      inicio: $inicio
      fin: $fin
      sucursalList: $sucursalList
      productoId: $productoId
      tipoMovimientoList: $tipoMovimientoList
      usuarioId: $usuarioId
    )
  }
`;

export const findStockPorTipoMovimientoQuery = gql`
  query (
    $inicio: String
    $fin: String
    $sucursalList: [ID]
    $productoId: ID
    $tipoMovimientoList: [TipoMovimiento]
    $usuarioId: ID
  ) {
    data: findStockPorTipoMovimiento(
      inicio: $inicio
      fin: $fin
      sucursalList: $sucursalList
      productoId: $productoId
      tipoMovimientoList: $tipoMovimientoList
      usuarioId: $usuarioId
    ){
      tipoMovimiento
      stock
    }
  }
`;

export const saveMovimientoStockMutationQuery = gql`
    mutation saveMovimientoStock($movimientoStock: MovimientoStockInput!) {
      data: saveMovimientoStock(movimientoStock: $movimientoStock) {
        id
        sucursalId
        producto {
          id
          descripcion
        }
        tipoMovimiento
        referencia
        cantidad
        estado
        creadoEn
        usuario {
          id
          persona {
            nombre
          }
        }
        sucursal {
          id
          nombre
        }
      }
    }
  `;

export const stockPrevioAjusteQuery = gql`
  query getStockPrevioAjuste($productoId: ID!, $movimientoId: ID!, $sucursalId: ID!) {
    data: stockByProductoIdExeptMovimientoId(productoId: $productoId, movimientoId: $movimientoId, sucursalId: $sucursalId)
  }
`;

export const stockAntesDeFechaQuery = gql`
  query getStockAntesDeFecha($productoId: ID!, $sucursalId: ID!, $fecha: String!) {
    data: stockByProductoIdAntesDeFecha(productoId: $productoId, sucursalId: $sucursalId, fecha: $fecha)
  }
`;
/**
 * Insumos de la cantidad sugerida de un producto en varias sucursales, en una sola consulta.
 *
 * Reemplaza a `findMovimientoStockByFilters` con `size: 1000`, que el diálogo de ítem de compra
 * llamaba dos veces encadenadas por cada distribución. El central agrupa y devuelve los cuatro
 * números que la cuenta necesita; las filas nunca hacían falta.
 */
export const cantidadSugeridaPorSucursalesQuery = gql`
  query (
    $productoId: ID!
    $inicio: String!
    $fin: String!
    $sucursalList: [ID]
  ) {
    data: cantidadSugeridaPorSucursales(
      productoId: $productoId
      inicio: $inicio
      fin: $fin
      sucursalList: $sucursalList
    ) {
      sucursalId
      totalVentas
      cantidadCompras
      primeraCompra
      ultimaCompra
    }
  }
`;

export const reporteMovimientosProductoQuery = gql`
  query ($inicio: String!, $fin: String!, $sucursalList: [ID], $productoId: ID!, $tipoMovimientoList: [TipoMovimiento], $usuarioId: ID) {
    data: reporteMovimientosProducto(inicio: $inicio, fin: $fin, sucursalList: $sucursalList, productoId: $productoId, tipoMovimientoList: $tipoMovimientoList, usuarioId: $usuarioId)
  }
`;
