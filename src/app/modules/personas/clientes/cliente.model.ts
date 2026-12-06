import { Sucursal } from '../../empresarial/sucursal/sucursal.model';
import { Contacto } from '../../general/contactos/contacto';
import { Persona } from '../persona/persona.model';
import { Usuario } from '../usuarios/usuario.model';
import { ClienteGrupoConvenio, GrupoConvenio } from '../grupo-convenio/grupo-convenio.model';

export class Cliente {
  id: number;
  tipo: TipoCliente
  persona: Persona;
  nombre: string;
  documento: string;
  credito: number;
  descuentoTopePorcentaje?: number;
  /** #735: tope que rige (cliente → grupo principal); el global no cuenta. */
  descuentoTopeEfectivo?: number;
  /** #735: credito no vacío; si no, el límite del grupo principal. Solo lo da el central. */
  limiteCreditoEfectivo?: number;
  gruposConvenio?: ClienteGrupoConvenio[];
  grupoPrincipal?: GrupoConvenio;
  creadoEn: Date;
  usuario: Usuario;
  saldo: number;
  codigo: string;
  sucursal: Sucursal;
  tributa: boolean
  verificadoSet: boolean
  direccion: string;
  activo: boolean;

  toInput(): ClienteInput {
    let input = new ClienteInput;
    input.id = this.id
    input.personaId = this.persona?.id
    input.credito = this.credito
    input.creadoEn = this.creadoEn
    input.usuarioId = this.usuario?.id
    input.tipo = this.tipo
    input.codigo = this.codigo
    input.tributa = this.tributa
    input.verificadoSet = this.verificadoSet
    input.nombre = this.nombre
    input.saldo = this.saldo
    input.direccion = this.direccion;
    input.documento = this.documento;
    input.activo = this.activo;
    return input;
  }
}

export class ClienteInput {
  id: number;
  tipo: TipoCliente
  personaId: number;
  nombre: string;
  documento: string;
  credito: number;
  creadoEn: Date;
  usuarioId: number = null;
  saldo: number;
  codigo: string;
  sucursalId: number;
  tributa: boolean
  verificadoSet: boolean
  direccion: string;
  activo: boolean;

}

export enum TipoCliente {
  NORMAL = 'NORMAL',
  ASOCIADO = 'ASOCIADO',
  CONVENIADO = 'CONVENIADO',
  FUNCIONARIO = 'FUNCIONARIO',
  VIP = 'VIP'
}

export interface ClienteDatosBasicos {
  ruc?: string | null;
  razonSocial?: string | null;
  direccion?: string | null;
  estado?: string | null;
  estadoContribuyente?: string | null;
  tributa?: boolean | null;
  tipoContribuyente?: number | null;
  telefono?: string | null;
  nombreFantasia?: string | null;
  dv?: string | null;
}

export interface ClienteResponse {
  cliente?: Cliente | null;
  datosBasicos?: ClienteDatosBasicos | null;
  warnings: string[];
  errores: string[];
  exito?: boolean | null;
}
