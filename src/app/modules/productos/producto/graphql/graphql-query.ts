import gql from "graphql-tag";

export const productosQuery = gql`
  {
    data: productos {
      id
      descripcion
      descripcionFactura
      garantia
      vencimiento
      diasVencimiento
      observacion
      cambiable
      imagenPrincipalMiniatura
      subfamilia {
        id
        descripcion
        familia {
          id
          descripcion
        }
      }
      costo {
        ultimoPrecioCompra
      }
      presentaciones {
        id
        principal
        codigos {
          id
          codigo
          principal
          activo
        }
        tipoPresentacion {
          id
          descripcion
        }
        cantidad
        imagenPrincipal
        precios {
          id
          precio
          tipoPrecio {
            id
            descripcion
          }
          principal
          activo
        }
      }
    }
  }
`;

export const productosExistenciaCostoQuery = gql`
  {
    data: productos {
      id
      descripcion
    }
  }
`;

export const productosExistenciaCostoSearch = gql`
  query ($texto: String) {
    data: productoSearch(texto: $texto) {
      id
    }
  }
`;

export const productoSearchPdv = gql`
  query ($texto: String, $offset: Int, $sucursalId: ID, $conStock: Boolean, $isEnvase: Boolean, $activo: Boolean) {
    data: productoSearch(
      texto: $texto
      offset: $offset
      sucursalId: $sucursalId
      conStock: $conStock
      isEnvase: $isEnvase
      activo: $activo
    ) {
      id
      balanza
      descripcion
      descripcionFactura
      iva
      garantia
      vencimiento
      diasVencimiento
      lote
      observacion
      codigoPrincipal
      precioPrincipal
      activo
      costo {
        costoMedio
        ultimoPrecioCompra
        cotizacion
        moneda {
          id
          denominacion
          simbolo
          cambio
        }
      }
      envase {
        id
        descripcion
      }
      # cambiable
      # presentaciones {
      #   id
      #   principal
      #   codigos {
      #     id
      #     codigo
      #     principal
      #     activo
      #   }
      #   tipoPresentacion {
      #     id
      #     descripcion
      #   }
      #   cantidad
      #   imagenPrincipal
      #   precios {
      #     id
      #     precio
      #     tipoPrecio {
      #       id
      #       descripcion
      #     }
      #     principal
      #     activo
      #   }
      # }
    }
  }
`;

/**
 * Solo el buscador de transferencias (#673): como `productoSearchPdv` más el orden por stock (mayor o menor) de
 * una sucursal.
 * Va aparte para que el POS (que puede consultar a la filial, sin este argumento) no cambie.
 */
export const productoSearchTransferencia = gql`
  query ($texto: String, $offset: Int, $sucursalId: ID, $conStock: Boolean, $isEnvase: Boolean, $activo: Boolean, $ordenStockSucursalId: ID, $ordenStockMayor: Boolean) {
    data: productoSearch(
      texto: $texto
      offset: $offset
      sucursalId: $sucursalId
      conStock: $conStock
      isEnvase: $isEnvase
      activo: $activo
      ordenStockSucursalId: $ordenStockSucursalId
      ordenStockMayor: $ordenStockMayor
    ) {
      id
      balanza
      descripcion
      descripcionFactura
      iva
      garantia
      vencimiento
      diasVencimiento
      lote
      observacion
      codigoPrincipal
      precioPrincipal
      activo
      costo {
        costoMedio
        ultimoPrecioCompra
        cotizacion
        moneda {
          id
          denominacion
          simbolo
          cambio
        }
      }
      envase {
        id
        descripcion
      }
    }
  }
`;

export const envaseSearchPdv = gql`
  query ($texto: String, $offset: Int, $isEnvase: Boolean) {
    data: productoSearch(texto: $texto, offset: $offset, isEnvase: $isEnvase) {
      id
      descripcion
      precioPrincipal
    }
  }
`;

export const productosSearch = gql`
  query ($texto: String) {
    data: productoSearch(texto: $texto) {
      id
      descripcion
      descripcionFactura
      iva
      unidadPorCaja
      balanza
      garantia
      ingrediente
      combo
      cambiable
      stock
      promocion
      vencimiento
      diasVencimiento
      costo {
        ultimoPrecioCompra
      }
      tipoConservacion
      subfamilia {
        id
        descripcion
        familia {
          id
          descripcion
        }
      }
    }
  }
`;

// La lista de productos pide además el costo en la moneda de costeo (#836); el buscador de compras y el de
// productos del proveedor siguen con la de siempre.
const searchProductoWithFiltersDoc = (costeo: string) => `
  query (
    $texto: String
    $codigo: String
    $activo: Boolean
    $stock: Boolean
    $balanza: Boolean
    $familia: ID
    $subfamilia: ID
    $vencimiento: Boolean
    $costoCero: Boolean
    $stockFiltro: String
    $sucursalId: ID
    $page: Int
    $size: Int
  ) {
    data: searchProductoWithFilters(
      texto: $texto
      codigo: $codigo
      activo: $activo
      stock: $stock
      balanza: $balanza
      familia: $familia
      subfamilia: $subfamilia
      vencimiento: $vencimiento
      costoCero: $costoCero
      stockFiltro: $stockFiltro
      sucursalId: $sucursalId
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
        descripcion
        lote
        costo {
          costoMedio
          ultimoPrecioCompra
          cotizacion
          moneda {
            id
            denominacion
            simbolo
            cambio
          }${costeo}
        }
        precioPrincipal
        codigoPrincipal
        activo
      }
    }
  }
`;

export const searchProductoWithFilters = gql(searchProductoWithFiltersDoc(''));

export const searchProductoWithFiltersCosteo = gql(searchProductoWithFiltersDoc(`
          monedaCosteo {
            id
            denominacion
            simbolo
            decimales
          }
          costoMedioCosteo
          ultimoPrecioCompraCosteo`));

export const productoStock = gql`
  query ($proId: ID!, $sucId: ID!) {
    data: productoPorSucursalStock(proId: $proId, sucId: $sucId)
  }
`;

// Existencia del producto en todas las sucursales de una vez.
//
// Preferir esta sobre productoStock cuando se necesita más de una sucursal del
// mismo producto: es un GROUP BY en el central en vez de un request por
// sucursal. Las sucursales sin movimientos no vienen en la lista —no hay filas
// que sumar—, así que el llamador las muestra en cero.
export const stockPorSucursales = gql`
  query ($proId: ID!) {
    data: stockPorSucursales(proId: $proId) {
      sucursalId
      cantidad
    }
  }
`;
export const productoStockCostoPorProducto = gql`
  query ($proId: ID!, $sucId: ID!) {
    data: costoPorProductolLastPorProductoId(proId: $proId) {
      sucursal {
        id
        nombre
      }
      producto {
        id
        descripcion
      }
      ultimoPrecioCompra
      ultimoPrecioVenta
      costoMedio
      cantMinima
      cantMaxima
      cantMedia
      movimientoStock {
        id
        cantidad
        proveedor {
          id
          persona {
            id
            nombre
          }
        }
      }
    }
  }
`;

export const productoExistenciaCostoPorProveedor = gql`
  query ($id: ID!, $texto: String) {
    data: productoPorProveedorId(id: $id, texto: $texto) {
      id
      descripcion
    }
  }
`;

export const productoPorCodigoQuery = gql`
  query ($texto: String) {
    data: productoPorCodigo(texto: $texto) {
      id
      balanza
      descripcion
      descripcionFactura
      iva
      garantia
      vencimiento
      diasVencimiento
      lote
      observacion
      cambiable
      imagenPrincipalMiniatura
      isEnvase
      costo {
        ultimoPrecioCompra
        costoMedio
      }
      envase {
        id
        descripcion
      }
      subfamilia {
        id
        descripcion
        familia {
          id
          descripcion
        }
      }
      presentaciones {
        id
        principal
        activo
        codigos {
          id
          codigo
          principal
          activo
        }
        tipoPresentacion {
          id
          descripcion
        }
        cantidad
        imagenPrincipal
        precios {
          reservado
          clientesReservadosIds
          id
          precio
          tipoPrecio {
            id
            descripcion
          }
          principal
          activo
        }
      }
      codigoPrincipal
    }
  }
`;

export const productoPorProveedor = gql`
  query ($id: ID!, $texto: String) {
    data: productoPorProveedorId(id: $id, texto: $texto) {
      id
      descripcion
      descripcionFactura
      iva
      cambiable
      unidadPorCaja
      balanza
      garantia
      ingrediente
      combo
      stock
      promocion
      vencimiento
      diasVencimiento
      costo {
        ultimoPrecioCompra
      }
      tipoConservacion
      subfamilia {
        id
        descripcion
        familia {
          id
          descripcion
        }
      }
    }
  }
`;

export const productoQuery = gql`
  query ($id: ID!) {
    data: producto(id: $id) {
      id
      descripcion
      descripcionFactura
      garantia
      balanza
      vencimiento
      diasVencimiento
      lote
      observacion
      cambiable
      imagenPrincipalMiniatura
      imagenPrincipalMediana
      iva
      stock
      isEnvase
      codigoPrincipal
      precioPrincipal
      activo
      creadoEn
      envase {
        id
        descripcion
      }
      subfamilia {
        id
        nombre
        descripcion
        activo
        creadoEn
        usuario {
          id
        }
        familia {
          id
          nombre
          descripcion
          activo
          creadoEn
          usuario {
            id
          }
        }
      }
      presentaciones {
        id
        descripcion
        principal
        cantidad
        activo
        codigos {
          id
          codigo
          principal
          activo
        }
        tipoPresentacion {
          id
          descripcion
        }
        imagenPrincipal
        precioPrincipal {
          precio
        }
        precios {
          reservado
          clientesReservadosIds
          id
          precio
          tipoPrecio {
            id
            descripcion
          }
          principal
          activo
        }
        codigoPrincipal {
          codigo
        }
      }
      costo {
        id
        ultimoPrecioCompra
        costoMedio
        cotizacion
        moneda {
          id
          denominacion
          simbolo
          cambio
        }
      }
    }
  }
`;

/**
 * Solo las presentaciones del producto, para desplegar una fila del buscador (transferencias, PDV).
 * El subárbol es el mismo de productoQuery; lo que se deja afuera es lo del producto que el buscador
 * no muestra, sobre todo las fotos del producto: casi ninguna tiene tamaño mediano y el central
 * mandaba la ORIGINAL en base64 (cientos de KB) cada vez que se desplegaba una fila.
 */
export const productoPresentacionesQuery = gql`
  query ($id: ID!) {
    data: producto(id: $id) {
      id
      presentaciones {
        id
        descripcion
        principal
        cantidad
        activo
        codigos {
          id
          codigo
          principal
          activo
        }
        tipoPresentacion {
          id
          descripcion
        }
        imagenPrincipal
        precioPrincipal {
          precio
        }
        precios {
          reservado
          clientesReservadosIds
          id
          precio
          tipoPrecio {
            id
            descripcion
          }
          principal
          activo
        }
        codigoPrincipal {
          codigo
        }
      }
    }
  }
`;

export const productoUltimasComprasQuery = gql`
  query ($id: ID!) {
    data: producto(id: $id) {
      id
      descripcion
      productoUltimasCompras {
        cantidad
        precio
        creadoEn
        moneda {
          id
          denominacion
          simbolo
        }
        cotizacion
        presentacionEnNota {
          id
          cantidad
          tipoPresentacion {
            descripcion
          }
        }
        pedido {
          id
          proveedor {
            persona {
              nombre
            }
          }
        }
      }
    }
  }
`;

export const saveProducto = gql`
  mutation saveProducto($entity: ProductoInput!) {
    data: saveProducto(producto: $entity) {
      id
      descripcion
      descripcionFactura
      iva
      unidadPorCaja
      unidadPorCajaSecundaria
      balanza
      garantia
      ingrediente
      combo
      cambiable
      stock
      promocion
      vencimiento
      diasVencimiento
      lote
      costo {
        ultimoPrecioCompra
        costoMedio
      }
      tipoConservacion
      subfamilia {
        id
        descripcion
        nombre
        familia {
          id
          descripcion
          nombre
        }
        subfamiliaList {
          id
          nombre
          descripcion
        }
      }
    }
  }
`;

export const deleteProductoQuery = gql`
  mutation deleteProducto($id: ID!) {
    deleteProducto(id: $id)
  }
`;

export const saveImagenProductoQuery = gql`
  mutation saveImagenProducto($image: String!, $filename: String!) {
    saveImagenProducto(image: $image, filename: $filename)
  }
`;

export const printProductoPorId = gql`
  query ($id: ID!) {
    data: printProducto(id: $id) {
      id
    }
  }
`;

export const productoParaPedidoQuery = gql`
  query ($id: ID!) {
    data: producto(id: $id) {
      id
      descripcion
      descripcionFactura
      garantia
      vencimiento
      diasVencimiento
      observacion
      cambiable
      imagenPrincipalMiniatura
      imagenPrincipalMediana
      iva
      stock
      presentaciones {
        id
        descripcion
        principal
        cantidad
        codigos {
          id
          codigo
          principal
          activo
        }
        tipoPresentacion {
          id
          descripcion
        }
        imagenPrincipal
        precioPrincipal {
          precio
        }
        precios {
          id
          precio
          tipoPrecio {
            id
            descripcion
          }
          principal
          activo
        }
        codigoPrincipal {
          codigo
        }
      }
      costo {
        id
        movimientoStock {
          id
        }
        ultimoPrecioCompra
        ultimoPrecioVenta
        costoMedio
        cotizacion
        moneda {
          id
          denominacion
          simbolo
          cambio
        }
        existencia
      }
    }
  }
`;

export const exportarReporteQuery = gql`
  query ($texto: String) {
    data: exportarReporte(texto: $texto)
  }
`;

export const findByPdvGrupoProductoQuery = gql`
  query ($id: ID!) {
    data: findByPdvGrupoProductoId(id: $id) {
      id
      descripcion
      descripcionFactura
      garantia
      vencimiento
      diasVencimiento
      observacion
      cambiable
      imagenPrincipalMiniatura
      iva
      stock
      isEnvase
      costo {
        ultimoPrecioCompra
      }
      envase {
        id
        descripcion
        precioPrincipal
      }
      presentaciones {
        id
        descripcion
        principal
        cantidad
        codigos {
          id
          codigo
          principal
          activo
        }
        tipoPresentacion {
          id
          descripcion
        }
        imagenPrincipal
        precios {
          reservado
          clientesReservadosIds
          id
          precio
          tipoPrecio {
            id
            descripcion
          }
          principal
          activo
        }
        codigoPrincipal {
          codigo
        }
      }
    }
  }
`;

export const lucroPorProductoQuery = gql`
  query lucroPorProducto(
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
    data: lucroPorProducto(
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

export const imprimirCodigoBarraQuery = gql`
  query imprimirCodigoBarra($codigoId: ID) {
    data: imprimirCodigoBarra(codigoId: $codigoId)
  }
`;

export const productoDescripcionExistsQuery = gql`
  query ($descripcion: String) {
    data: productoDescripcionExists(descripcion: $descripcion)
  }
`;

export const exportarReporteConFiltrosQuery = gql`
    query (
      $texto: String, 
      $codigo: Boolean, 
      $activo: Boolean, 
      $stock: Boolean, 
      $balanza: Boolean, 
      $vencimiento: Boolean, 
      $costoCero: Boolean, 
      $familiaId: ID, 
      $subfamiliaId: ID, 
      $stockFiltro: String, 
      $sucursalId: ID, 
      $usuarioId: ID, 
      $usuario: String
    ) {
      data: exportarReporteConFiltros(
        texto: $texto, 
        codigo: $codigo, 
        activo: $activo, 
        stock: $stock, 
        balanza: $balanza, 
        vencimiento: $vencimiento, 
        costoCero: $costoCero, 
        familiaId: $familiaId, 
        subfamiliaId: $subfamiliaId, 
        stockFiltro: $stockFiltro, 
        sucursalId: $sucursalId, 
        usuarioId: $usuarioId, 
        usuario: $usuario
      )
    }
  `;

  export const lucroPorProductoListQuery = gql`
    query lucroPorProductoList(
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
       data: lucroPorProductoList(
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
          productoId
          descripcion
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
          totalDescuento
          totalAumento
          ventaMedia
          costoUnitario
        }
      }
    }
  `;
