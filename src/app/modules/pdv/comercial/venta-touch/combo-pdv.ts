import { VentaItem } from "../../../operaciones/venta/venta-item.model";
import { Combo } from "../../../productos/combo/combo.model";
import { Presentacion } from "../../../productos/presentacion/presentacion.model";
import { PrecioPorSucursal } from "../../../productos/precio-por-sucursal/precio-por-sucursal.model";
import { tienePrecioVendible } from "./precio-vendible";

export interface ItemsDeCombo {
  items: VentaItem[];
  /** Descripción de cada ítem sin presentación activa o sin precio vendible. Si hay alguno, no se carga nada. */
  sinPrecio: string[];
}

/**
 * Arma una línea por ítem del combo, `cantidadCombos` veces su cantidad. Todo o nada: una canasta sin la bolsa
 * es un error, así que si un ítem no se puede vender `items` vuelve vacío y `sinPrecio` dice cuáles fallan.
 */
export function armarItemsDeCombo(
  combo: Combo,
  cantidadCombos: number,
  elegirPrecio: (presentacion: Presentacion) => PrecioPorSucursal
): ItemsDeCombo {
  const items: VentaItem[] = [];
  const sinPrecio: string[] = [];
  for (const comboItem of combo?.comboItens ?? []) {
    const producto = comboItem?.presentacion?.producto;
    // La presentación completa (precios, cantidad) viene en el producto: así la usa el carrito.
    const presentacion = producto?.presentaciones?.find((p) => p.id == comboItem.presentacion.id && p.activo != false);
    const precio = presentacion != null ? elegirPrecio(presentacion) : null;
    if (presentacion == null || !tienePrecioVendible(precio)) {
      sinPrecio.push(producto?.descripcion ?? `presentación ${comboItem?.presentacion?.id ?? "?"}`);
      continue;
    }
    const item = new VentaItem();
    item.producto = producto;
    item.presentacion = presentacion;
    item.precioVenta = precio;
    item.precio = precio.precio;
    item.cantidad = comboItem.cantidad * cantidadCombos;
    item.precioCosto = producto.costo?.costoMedio || producto.costo?.ultimoPrecioCompra;
    items.push(item);
  }
  return sinPrecio.length > 0 ? { items: [], sinPrecio } : { items, sinPrecio };
}
