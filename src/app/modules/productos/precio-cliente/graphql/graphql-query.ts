import gql from 'graphql-tag';

const campos = `
  id activo creadoEn usuarioNickname
  cliente { id codigo nombre persona { id nombre } }
`;

export const clientesDePrecioQuery = gql`
  query clientesDePrecio($precioId: Int!) {
    data: clientesDePrecio(precioId: $precioId) { ${campos} }
  }
`;

export const reservarPrecioParaClientesMutation = gql`
  mutation reservarPrecioParaClientes($precioId: Int!, $clienteIds: [Int]!) {
    data: reservarPrecioParaClientes(precioId: $precioId, clienteIds: $clienteIds) { ${campos} }
  }
`;

export const quitarClienteDePrecioMutation = gql`
  mutation quitarClienteDePrecio($id: Int!) {
    data: quitarClienteDePrecio(id: $id) { ${campos} }
  }
`;
