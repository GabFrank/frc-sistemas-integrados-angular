import { Injectable } from "@angular/core";
import { Mutation, Query } from "apollo-angular";
import gql from "graphql-tag";

const campos = `
  clienteId
  nombre
  documento
  principal
  cantidadVentas
  deuda
  ventas {
    id
    sucursalId
  }
`;

/** Cobro por grupo de convenio (#735): vista previa (clientes con ventas abiertas) y cobro en una transacción. */
@Injectable({ providedIn: "root" })
export class CobroConvenioPreviewGQL extends Query<any> {
  document = gql`
    query ($grupoConvenioId: ID!, $soloPrincipal: Boolean) {
      data: cobroConvenioPreview(grupoConvenioId: $grupoConvenioId, soloPrincipal: $soloPrincipal) {
        ${campos}
      }
    }
  `;
}

@Injectable({ providedIn: "root" })
export class CobrarConvenioPorGrupoGQL extends Mutation<any> {
  document = gql`
    mutation ($grupoConvenioId: ID!, $clienteIds: [ID]!, $soloPrincipal: Boolean) {
      data: cobrarConvenioPorGrupo(grupoConvenioId: $grupoConvenioId, clienteIds: $clienteIds, soloPrincipal: $soloPrincipal) {
        ${campos}
      }
    }
  `;
}

export interface CobroConvenioCliente {
  clienteId: number;
  nombre?: string;
  documento?: string;
  principal?: boolean;
  cantidadVentas?: number;
  deuda?: number;
  ventas?: { id: number; sucursalId: number }[];
}
