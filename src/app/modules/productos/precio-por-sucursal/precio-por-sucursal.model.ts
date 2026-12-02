import { Sucursal } from "../../empresarial/sucursal/sucursal.model";
import { Usuario } from "../../personas/usuarios/usuario.model";
import { Codigo } from "../codigo/codigo.model";
import { Moneda } from "../../financiero/moneda/moneda.model";
import { Presentacion } from "../presentacion/presentacion.model";
import { TipoPrecio } from "../tipo-precio/tipo-precio.model";

export class PrecioPorSucursal {
    id: number;
    sucursal: Sucursal;
    presentacion: Presentacion;
    tipoPrecio: TipoPrecio
    precio: number;
    creadoEn: Date;
    usuario: Usuario;
    principal: boolean;
    activo: boolean;
    /**
     * Moneda del precio (null = la de la empresa). Solo la traen las operaciones nuevas que la piden
     * (`PrecioMonedaService`); `undefined` = no se leyó, se trata como la de la empresa.
     */
    moneda?: Moneda;
    /**
     * Reservado para ciertos clientes: solo se cobra por convenio o con factura a uno de ellos. Solo lo traen las
     * queries que lo piden; `undefined` = no se leyó.
     */
    reservado?: boolean;
    /** Clientes habilitados para el precio reservado (vacío si es para todos). */
    clientesReservadosIds?: number[];
}