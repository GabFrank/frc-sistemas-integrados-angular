import { Injectable } from "@angular/core";
import { Query } from "apollo-angular";
import gql from "graphql-tag";
import { GRAFICO_MULTI_FRAGMENTS } from "./grafico-multi.fragments";

@Injectable({ providedIn: "root" })
export class ProductosMasVendidosMultiGQL extends Query<any> {
  override document = gql`
    query productosMasVendidosMulti(
      $periodos: [PeriodoGraficoInput!]!
      $sucIds: [ID]
      $limit: Int
      $familiaId: ID
      $subfamiliaId: ID
      $ascendente: Boolean
      $productoIds: [ID]
      $monedaSalidaId: ID
    ) {
      data: productosMasVendidosMulti(
        periodos: $periodos
        sucIds: $sucIds
        limit: $limit
        familiaId: $familiaId
        subfamiliaId: $subfamiliaId
        ascendente: $ascendente
        productoIds: $productoIds
        monedaSalidaId: $monedaSalidaId
      ) {
        productoId
        descripcion
        cantidad
        totalMonto
        porcentaje
        cantidadEntrada
        cantidadVentaMovimiento
        indiceRotacion
        desgloseSucursales {
          sucursalId
          sucursal
          total
          cantidad
        }
        ${GRAFICO_MULTI_FRAGMENTS.DESGLOSE_PERIODO}
      }
    }
  `;
}
