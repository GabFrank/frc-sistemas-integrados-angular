import { Injectable } from "@angular/core";
import { Query } from "apollo-angular";
import gql from "graphql-tag";

@Injectable({ providedIn: "root" })
export class VentasPorHoraMultiGQL extends Query<any> {
  override document = gql`
    query ventasPorHoraMulti(
      $periodos: [PeriodoGraficoInput!]!
      $sucIds: [ID]
      $monedaSalidaId: ID
    ) {
      data: ventasPorHoraMulti(
        periodos: $periodos
        sucIds: $sucIds
        monedaSalidaId: $monedaSalidaId
      ) {
        sucId
        sucursalNombre
        etiqueta
        fecha
        datos {
          hora
          total
          cantidad
        }
      }
    }
  `;
}
