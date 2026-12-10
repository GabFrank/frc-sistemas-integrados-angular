import gql from "graphql-tag";

// ===== QUERIES =====

export const pedidoQuery = gql`
  query ($id: ID!) {
    data: pedido(id: $id) {
      id
      vendedor {
        id
        persona {
          nombre
          documento
        }
      }
      proveedor {
        id
        persona {
          nombre
          documento
        }
      }
      formaPago {
        id
        descripcion
      }
      moneda {
        id
        denominacion
        simbolo
        cambio
      }
      cotizacion
      plazoCredito
      observacionFormaPago

      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
      sucursalEntregaList {
        sucursal {
          id
          nombre
        }
      }
      sucursalInfluenciaList {
        sucursal {
          id
          nombre
        }
      }
      procesoEtapas {
        id
        tipoEtapa
        estadoEtapa
        fechaInicio
        fechaFin
        usuarioInicio {
          id
          persona {
            nombre
          }
        }
        creadoEn
      }
      montoTotal
    }
  }
`;

export const pedidosQuery = gql`
  query ($page: Int!, $size: Int!) {
    data: pedidos(page: $page, size: $size) {
      id
      vendedor {
        id
        persona {
          nombre
          documento
        }
      }
      proveedor {
        id
        persona {
          nombre
          documento
        }
      }
      formaPago {
        id
        descripcion
      }
      moneda {
        id
        denominacion
        simbolo
        cambio
      }
      cotizacion
      plazoCredito
      observacionFormaPago

      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
      procesoEtapas {
        id
        tipoEtapa
        estadoEtapa
        fechaInicio
        fechaFin
        usuarioInicio {
          id
          persona {
            nombre
          }
        }
        creadoEn
      }
    }
  }
`;

export const etapaActualDelPedidoQuery = gql`
  query ($pedidoId: ID!) {
    data: etapaActualDelPedido(pedidoId: $pedidoId)
  }
`;

// ===== MUTATIONS =====

export const savePedidoMutation = gql`
  mutation savePedido($input: PedidoInput!) {
    data: savePedido(input: $input) {
      id
      vendedor {
        id
        persona {
          nombre
          documento
        }
      }
      proveedor {
        id
        persona {
          nombre
          documento
        }
      }
      formaPago {
        id
        descripcion
      }
      moneda {
        id
        denominacion
        simbolo
        cambio
      }
      cotizacion
      plazoCredito
      observacionFormaPago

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
// those are the inputs: entity:PedidoInput!, fechaEntregaList: [String], sucursalEntregaList: [Int], sucursalInfluenciaList: [Int], usuarioId: Int
export const savePedidoFullMutation = gql`
  mutation savePedidoFull(
    $entity: PedidoInput!
    $fechaEntregaList: [String]
    $sucursalEntregaList: [Int]
    $sucursalInfluenciaList: [Int]
    $usuarioId: Int
  ) {
    data: savePedidoFull(
      entity: $entity
      fechaEntregaList: $fechaEntregaList
      sucursalEntregaList: $sucursalEntregaList
      sucursalInfluenciaList: $sucursalInfluenciaList
      usuarioId: $usuarioId
    ) {
      id
      vendedor {
        id
        persona {
          nombre
          documento
        }
      }
      proveedor {
        id
        persona {
          nombre
          documento
        }
      }
      formaPago {
        id
        descripcion
      }
      moneda {
        id
        denominacion
        simbolo
        cambio
      }
      cotizacion
      plazoCredito
      observacionFormaPago

      creadoEn
      usuario {
        id
        persona {
          nombre
        }
      }
      sucursalEntregaList {
        sucursal {
          id
          nombre
        }
      }
      sucursalInfluenciaList {
        sucursal {
          id
          nombre
        }
      }
      procesoEtapas {
        id
        tipoEtapa
        estadoEtapa
        fechaInicio
        fechaFin
        usuarioInicio {
          id
          persona {
            nombre
          }
        }
        creadoEn
      }
    }
  }
`;

export const finalizarCreacionPedidoMutation = gql`
  mutation finalizarCreacionPedido($pedidoId: ID!) {
    data: finalizarCreacionPedido(pedidoId: $pedidoId) {
      id

      creadoEn
    }
  }
`;

export const revertirEtapaCreacionMutation = gql`
  mutation revertirEtapaCreacion($pedidoId: ID!) {
    data: revertirEtapaCreacion(pedidoId: $pedidoId) {
      id
      creadoEn
      procesoEtapas {
        id
        tipoEtapa
        estadoEtapa
        fechaInicio
        fechaFin
      }
    }
  }
`;

export const deletePedidoMutation = gql`
  mutation deletePedido($id: ID!) {
    data: deletePedido(id: $id)
  }
`;

// ===== PEDIDO ITEM DISTRIBUCION QUERIES =====

export const pedidoItemDistribucionQuery = gql`
  query ($id: ID!) {
    data: pedidoItemDistribucion(id: $id) {
      id
      pedidoItem {
        id
        cantidadSolicitada
        distribucionConcluida
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
        direccion
      }
      sucursalEntrega {
        id
        nombre
        direccion
      }
      cantidadAsignada
    }
  }
`;

export const pedidoItemDistribucionesByPedidoItemIdQuery = gql`
  query ($pedidoItemId: ID!) {
    data: pedidoItemDistribucionPorPedidoItem(pedidoItemId: $pedidoItemId) {
      id
      pedidoItem {
        id
        cantidadSolicitada
        distribucionConcluida
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
        direccion
      }
      sucursalEntrega {
        id
        nombre
        direccion
      }
      cantidadAsignada
    }
  }
`;

export const pedidoItemDistribucionesBySucursalIdQuery = gql`
  query ($sucursalId: ID!) {
    data: pedidoItemDistribucionPorSucursal(sucursalId: $sucursalId) {
      id
      pedidoItem {
        id
        cantidadSolicitada
        distribucionConcluida
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
        direccion
      }
      sucursalEntrega {
        id
        nombre
        direccion
      }
      cantidadAsignada
    }
  }
`;

export const pedidoItemDistribucionesBySucursalInfluenciaIdQuery = gql`
  query ($sucursalId: ID!) {
    data: pedidoItemDistribucionPorSucursalInfluencia(sucursalId: $sucursalId) {
      id
      pedidoItem {
        id
        cantidadSolicitada
        distribucionConcluida
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
        direccion
      }
      sucursalEntrega {
        id
        nombre
        direccion
      }
      cantidadAsignada
    }
  }
`;

export const countPedidoItemDistribucionQuery = gql`
  query {
    data: countPedidoItemDistribucion
  }
`;

// ===== PEDIDO ITEM DISTRIBUCION MUTATIONS =====

export const savePedidoItemDistribucionMutation = gql`
  mutation savePedidoItemDistribucion($entity: PedidoItemDistribucionInput!) {
    data: savePedidoItemDistribucion(entity: $entity) {
      id
      pedidoItem {
        id
        cantidadSolicitada
        distribucionConcluida
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
        direccion
      }
      sucursalEntrega {
        id
        nombre
        direccion
      }
      cantidadAsignada
    }
  }
`;

export const deletePedidoItemDistribucionMutation = gql`
  mutation deletePedidoItemDistribucion($id: ID!) {
    data: deletePedidoItemDistribucion(id: $id)
  }
`;

export const savePedidoItemDistribucionesMutation = gql`
  mutation savePedidoItemDistribuciones(
    $pedidoItemId: ID!
    $inputs: [PedidoItemDistribucionInput]!
  ) {
    data: savePedidoItemDistribuciones(
      pedidoItemId: $pedidoItemId
      inputs: $inputs
    ) {
      id
      pedidoItem {
        id
        cantidadSolicitada
        distribucionConcluida
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
        direccion
      }
      sucursalEntrega {
        id
        nombre
        direccion
      }
      cantidadAsignada
    }
  }
`;

export const replacePedidoItemDistribucionesMutation = gql`
  mutation replacePedidoItemDistribuciones(
    $pedidoItemId: ID!
    $inputs: [PedidoItemDistribucionInput]!
  ) {
    data: replacePedidoItemDistribuciones(
      pedidoItemId: $pedidoItemId
      inputs: $inputs
    ) {
      id
      pedidoItem {
        id
        cantidadSolicitada
        distribucionConcluida
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
        direccion
      }
      sucursalEntrega {
        id
        nombre
        direccion
      }
      cantidadAsignada
    }
  }
`;

export const mergePedidoItemDistribucionesMutation = gql`
  mutation mergePedidoItemDistribuciones(
    $pedidoItemId: ID!
    $inputs: [PedidoItemDistribucionInput]!
  ) {
    data: mergePedidoItemDistribuciones(
      pedidoItemId: $pedidoItemId
      inputs: $inputs
    ) {
      id
      pedidoItem {
        id
        cantidadSolicitada
        distribucionConcluida
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
        direccion
      }
      sucursalEntrega {
        id
        nombre
        direccion
      }
      cantidadAsignada
    }
  }
`;

export const deletePedidoItemDistribucionesByPedidoItemIdMutation = gql`
  mutation deletePedidoItemDistribucionesByPedidoItemId($pedidoItemId: ID!) {
    data: deletePedidoItemDistribucionesByPedidoItemId(
      pedidoItemId: $pedidoItemId
    )
  }
`;

export const deletePedidoItemDistribucionesByIdsMutation = gql`
  mutation deletePedidoItemDistribucionesByIds($ids: [ID]!) {
    data: deletePedidoItemDistribucionesByIds(ids: $ids)
  }
`;

// ===== NOTA RECEPCION ITEM DISTRIBUCION QUERIES =====

export const notaRecepcionItemDistribucionQuery = gql`
  query ($id: ID!) {
    data: notaRecepcionItemDistribucion(id: $id) {
      id
      notaRecepcionItem {
        id
        cantidadEnNota
        producto {
          id
          descripcion
        }
      }
      sucursalEntrega {
        id
        nombre
      }
      cantidad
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

export const notaRecepcionItemDistribucionesByNotaRecepcionItemIdQuery = gql`
  query ($notaRecepcionItemId: ID!) {
    data: notaRecepcionItemDistribucionesByNotaRecepcionItemId(
      notaRecepcionItemId: $notaRecepcionItemId
    ) {
      id
      notaRecepcionItem {
        id
        cantidadEnNota
      }
      sucursalInfluencia {
        id
        nombre
      }
      sucursalEntrega {
        id
        nombre
      }
      cantidad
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

export const notaRecepcionItemDistribucionesBySucursalEntregaIdQuery = gql`
  query ($sucursalId: ID!) {
    data: notaRecepcionItemDistribucionesBySucursalEntregaId(
      sucursalId: $sucursalId
    ) {
      id
      notaRecepcionItem {
        id
        cantidadEnNota
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
      }
      sucursalEntrega {
        id
        nombre
      }
      cantidad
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

export const notaRecepcionItemDistribucionesByNotaRecepcionIdQuery = gql`
  query ($notaRecepcionId: ID!) {
    data: notaRecepcionItemDistribucionesByNotaRecepcionId(
      notaRecepcionId: $notaRecepcionId
    ) {
      id
      notaRecepcionItem {
        id
        cantidadEnNota
        producto {
          id
          descripcion
        }
      }
      sucursalInfluencia {
        id
        nombre
      }
      sucursalEntrega {
        id
        nombre
      }
      cantidad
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

export const totalDistributedQuantityByNotaRecepcionItemIdQuery = gql`
  query ($notaRecepcionItemId: ID!) {
    data: totalDistributedQuantityByNotaRecepcionItemId(
      notaRecepcionItemId: $notaRecepcionItemId
    )
  }
`;

export const distributedQuantityByNotaRecepcionItemIdAndSucursalIdQuery = gql`
  query ($notaRecepcionItemId: ID!, $sucursalId: ID!) {
    data: distributedQuantityByNotaRecepcionItemIdAndSucursalId(
      notaRecepcionItemId: $notaRecepcionItemId
      sucursalId: $sucursalId
    )
  }
`;

// ===== NOTA RECEPCION ITEM DISTRIBUCION MUTATIONS =====

export const saveNotaRecepcionItemDistribucionMutation = gql`
  mutation saveNotaRecepcionItemDistribucion(
    $input: NotaRecepcionItemDistribucionInput!
  ) {
    data: saveNotaRecepcionItemDistribucion(input: $input) {
      id
      notaRecepcionItem {
        id
        cantidadEnNota
      }
      sucursalEntrega {
        id
        nombre
      }
      cantidad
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

export const saveNotaRecepcionItemDistribucionesMutation = gql`
  mutation saveNotaRecepcionItemDistribuciones(
    $inputs: [NotaRecepcionItemDistribucionInput]!
  ) {
    data: saveNotaRecepcionItemDistribuciones(inputs: $inputs) {
      id
      notaRecepcionItem {
        id
        cantidadEnNota
      }
      sucursalEntrega {
        id
        nombre
      }
      cantidad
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

export const replaceNotaRecepcionItemDistribucionesMutation = gql`
  mutation replaceNotaRecepcionItemDistribuciones(
    $notaRecepcionItemId: ID!
    $inputs: [NotaRecepcionItemDistribucionInput]!
  ) {
    data: replaceNotaRecepcionItemDistribuciones(
      notaRecepcionItemId: $notaRecepcionItemId
      inputs: $inputs
    ) {
      id
      notaRecepcionItem {
        id
        cantidadEnNota
      }
      sucursalEntrega {
        id
        nombre
      }
      cantidad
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

export const deleteNotaRecepcionItemDistribucionMutation = gql`
  mutation deleteNotaRecepcionItemDistribucion($id: ID!) {
    data: deleteNotaRecepcionItemDistribucion(id: $id)
  }
`;

export const deleteNotaRecepcionItemDistribucionesByNotaRecepcionItemIdMutation = gql`
  mutation deleteNotaRecepcionItemDistribucionesByNotaRecepcionItemId(
    $notaRecepcionItemId: ID!
  ) {
    data: deleteNotaRecepcionItemDistribucionesByNotaRecepcionItemId(
      notaRecepcionItemId: $notaRecepcionItemId
    )
  }
`;

export const getPedidoResumenQuery = gql`
  query GetPedidoResumen($pedidoId: ID!) {
    data: getPedidoResumen(pedidoId: $pedidoId) {
      pedidoId
      etapaActual {
        id
        pedido {
          id
        }
        tipoEtapa
        estadoEtapa
        fechaInicio
        fechaFin
        usuarioInicio {
          id
          persona {
            nombre
          }
        }
        creadoEn
      }
      cantidadItems
      valorTotal
      valorTotalPedido
      cantidadItemsConDistribucionCompleta
      cantidadItemsPendientesDistribucion
    }
  }
`;

// ===== NOTA RECEPCION QUERIES =====

export const notaRecepcionPorPedidoIdQuery = gql`
  query NotaRecepcionPorPedidoId($pedidoId: ID!) {
    data: notaRecepcionPorPedidoId(id: $pedidoId) {
      id
      numero
      fecha
      estado
      esNotaRechazo
      valorTotal
      moneda {
        id
        denominacion
        simbolo
        decimales
      }
      pedido {
        id
      }
      usuario {
        id
        persona {
          nombre
        }
      }
      creadoEn
    }
  }
`;

export const notaRecepcionPorPedidoIdAndNumeroPageQuery = gql`
  query NotaRecepcionPorPedidoIdAndNumeroPage($pedidoId: ID!, $numero: Int, $page: Int!, $size: Int!) {
    data: notaRecepcionPorPedidoIdAndNumero(id: $pedidoId, numero: $numero, page: $page, size: $size) {
      getTotalPages
      getTotalElements
      getNumberOfElements
      isFirst
      isLast
      hasNext
      hasPrevious
      getContent {
        id
        numero
        tipoBoleta
        timbrado
        fecha
        moneda {
          id
          denominacion
          simbolo
        }
        cotizacion
        estado
        pagado
        esNotaRechazo
        valorTotal
        pedido {
          id
        }
        usuario {
          id
          persona {
            nombre
          }
        }
        creadoEn
      }
    }
  }
`;

export const notaRecepcionPorProveedorAndNumeroQuery = gql`
  query NotaRecepcionPorProveedorAndNumero($proveedorId: ID!, $numero: Int!) {
    data: findByProveedorAndNumero(id: $proveedorId, numero: $numero) {
      id
      numero
      fecha
      estado
      esNotaRechazo
      valorTotal
      timbrado
      pedido {
        id
      }
      usuario {
        id
        persona {
          nombre
        }
      }
      creadoEn
    }
  }
`;

// ===== NOTA RECEPCION CRUD MUTATIONS =====

export const saveNotaRecepcionMutation = gql`
  mutation SaveNotaRecepcion($entity: NotaRecepcionInput!) {
    data: saveNotaRecepcion(entity: $entity) {
      id
      numero
      tipoBoleta
      timbrado
      fecha
      cotizacion
      estado
      pagado
      esNotaRechazo
      creadoEn
      pedido {
        id
      }
      moneda {
        id
        denominacion
        simbolo
      }
      usuario {
        id
        persona {
          nombre
        }
      }
    }
  }
`;

export const deleteNotaRecepcionMutation = gql`
  mutation DeleteNotaRecepcion($id: ID!) {
    data: deleteNotaRecepcion(id: $id)
  }
`;

// ===== NOTA RECEPCION CRUD QUERIES =====

export const getNotaRecepcionByIdQuery = gql`
  query GetNotaRecepcionById($id: ID!) {
    data: notaRecepcion(id: $id) {
      id
      numero
      tipoBoleta
      timbrado
      fecha
      cotizacion
      estado
      pagado
      esNotaRechazo
      creadoEn
      pedido {
        id
      }
      moneda {
        id
        denominacion
        simbolo
      }
      usuario {
        id
        persona {
          nombre
        }
      }
    }
  }
`;

export const getNotaRecepcionsQuery = gql`
  query GetNotaRecepcions($page: Int, $size: Int) {
    data: notaRecepcions(page: $page, size: $size) {
      id
      numero
      tipoBoleta
      timbrado
      fecha
      cotizacion
      estado
      pagado
      esNotaRechazo
      creadoEn
      pedido {
        id
      }
      moneda {
        id
        denominacion
        simbolo
      }
      usuario {
        id
        persona {
          nombre
        }
      }
    }
  }
`;

export const countNotaRecepcionQuery = gql`
  query CountNotaRecepcion {
    data: countNotaRecepcion
  }
`;

export const countNotaRecepcionPorPedidoIdQuery = gql`
  query CountNotaRecepcionPorPedidoId($id: ID!) {
    data: countNotaRecepcionPorPedidoId(id: $id)
  }
`;

// ===== NOTA RECEPCION ITEM QUERIES =====

export const notaRecepcionItemQuery = gql`
  query NotaRecepcionItem($id: ID!) {
    data: notaRecepcionItem(id: $id) {
      id
      notaRecepcion {
        id
        numero
        fecha
        estado
      }
      pedidoItem {
        id
        cantidadSolicitada
        precioUnitarioSolicitado
        producto {
          id
          descripcion
          codigoPrincipal
        }
      }
      producto {
        id
        descripcion
        codigoPrincipal
      }
      presentacionEnNota {
        id
        cantidad
        descripcion
      }
      cantidadEnNota
      precioUnitarioEnNota
      esBonificacion
      vencimientoEnNota
      observacion
      estado
      motivoRechazo
      creadoEn
      distribucionConcluida
      cantidadPendiente
      usuario {
        id
        persona {
          nombre
        }
      }
    }
  }
`;

export const notaRecepcionItemListQuery = gql`
  query NotaRecepcionItemList($page: Int!, $size: Int!) {
    data: notaRecepcionItemList(page: $page, size: $size) {
      id
      notaRecepcion {
        id
        numero
        fecha
        estado
      }
      pedidoItem {
        id
        cantidadSolicitada
        precioUnitarioSolicitado
        producto {
          id
          descripcion
          codigoPrincipal
        }
      }
      producto {
        id
        descripcion
        codigoPrincipal
      }
      presentacionEnNota {
        id
        cantidad
        descripcion
      }
      cantidadEnNota
      precioUnitarioEnNota
      esBonificacion
      vencimientoEnNota
      observacion
      estado
      motivoRechazo
      creadoEn
      distribucionConcluida
      cantidadPendiente
      usuario {
        id
        persona {
          nombre
        }
      }
    }
  }
`;

export const notaRecepcionItemListPorNotaRecepcionIdQuery = gql`
  query NotaRecepcionItemListPorNotaRecepcionId($id: ID!) {
    data: notaRecepcionItemListPorNotaRecepcionId(id: $id) {
      id
      notaRecepcion {
        id
        numero
        fecha
        estado
      }
      pedidoItem {
        id
        presentacionCreacion {
          id
          cantidad
          descripcion
        }
        cantidadSolicitada
        precioUnitarioSolicitado
        producto {
          id
          descripcion
          codigoPrincipal
        }
      }
      producto {
        id
        descripcion
        codigoPrincipal
      }
      presentacionEnNota {
        id
        cantidad
        descripcion
      }
      cantidadEnNota
      precioUnitarioEnNota
      esBonificacion
      vencimientoEnNota
      observacion
      estado
      motivoRechazo
      creadoEn
      distribucionConcluida
      cantidadPendiente
      usuario {
        id
        persona {
          nombre
        }
      }
    }
  }
`;

export const countNotaRecepcionItemQuery = gql`
  query CountNotaRecepcionItem {
    data: countNotaRecepcionItem
  }
`;

// ===== NOTA RECEPCION ITEM MUTATIONS =====

export const saveNotaRecepcionItemMutation = gql`
  mutation SaveNotaRecepcionItem($NotaRecepcionItem: NotaRecepcionItemInput!) {
    data: saveNotaRecepcionItem(NotaRecepcionItem: $NotaRecepcionItem) {
      id
      notaRecepcion {
        id
        numero
        fecha
        estado
      }
      pedidoItem {
        id
        cantidadSolicitada
        precioUnitarioSolicitado
        producto {
          id
          descripcion
          codigoPrincipal
        }
      }
      producto {
        id
        descripcion
        codigoPrincipal
      }
      presentacionEnNota {
        id
        cantidad
        descripcion
      }
      cantidadEnNota
      precioUnitarioEnNota
      esBonificacion
      vencimientoEnNota
      observacion
      estado
      motivoRechazo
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

export const rechazarNotaRecepcionItemMutation = gql`
  mutation RechazarNotaRecepcionItem($input: RechazarNotaRecepcionItemInput!) {
    data: rechazarNotaRecepcionItem(input: $input) {
      cantidadEnUnidadesBase
      notaRecepcionItem {
        id
        notaRecepcion {
          id
          numero
        }
        cantidadEnNota
        estado
        motivoRechazo
      }
    }
  }
`;

export const dividirPedidoItemEnNotasMutation = gql`
  mutation DividirPedidoItemEnNotas($input: DividirPedidoItemInput!) {
    data: dividirPedidoItemEnNotas(input: $input) {
      id
      notaRecepcion {
        id
        numero
      }
      cantidadEnNota
      estado
    }
  }
`;

export const deleteNotaRecepcionItemMutation = gql`
  mutation DeleteNotaRecepcionItem($id: ID!) {
    data: deleteNotaRecepcionItem(id: $id)
  }
`;

export const adicionarItensMutation = gql`
  mutation AdicionarItens($id: ID, $notaRecepcionItemInputList: [NotaRecepcionItemInput]) {
    data: adicionarItens(id: $id, notaRecepcionItemInputList: $notaRecepcionItemInputList) {
      id
      notaRecepcion {
        id
        numero
        fecha
        estado
      }
      pedidoItem {
        id
        cantidadSolicitada
        precioUnitarioSolicitado
        producto {
          id
          descripcion
          codigoPrincipal
        }
      }
      producto {
        id
        descripcion
        codigoPrincipal
      }
      presentacionEnNota {
        id
        cantidad
        descripcion
      }
      cantidadEnNota
      precioUnitarioEnNota
      esBonificacion
      vencimientoEnNota
      observacion
      estado
      motivoRechazo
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

export const removerItensMutation = gql`
  mutation RemoverItens($id: ID, $notaRecepcionItemInputList: [NotaRecepcionItemInput]) {
    data: removerItens(id: $id, notaRecepcionItemInputList: $notaRecepcionItemInputList)
  }
`;

export const finalizarRecepcionNotasMutation = gql`
  mutation FinalizarRecepcionNotas($pedidoId: ID!) {
    data: finalizarRecepcionNotas(pedidoId: $pedidoId) {
      id
      proveedor {
        id
        persona {
          nombre
        }
      }
      usuario {
        id
        persona {
          nombre
        }
      }
      creadoEn
      moneda {
        id
        denominacion
        simbolo
        cambio
      }
      formaPago {
        id
        descripcion
      }
      plazoCredito
      observacionFormaPago
      procesoEtapas {
        id
        tipoEtapa
        estadoEtapa
        fechaInicio
        fechaFin
        usuarioInicio {
          id
          persona {
            nombre
          }
        }
      }
    }
  }
`;

export const getSucursalesDisponiblesRecepcionFisicaQuery = gql`
  query GetSucursalesDisponiblesRecepcionFisica($pedidoId: ID!) {
    data: getSucursalesDisponiblesRecepcionFisica(pedidoId: $pedidoId) {
      id
      nombre
      localizacion
      direccion
      nroDelivery
      deposito
      depositoPredeterminado
      ip
      puerto
      codigoEstablecimientoFactura
      isConfigured
      creadoEn
      ciudad {
        id
        descripcion
      }
      usuario {
        id
        persona {
          nombre
        }
      }
    }
  }
`;

export const getPedidoRecepcionFisicaResumenQuery = gql`
  query GetPedidoRecepcionFisicaResumen($pedidoId: ID!) {
    data: getPedidoRecepcionFisicaResumen(pedidoId: $pedidoId) {
      pedidoId
      totalSucursalesRecepcionFisica
      sucursalesRecepcionFisica {
        sucursalId
        sucursalNombre
        cantidadItemsRecepcionados
        fechaUltimaRecepcion
        responsableRecepcionDocumental
        responsableRecepcionFisica
      }
    }
  }
`;

export const pedidosWithFiltersQuery = gql`
  query (
    $sucursalId: Int
    $productoId: Int
    $proveedorId: Int
    $estado: String
    $creadoDesde: String
    $creadoHasta: String
    $page: Int
    $size: Int
  ) {
    data: pedidosWithFilters(
      sucursalId: $sucursalId
      productoId: $productoId
      proveedorId: $proveedorId
      estado: $estado
      creadoDesde: $creadoDesde
      creadoHasta: $creadoHasta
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
      getPageable {
        getPageNumber
        getPageSize
      }
      getContent {
        id
        proveedor {
          id
          persona {
            nombre
            documento
          }
        }
        vendedor {
          id
          persona {
            nombre
            documento
          }
        }
        formaPago {
          id
          descripcion
        }
        tipoBoleta
        moneda {
          id
          denominacion
          simbolo
        }
        plazoCredito
        observacionFormaPago
        creadoEn
        usuario {
          id
          persona {
            nombre
          }
        }
        procesoEtapas {
          id
          tipoEtapa
          estadoEtapa
          fechaInicio
          fechaFin
          usuarioInicio {
            id
            persona {
              nombre
            }
          }
          creadoEn
        }
        sucursalEntregaList {
          sucursal {
            id
            nombre
          }
        }
        montoTotal
      }
    }
  }
`;

export const getNotaRecepcionItemListPorNotaRecepcionIdYSucursalesQuery = gql`
  query GetNotaRecepcionItemListPorNotaRecepcionIdYSucursales($notaRecepcionId: ID!, $sucursalesIds: [ID!]!, $page: Int!, $size: Int!, $filtroVerificacion: FiltroVerificacion = PENDIENTES, $filtroTexto: String) {
    data: notaRecepcionItemListPorNotaRecepcionIdYSucursales(notaRecepcionId: $notaRecepcionId, sucursalesIds: $sucursalesIds, page: $page, size: $size, filtroVerificacion: $filtroVerificacion, filtroTexto: $filtroTexto) {
      getTotalPages
      getTotalElements
      getNumberOfElements
      isFirst
      isLast
      hasNext
      hasPrevious
      getContent {
        id
        notaRecepcion {
          id
          numero
          fecha
          estado
        }
        pedidoItem {
          id
          presentacionCreacion {
            id
            cantidad
            descripcion
          }
          cantidadSolicitada
          precioUnitarioSolicitado
          producto {
            id
            descripcion
            codigoPrincipal
          }
        }
        producto {
          id
          descripcion
          codigoPrincipal
          lote
          vencimiento
        }
        presentacionEnNota {
          id
          cantidad
          descripcion
        }
        cantidadEnNota
        precioUnitarioEnNota
        esBonificacion
        vencimientoEnNota
        observacion
        estado
        motivoRechazo
        creadoEn
        distribucionConcluida
        cantidadPendiente
        cantidadRecibida
        cantidadRechazada
        estadoRecepcion(sucursalesIds: $sucursalesIds)
        usuario {
          id
          persona {
            nombre
          }
        }
        notaRecepcionItemDistribuciones {
          id
          sucursalEntrega {
            id
            nombre
          }
          sucursalInfluencia {
            id
            nombre
          }
          cantidad
        }
      }
    }
  }
`;

// ===== SOLICITUD DE PAGO QUERIES =====

export const solicitudesPagoPorPedidoQuery = gql`
  query ($pedidoId: ID!) {
    data: solicitudesPagoPorPedido(pedidoId: $pedidoId) {
      id
      numeroSolicitud
      fechaSolicitud
      fechaPagoPropuesta
      montoTotal
      estado
      observaciones
      creadoEn
      proveedor {
        id
        persona {
          nombre
          documento
        }
      }
      moneda {
        id
        denominacion
        simbolo
      }
      formaPago {
        id
        descripcion
      }
      usuario {
        id
        persona {
          nombre
        }
      }
      pago {
        id
        estado
        creadoEn
      }
      notasRecepcion {
        id
        montoIncluido
        creadoEn
        notaRecepcion {
          id
          numero
          fecha
          estado
          valorTotal
        }
      }
    }
  }
`;

export const solicitudPagoQuery = gql`
  query ($id: ID!) {
    data: solicitudPago(id: $id) {
      id
      numeroSolicitud
      fechaSolicitud
      fechaPagoPropuesta
      montoTotal
      estado
      observaciones
      creadoEn
      proveedor {
        id
        persona {
          nombre
          documento
        }
      }
      moneda {
        id
        denominacion
        simbolo
      }
      formaPago {
        id
        descripcion
      }
      usuario {
        id
        persona {
          nombre
        }
      }
      pago {
        id
        estado
        creadoEn
      }
      notasRecepcion {
        id
        montoIncluido
        creadoEn
        notaRecepcion {
          id
          numero
          fecha
          estado
          valorTotal
          cotizacion
          moneda { id denominacion simbolo cambio }
          pedido {
            id
            moneda { id denominacion simbolo cambio }
            formaPago { id descripcion }
            plazoCredito
            observacionFormaPago
          }
        }
      }
      detalles {
        id
        valor
        fechaPago
        observacion
        cotizacion
        orden
        fechaEmisionCheque
        portador
        nominal
        diferido
        creadoEn
        moneda {
          id
          denominacion
          simbolo
        }
        formaPago {
          id
          descripcion
        }
      }
    }
  }
`;

export const notasDisponiblesParaPagoQuery = gql`
  query ($pedidoId: ID!) {
    data: notasDisponiblesParaPago(pedidoId: $pedidoId) {
      id
      numero
      fecha
      estado
      valorTotal
      cotizacion
      moneda {
        id
        denominacion
        simbolo
        cambio
      }
      pedido {
        id
        proveedor {
          id
          persona {
            nombre
          }
        }
        moneda {
          id
          denominacion
          simbolo
          cambio
        }
        formaPago {
          id
          descripcion
        }
        plazoCredito
        observacionFormaPago
      }
    }
  }
`;

// ===== SOLICITUD DE PAGO MUTATIONS =====

export const saveSolicitudPagoMutation = gql`
  mutation ($entity: SolicitudPagoInput!) {
    data: saveSolicitudPago(entity: $entity) {
      id
      numeroSolicitud
      fechaSolicitud
      fechaPagoPropuesta
      montoTotal
      estado
      observaciones
      creadoEn
      proveedor {
        id
        persona {
          nombre
          documento
        }
      }
      moneda {
        id
        denominacion
        simbolo
      }
      formaPago {
        id
        descripcion
      }
      usuario {
        id
        persona {
          nombre
        }
      }
      notasRecepcion {
        id
        montoIncluido
        creadoEn
        notaRecepcion {
          id
          numero
          fecha
          estado
          valorTotal
          cotizacion
          moneda { id denominacion simbolo cambio }
        }
      }
    }
  }
`;

export const actualizarSolicitudPagoMutation = gql`
  mutation ($entity: SolicitudPagoInput!) {
    data: actualizarSolicitudPago(entity: $entity) {
      id
      numeroSolicitud
      fechaSolicitud
      fechaPagoPropuesta
      montoTotal
      estado
      observaciones
      creadoEn
      proveedor { id persona { nombre documento } }
      moneda { id denominacion simbolo }
      formaPago { id descripcion }
      usuario { id persona { nombre } }
      notasRecepcion {
        id
        montoIncluido
        notaRecepcion {
          id
          numero
          fecha
          valorTotal
          estado
          cotizacion
          moneda { id denominacion simbolo cambio }
        }
      }
    }
  }
`;

export const deleteSolicitudPagoMutation = gql`
  mutation ($id: ID!) {
    data: deleteSolicitudPago(id: $id)
  }
`;

export const eliminarSolicitudPagoDetalleMutation = gql`
  mutation ($id: ID!) {
    data: eliminarSolicitudPagoDetalle(id: $id)
  }
`;

export const agregarNotaASolicitudPagoMutation = gql`
  mutation ($solicitudPagoId: ID!, $notaRecepcionId: ID!, $montoIncluido: Float!) {
    data: agregarNotaASolicitudPago(solicitudPagoId: $solicitudPagoId, notaRecepcionId: $notaRecepcionId, montoIncluido: $montoIncluido) {
      id
      montoIncluido
      creadoEn
      notaRecepcion {
        id
        numero
        fecha
        valorTotal
        estado
        cotizacion
        moneda { id denominacion simbolo cambio }
      }
    }
  }
`;

export const removerNotaDeSolicitudPagoMutation = gql`
  mutation ($solicitudPagoId: ID!, $notaRecepcionId: ID!) {
    data: removerNotaDeSolicitudPago(solicitudPagoId: $solicitudPagoId, notaRecepcionId: $notaRecepcionId)
  }
`;

export const agregarSolicitudPagoDetalleMutation = gql`
  mutation ($solicitudPagoId: ID!, $detalle: SolicitudPagoDetalleInput!) {
    data: agregarSolicitudPagoDetalle(solicitudPagoId: $solicitudPagoId, detalle: $detalle) {
      id
      valor
      fechaPago
      observacion
      cotizacion
      orden
      fechaEmisionCheque
      portador
      nominal
      diferido
      moneda { id denominacion }
      formaPago { id descripcion }
    }
  }
`;

export const actualizarEstadoSolicitudPagoMutation = gql`
  mutation ($id: ID!, $estado: SolicitudPagoEstado!) {
    data: actualizarEstadoSolicitudPago(id: $id, estado: $estado) {
      id
      estado
      fechaSolicitud
    }
  }
`;

export const cancelarSolicitudPagoMutation = gql`
  mutation ($id: ID!, $motivo: String!) {
    data: cancelarSolicitudPago(id: $id, motivo: $motivo) {
      id
      estado
      observaciones
    }
  }
`;

/**
 * Caja a la que tesorería asignó la solicitud. Va en una consulta propia, no en los listados: así un
 * central que todavía no conoce estos campos solo afecta al diálogo de asignación.
 */
export const solicitudPagoCajaAsignadaQuery = gql`
  query ($id: ID!) {
    data: solicitudPago(id: $id) {
      id
      cajaVirtualAsignadaId
      cajaVirtualAsignadaNombre
    }
  }
`;

export const asignarSolicitudPagoACajaMutation = gql`
  mutation ($solicitudPagoId: ID!, $cajaVirtualId: ID) {
    data: asignarSolicitudPagoACaja(solicitudPagoId: $solicitudPagoId, cajaVirtualId: $cajaVirtualId) {
      id
      cajaVirtualAsignadaId
      cajaVirtualAsignadaNombre
    }
  }
`;

export const imprimirSolicitudPagoPDFMutation = gql`
  mutation ($solicitudPagoId: ID!) {
    data: imprimirSolicitudPagoPDF(solicitudPagoId: $solicitudPagoId)
  }
`;

export const imprimirSolicitudPagoTicketMutation = gql`
  mutation ($solicitudPagoId: ID!, $printerName: String) {
    data: imprimirSolicitudPagoTicket(solicitudPagoId: $solicitudPagoId, printerName: $printerName)
  }
`;

/** PDF (base64) de la lista de solicitudes: mismos filtros que solicitudesPagoPaginatedQuery, sin paginar. */
export const imprimirReporteSolicitudesPagoQuery = gql`
  query ($proveedorId: ID, $estado: SolicitudPagoEstado, $numero: String, $fechaDesde: String, $fechaHasta: String, $monedaIds: [ID]) {
    data: imprimirReporteSolicitudesPago(proveedorId: $proveedorId, estado: $estado, numero: $numero, fechaDesde: $fechaDesde, fechaHasta: $fechaHasta, monedaIds: $monedaIds)
  }
`;

export const solicitudesPagoPaginatedQuery = gql`
  query ($page: Int, $size: Int, $proveedorId: ID, $estado: SolicitudPagoEstado, $numero: String, $fechaDesde: String, $fechaHasta: String, $monedaIds: [ID]) {
    data: solicitudesPagoPaginated(page: $page, size: $size, proveedorId: $proveedorId, estado: $estado, numero: $numero, fechaDesde: $fechaDesde, fechaHasta: $fechaHasta, monedaIds: $monedaIds) {
      getTotalPages
      getTotalElements
      getNumberOfElements
      isFirst
      isLast
      hasNext
      hasPrevious
      getContent {
        id
        numeroSolicitud
        fechaSolicitud
        fechaPagoPropuesta
        montoTotal
        estado
        observaciones
        creadoEn
        proveedor { id persona { nombre documento } }
        moneda { id denominacion simbolo }
        formaPago { id descripcion }
        usuario { id persona { nombre } }
        notasRecepcion { id montoIncluido notaRecepcion { id numero fecha valorTotal estado } }
      }
    }
  }
`;

export const notaRecepcionDisponibleParaPagoPorNumeroQuery = gql`
  query ($numero: Int!, $proveedorId: ID!) {
    data: notaRecepcionDisponibleParaPagoPorNumero(numero: $numero, proveedorId: $proveedorId) {
      id
      numero
      fecha
      estado
      valorTotal
      pedido { id proveedor { id persona { nombre } } }
    }
  }
`;

export const notasDisponiblesParaPagoPorProveedorQuery = gql`
  query ($proveedorId: ID!) {
    data: notasDisponiblesParaPagoPorProveedor(proveedorId: $proveedorId) {
      id
      numero
      fecha
      estado
      valorTotal
      pedido { id proveedor { id persona { nombre } } }
    }
  }
`;

export const notasDisponiblesParaPagoPorProveedorPaginatedQuery = gql`
  query ($proveedorId: ID!, $page: Int, $size: Int, $filtroTexto: String) {
    data: notasDisponiblesParaPagoPorProveedorPaginated(
      proveedorId: $proveedorId
      page: $page
      size: $size
      filtroTexto: $filtroTexto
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
        numero
        fecha
        estado
        valorTotal
        cotizacion
        moneda { id denominacion simbolo cambio }
        pedido {
          id
          proveedor { id persona { nombre } }
          moneda { id denominacion simbolo cambio }
          formaPago { id descripcion }
          plazoCredito
          observacionFormaPago
        }
      }
    }
  }
`;

// ===== IMPRIMIR PEDIDO =====

export const imprimirPedidoPDFMutation = gql`
  mutation ($pedidoId: ID!) {
    data: imprimirPedidoPDF(pedidoId: $pedidoId)
  }
`;

export const imprimirPedidoTicketMutation = gql`
  mutation ($pedidoId: ID!, $printerName: String) {
    data: imprimirPedidoTicket(pedidoId: $pedidoId, printerName: $printerName)
  }
`;
