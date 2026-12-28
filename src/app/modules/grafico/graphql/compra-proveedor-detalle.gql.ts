import { Injectable } from "@angular/core";
import { Query } from "apollo-angular";
import gql from "graphql-tag";

const PRODUCTO = `
  productoId
  descripcion
  cantidadComprada
  totalComprado
  cantidadVendida
  totalVendido
  otrosProveedores
`;

@Injectable({ providedIn: "root" })
export class CompraProveedorDetalleGQL extends Query<any> {
  override document = gql`
    query compraProveedorDetalle(
      $proveedorId: ID!
      $mes: String!
      $sucIds: [ID]
      $limit: Int
      $monedaSalidaId: ID
    ) {
      data: compraProveedorDetalle(
        proveedorId: $proveedorId
        mes: $mes
        sucIds: $sucIds
        limit: $limit
        monedaSalidaId: $monedaSalidaId
      ) {
        proveedorId
        nombre
        mes
        total
        cantidadNotas
        totalMesAnterior
        variacionMesAnterior
        totalMismoMesAnioAnterior
        variacionAnioAnterior
        totalComprasMes
        participacion
        totalCredito
        totalContado
        itemsBonificados
        unidadesBonificadas
        itemsRechazados
        itemsTotales
        porcentajeRechazo
        devoluciones
        montoDevoluciones
        productosDelProveedor
        evolucion {
          etiqueta
          total
          cantidad
        }
        productosComprados {
          ${PRODUCTO}
        }
        productosVendidos {
          ${PRODUCTO}
        }
      }
    }
  `;
}
