import { Usuario } from "../../personas/usuarios/usuario.model";
import { PrecioPorSucursal } from "../../productos/precio-por-sucursal/precio-por-sucursal.model";
import { Combo } from "../../productos/combo/combo.model";
import { Presentacion } from "../../productos/presentacion/presentacion.model";
import { Producto } from "../../productos/producto/producto.model";
import { Venta } from "./venta.model";

export class VentaItem {
    id: number;
    venta: Venta;
    producto: Producto;
    cantidad: number;
    presentacion: Presentacion;
    precioCosto: number;
    precioVenta: PrecioPorSucursal;
    precio: number;
    creadoEn: Date;
    usuario: Usuario;
    valorTotal: number;
    sucursalId: number;
    valorDescuento: number = 0;
    activo: boolean
    /**
     * Lotes elegidos a mano por el cajero, en unidades. Vacío o sin definir significa FEFO
     * automático, que es el camino de casi todas las ventas. Solo se completa para productos con
     * control de lote y solo si el cajero abre el selector.
     */
    lotes: VentaItemLoteInput[];
    /**
     * true = el cajero cerró el selector de lote sin elegir; false = no lo cerró (#895). Sin definir en un
     * producto sin control de lote: la clave no viaja.
     */
    loteAutomatico?: boolean | null;
    /**
     * Rastro de un precio en otra moneda (Fase 3): solo si el ítem se convirtió al agregarlo. `precio` queda en
     * la moneda de cobro y estos tres dicen de dónde salió: id de la moneda del precio, precio de lista en esa
     * moneda y cotización usada (unidades de la moneda de cobro por unidad de la del precio). Ausentes en un
     * ítem en la moneda de la empresa.
     */
    precioMonedaId?: number;
    precioLista?: number;
    precioCotizacion?: number;
    /**
     * Precio unitario (bruto, como `precio`) en la moneda del PDV (Fase 4). Solo lo completa el PDV al guardar
     * cuando la moneda del PDV no es la de la empresa: entonces `precio` y `valorDescuento` ya van en la moneda
     * de la empresa (el equivalente). Sin definir = la clave no viaja.
     */
    precioEnMoneda?: number;
    /** Solo pantalla (no viaja): el precio de lista con su símbolo, p. ej. "US$ 4,39". */
    precioListaTexto?: string;
    /**
     * Solo PDV (no viaja): la moneda que el mapa de precios en otra moneda daba para el precio de este ítem al
     * agregarlo (id en texto; null = la de la empresa). Antes de cobrar se compara con el mapa vigente (#709).
     * Sin definir = no se sabe (p. ej. un ítem traído de un delivery guardado).
     */
    monedaPrecioVista?: string | null;
    /** Solo pantalla (no viaja al servidor): "Lote X · Vto dd/mm/aa" bajo el ítem antes de cobrar (#429). */
    lotesEtiqueta?: string;
    /**
     * Solo pantalla (no viaja): número, vencimiento y orden (retiro o vencimiento) de cada lote de `lotes`, por
     * loteId en texto. Con esto el PDV arma `lotesEtiqueta` y la rearma al juntar dos cargas del mismo producto o
     * al pasar parte de la cantidad a una caja (#892).
     */
    lotesInfo?: Record<string, { numeroLote: string; vencimiento: string; orden: number }> | null;
    /** Solo pantalla (no viaja): todos los lotes, uno por renglón, cuando `lotesEtiqueta` muestra solo algunos. */
    lotesEtiquetaCompleta?: string | null;
    /** Combo con el que el PDV cargó el ítem; sin definir = suelto. Viaja solo si tiene valor. */
    comboId?: number;
    /** Cuántos combos de comboId tiene la venta: igual en cada línea del combo. Viaja solo con comboId. */
    comboCantidad?: number;
    /**
     * Solo PDV (no viaja): precio unitario de esta línea con el precio propio del combo repartido. Al agregarla, el
     * carrito lo cobra en `precio` (el precio cobrado que factura el filial); el de lista queda en `precioVenta`.
     */
    precioCombo?: number;
    /** Solo lectura (central): el combo de comboId, para agrupar la lista de ventas. */
    combo?: Combo;

    toInput(): VentaItemInput{
        let input = new VentaItemInput()
        input.id = this.id;
        input.precioCosto = this.precioCosto;
        input.precio = this.precio;
        input.presentacionId = this.presentacion?.id;
        input.presentacionDescripcion = `(${this.presentacion?.cantidad})`;
        input.productoId = this.producto?.id;
        input.productoDescripcion = this.producto?.descripcion;
        input.usuarioId = this.usuario?.id;
        input.ventaId = this.venta?.id;
        input.cantidad = this.cantidad;
        input.precioVentaId = this.precioVenta?.id;
        input.sucursalId = this.sucursalId
        input.valorDescuento = this.valorDescuento;
        input.activo = this.activo;
        // Se omite cuando está vacío para que el backend lo lea como FEFO puro.
        input.lotes = this.lotes?.length ? this.lotes : null;
        if (this.loteAutomatico != null) {
            input.loteAutomatico = this.loteAutomatico;
        }
        // El rastro viaja SOLO si el ítem se convirtió: las claves se omiten (no se mandan en null), porque una
        // filial anterior rechaza el input entero si llega una clave que no conoce.
        if (this.precioMonedaId != null && this.precioLista != null && this.precioCotizacion != null) {
            input.precioMonedaId = this.precioMonedaId;
            input.precioLista = this.precioLista;
            input.precioCotizacion = this.precioCotizacion;
        }
        if (this.precioEnMoneda != null) {
            input.precioEnMoneda = this.precioEnMoneda;
        }
        // Igual que el rastro: la clave se omite en un ítem suelto, así un filial anterior no rechaza la venta.
        if (this.comboId != null) {
            input.comboId = this.comboId;
            input.comboCantidad = this.comboCantidad;
        }
        return input;
    }
}

/** ELEGIDO: el cajero lo marcó o tipeó. SUGERIDO: confirmó el premarcado sin tocarlo. UNICO: no había otro. */
export type OrigenLoteElegido = 'ELEGIDO' | 'SUGERIDO' | 'UNICO';

/**
 * Lote elegido a mano para un ítem. La cantidad va EN UNIDADES, la misma unidad que muestra el
 * selector del POS y en la que el backend lleva el ledger de lotes: no hay conversión en el medio.
 */
export class VentaItemLoteInput {
    loteId: number;
    cantidad: number;
    /** Cómo llegó el lote a la venta (#895). La filial lo guarda en el movimiento de lote. */
    origen?: OrigenLoteElegido;
}

export class VentaItemInput {
    id: number;
    ventaId: number;
    productoId: number;
    productoDescripcion: string;
    cantidad: number;
    presentacionId: number;
    presentacionDescripcion: string;
    precioCosto: number;
    precioVentaId: number;
    precio: number;
    creadoEn: Date;
    usuarioId: number = null;
    sucursalId: number;
    valorDescuento: number;
    activo: boolean
    /** Null = FEFO puro. Ver VentaLoteService en el filial. */
    lotes: VentaItemLoteInput[];
    /** Ver VentaItem. La clave existe solo en productos con control de lote. */
    loteAutomatico?: boolean;
    /** Rastro del precio convertido (ver VentaItem). Las tres claves existen solo si el ítem se convirtió. */
    precioMonedaId?: number;
    precioLista?: number;
    precioCotizacion?: number;
    /** Precio en la moneda del PDV (ver VentaItem). Existe solo si la moneda del PDV no es la de la empresa. */
    precioEnMoneda?: number;
    /** Combo con el que se cargó el ítem (ver VentaItem). Existe solo si salió de un combo. */
    comboId?: number;
    comboCantidad?: number;
}
