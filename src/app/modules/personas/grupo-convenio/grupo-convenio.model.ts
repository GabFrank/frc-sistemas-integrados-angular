/** Grupo de convenio de clientes (#735). Tope y límite vacíos = el grupo no tiene esa regla. */
export class GrupoConvenio {
  id?: number;
  nombre?: string;
  descripcion?: string;
  descuentoTopePorcentaje?: number | null;
  limiteCredito?: number | null;
  activo?: boolean;
  cantidadClientes?: number;

  toInput(): GrupoConvenioInput {
    return {
      id: this.id,
      nombre: this.nombre,
      descripcion: this.descripcion,
      descuentoTopePorcentaje: this.descuentoTopePorcentaje ?? null,
      limiteCredito: this.limiteCredito ?? null,
      activo: this.activo,
    };
  }
}

export interface GrupoConvenioInput {
  id?: number;
  nombre?: string;
  descripcion?: string;
  descuentoTopePorcentaje?: number | null;
  limiteCredito?: number | null;
  activo?: boolean;
}

/** Pertenencia de un cliente a un grupo, con la marca de principal. */
export interface ClienteGrupoConvenio {
  id?: number;
  grupoConvenio?: GrupoConvenio;
  principal?: boolean;
}

export interface GrupoConvenioPageResult {
  getContent?: GrupoConvenio[];
  getTotalElements?: number;
}
