import gql from 'graphql-tag';

/** Campos del ABM (central). El precio principal es solo para mostrar el total informativo. */
const campos = `
  id codigo descripcion activo todasSucursales precio creadoEn
  usuario { id nickname }
  sucursales { id nombre }
  comboItens {
    id cantidad
    presentacion {
      id descripcion cantidad activo
      precioPrincipal { id precio }
      producto { id descripcion balanza }
    }
  }
`;

export const combosQuery = gql`
  query combos($texto: String, $activo: Boolean, $page: Int, $size: Int) {
    data: combos(texto: $texto, activo: $activo, page: $page, size: $size) {
      getContent { ${campos} }
      getTotalElements
    }
  }
`;

export const saveComboMutation = gql`
  mutation saveCombo($input: ComboInput!) {
    data: saveCombo(input: $input) { ${campos} }
  }
`;

export const deleteComboMutation = gql`
  mutation deleteCombo($id: ID!) {
    data: deleteCombo(id: $id)
  }
`;

/**
 * PDV (filial): cada presentación trae lo mismo que `productoPorCodigo`, porque el carrito arma el ítem igual que
 * con un producto escaneado (precio, lote, envase, partir en cajas).
 */
export const comboPorCodigoQuery = gql`
  query comboPorCodigo($texto: String) {
    data: comboPorCodigo(texto: $texto) {
      id codigo descripcion precio
      comboItens {
        id cantidad
        presentacion {
          id
          producto {
            id balanza descripcion descripcionFactura iva garantia vencimiento diasVencimiento lote observacion
            cambiable imagenPrincipalMiniatura isEnvase
            costo { ultimoPrecioCompra costoMedio }
            envase { id descripcion }
            subfamilia { id descripcion familia { id descripcion } }
            presentaciones {
              id principal activo
              codigos { id codigo principal activo }
              tipoPresentacion { id descripcion }
              cantidad imagenPrincipal
              precios {
                reservado clientesReservadosIds id precio
                tipoPrecio { id descripcion }
                principal activo
              }
            }
            codigoPrincipal
          }
        }
      }
    }
  }
`;

/** Combos vendidos por sucursal en un rango (central, EDITAR PRODUCTOS). */
export const comboVentasQuery = gql`
  query ($id: ID!, $inicio: String!, $fin: String!) {
    data: comboVentas(id: $id, inicio: $inicio, fin: $fin) {
      sucursalId
      sucursal
      combos
      tickets
      total
    }
  }
`;
