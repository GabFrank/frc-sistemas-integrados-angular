import { Sucursal } from "../../empresarial/sucursal/sucursal.model"
import { VentaItem } from "../../operaciones/venta/venta-item.model"
import { Venta } from "../../operaciones/venta/venta.model"
import { Cliente } from "../../personas/clientes/cliente.model"
import { Usuario } from "../../personas/usuarios/usuario.model"
import { Presentacion } from "../../productos/presentacion/presentacion.model"
import { Producto } from "../../productos/producto/producto.model"
import { PdvCaja } from "../pdv/caja/caja.model"
import { TimbradoDetalle } from "../timbrado/timbrado.modal"
import { DocumentoElectronico } from "../documento-electronico/documento-electronico.model"

export class FacturaLegal {
    id:number
    caja: PdvCaja
    viaTributaria: boolean
    timbradoDetalle:TimbradoDetalle
    numeroFactura:string
    cliente: Cliente
    venta: Venta
    fecha:Date
    credito:boolean
    nombre:string
    ruc:string
    direccion:string
    email:string
    cdc:string
    ivaParcial0:number
    ivaParcial5:number
    ivaParcial10:number
    totalParcial0:number
    totalParcial5:number
    totalParcial10:number
    totalFinal:number
    descuento:number
    usuario: Usuario
    creadoEn: Date
    sucursalId: number
    facturaLegalItemList: FacturaLegalItem[]
    sucursal:Sucursal
    activo: boolean
    documentoElectronico: DocumentoElectronico
    monedaExtranjera: string
    tipoCambio: number
    /** Solo hacia el filial (#134): pais de la persona del cliente. */
    paisId: number
    /** Solo hacia el filial: la parte F9 de `descuento` (sin los descuentos por producto), la que valida contra el tope. */
    descuentoCobro?: number

    toInput(): FacturaLegalInput {
        let input = new FacturaLegalInput;
        input.id = this.id
        input.cajaId = this.caja?.id
        input.clienteId = this.cliente?.id
        input.ventaId = this.venta?.id
        input.fecha = this.fecha
        input.credito = this.credito
        input.nombre = this.nombre
        input.ruc = this.ruc
        input.direccion = this.direccion
        input.email = this.email
        // Sin pais la clave no viaja: el central no la conoce
        if (this.paisId != null) input.paisId = this.paisId
        input.cdc = this.cdc
        input.ivaParcial0 = this.ivaParcial0
        input.ivaParcial5 = this.ivaParcial5
        input.ivaParcial10 = this.ivaParcial10
        input.totalParcial0 = this.totalParcial0
        input.totalParcial5 = this.totalParcial5
        input.totalParcial10 = this.totalParcial10
        input.totalFinal = this.totalFinal
        input.usuarioId = this.usuario?.id
        input.viaTributaria = this.viaTributaria
        input.sucursalId = this.sucursalId
        input.descuento = this.descuento
        // Sin descuento del cobro la clave no viaja: el central no la conoce
        if (this.descuentoCobro != null) input.descuentoCobro = this.descuentoCobro
        input.activo = this.activo
    input.timbradoDetalleId = this.timbradoDetalle?.id
    input.monedaExtranjera = this.monedaExtranjera
    input.tipoCambio = this.tipoCambio
        return input;
    }
}

export class FacturaLegalInput {
    id: number
    sucursalId: number;
    cajaId: number
    clienteId: number
    ventaId: number
    fecha: Date
    credito: boolean
    nombre: string
    ruc: string
    direccion: string
    email: string
    paisId?: number
    cdc: string
    ivaParcial0: number
    ivaParcial5: number
    ivaParcial10: number
    totalParcial0: number
    totalParcial5: number
    totalParcial10: number
    viaTributaria: boolean
    totalFinal: number
    descuento: number
    descuentoCobro?: number
    usuarioId: number
    activo: boolean
    timbradoDetalleId: number
    monedaExtranjera: string
    tipoCambio: number
}

export class FacturaLegalItem {
    id: number
    presentacion: Presentacion;
    facturaLegal: FacturaLegal
    ventaItem: VentaItem
    cantidad: number
    descripcion: string
    unidadMedida: string
    precioUnitario: number
    total: number
    iva: number
    creadoEn: Date
    usuario: Usuario
    producto: Producto

    toInput(): FacturaLegalItemInput {
        let input = new FacturaLegalItemInput;
        input.id = this.id
        input.facturaLegalId = this.facturaLegal?.id
        input.ventaItemId = this.ventaItem?.id
        input.cantidad = this.cantidad
        input.descripcion = this.descripcion
        input.unidadMedida = this.unidadMedida
        input.precioUnitario = this.precioUnitario
        input.total = this.total
        input.iva = this.iva
        input.creadoEn = this.creadoEn
        input.usuarioId = this.usuario?.id
        input.presentacionId = this.presentacion?.id;
        input.productoId = this.producto?.id;
        return input;
    }
}

export class FacturaLegalItemInput {
    id: number
    presentacionId: number;
    facturaLegalId: number
    ventaItemId: number
    cantidad: number
    descripcion: string
    unidadMedida: string
    precioUnitario: number
    total: number
    iva: number
    creadoEn: Date
    usuarioId: number
    productoId: number
}

export class ResumenFacturasDto {
    cantFacturas: number
    maxNumero: number
    minNumero: number
    totalFinal: number
    total5: number
    total10: number
    total0: number
}