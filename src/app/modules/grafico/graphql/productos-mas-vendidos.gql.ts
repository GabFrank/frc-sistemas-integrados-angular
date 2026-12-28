import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import gql from 'graphql-tag';
import { ProductoVendidoEstadistica } from '../producto-vendido/interfaces/producto-vendido-estadistica.model';

export interface Response {
  data: ProductoVendidoEstadistica[];
}

const productosMasVendidosQuery = gql`
  query productosMasVendidos($inicio: String, $fin: String, $limit: Int, $sucursalId: ID, $familiaId: ID, $subfamiliaId: ID, $ascendente: Boolean, $productoId: ID, $productoIds: [ID], $monedaSalidaId: ID) {
    data: productosMasVendidos(inicio: $inicio, fin: $fin, limit: $limit, sucursalId: $sucursalId, familiaId: $familiaId, subfamiliaId: $subfamiliaId, ascendente: $ascendente, productoId: $productoId, productoIds: $productoIds, monedaSalidaId: $monedaSalidaId) {
      productoId
      descripcion
      cantidad
      totalMonto
      porcentaje
      cantidadEntrada
      cantidadVentaMovimiento
      indiceRotacion
    }
  }
`;

@Injectable({
  providedIn: 'root',
})
export class ProductosMasVendidosGQL extends Query<Response> {
  document = productosMasVendidosQuery;
}
