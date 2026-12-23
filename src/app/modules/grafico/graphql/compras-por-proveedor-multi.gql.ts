import { Injectable } from "@angular/core";
import { Query } from "apollo-angular";
import gql from "graphql-tag";

@Injectable({ providedIn: "root" })
export class ComprasPorProveedorMultiGQL extends Query<any> {
  override document = gql`
    query comprasPorProveedorMulti(
      $periodos: [PeriodoGraficoInput!]!
      $sucIds: [ID]
      $limit: Int
      $proveedorId: ID
      $monedaSalidaId: ID
    ) {
      data: comprasPorProveedorMulti(
        periodos: $periodos
        sucIds: $sucIds
        limit: $limit
        proveedorId: $proveedorId
        monedaSalidaId: $monedaSalidaId
      ) {
        proveedorId
        nombre
        total
        cantidadNotas
        porcentaje
        desglosePeriodos {
          etiqueta
          total
          cantidad
        }
      }
    }
  `;
}
