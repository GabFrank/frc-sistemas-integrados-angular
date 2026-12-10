import { VentaItem } from "../../../operaciones/venta/venta-item.model";
import { Combo } from "../../../productos/combo/combo.model";
import { Presentacion } from "../../../productos/presentacion/presentacion.model";
import { PrecioPorSucursal } from "../../../productos/precio-por-sucursal/precio-por-sucursal.model";
import { tienePrecioVendible } from "./precio-vendible";

/**
 * Qué pasó con el precio propio del combo: `aplicado` (cada línea lleva su parte en `precioCombo`), `sinPrecio` (el
 * combo no tiene; se cobra la suma), `noRebaja` (la suma de hoy no lo supera: se cobra la suma) u `otraMoneda` (algún
 * precio no está en la moneda de la empresa: se cobra la suma).
 */
export type PrecioDelCombo = "aplicado" | "sinPrecio" | "noRebaja" | "otraMoneda";

export interface ItemsDeCombo {
  items: VentaItem[];
  /** Descripción de cada ítem sin presentación activa o sin precio vendible. Si hay alguno, no se carga nada. */
  sinPrecio: string[];
  precioDelCombo?: PrecioDelCombo;
}

/**
 * Arma una línea por ítem del combo, `cantidadCombos` veces su cantidad. Todo o nada: una canasta sin la bolsa
 * es un error, así que si un ítem no se puede vender `items` vuelve vacío y `sinPrecio` dice cuáles fallan.
 */
export function armarItemsDeCombo(
  combo: Combo,
  cantidadCombos: number,
  elegirPrecio: (presentacion: Presentacion) => PrecioPorSucursal,
  /** true si el precio se cobra en la moneda de la empresa sin convertir (el precio del combo está en guaraníes). */
  enMonedaEmpresa: (precio: PrecioPorSucursal) => boolean = () => true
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
    item.comboId = combo.id;
    item.comboCantidad = cantidadCombos;
    items.push(item);
  }
  if (sinPrecio.length > 0) return { items: [], sinPrecio };
  return { items, sinPrecio, precioDelCombo: aplicarPrecioDelCombo(combo, items, cantidadCombos, enMonedaEmpresa) };
}

/** Pone en cada ítem su `precioCombo` (unitario) si el precio propio rebaja; si no, cada uno va a su precio. */
function aplicarPrecioDelCombo(
  combo: Combo,
  items: VentaItem[],
  cantidadCombos: number,
  enMonedaEmpresa: (precio: PrecioPorSucursal) => boolean
): PrecioDelCombo {
  if (!(combo?.precio > 0)) return "sinPrecio";
  if (items.some((i) => !enMonedaEmpresa(i.precioVenta))) return "otraMoneda";
  // Por combo: la cantidad de cada ítem en la receta (la línea lleva esa cantidad por los combos cargados).
  const unitarios = repartirPrecioCombo(
    items.map((i) => ({ cantidad: i.cantidad / cantidadCombos, precio: i.precio })), combo.precio);
  if (unitarios == null) return "noRebaja";
  items.forEach((i, k) => (i.precioCombo = unitarios[k]));
  return "aplicado";
}

/**
 * Reparte `precio` (un combo) entre sus líneas, en proporción a lo que pesa cada una a precio de lista, en guaraníes
 * enteros y nunca menos de 1. Devuelve el precio unitario de cada línea, o null si `precio` no rebaja la suma.
 * El resto del redondeo va primero a las líneas de menor cantidad (una de cantidad 1 lo absorbe entero); si todas
 * tienen cantidad mayor, puede quedar unos pocos guaraníes por debajo de `precio`, nunca por encima.
 */
export function repartirPrecioCombo(lineas: { cantidad: number; precio: number }[], precio: number): number[] | null {
  const suma = lineas.reduce((s, l) => s + l.cantidad * l.precio, 0);
  if (!(precio > 0) || !(precio < suma)) return null;
  const unitarios = lineas.map((l) => Math.max(1, Math.floor((l.precio * precio) / suma)));
  const total = () => unitarios.reduce((s, u, k) => s + u * lineas[k].cantidad, 0);
  let resto = precio - total();
  // El mínimo de 1 pudo pasarse: se baja de la línea de mayor precio unitario hasta no superar el precio.
  while (resto < 0) {
    const k = unitarios.reduce((m, u, j) => (u > unitarios[m] ? j : m), 0);
    if (unitarios[k] <= 1) break;
    unitarios[k] -= 1;
    resto = precio - total();
  }
  const porCantidad = lineas.map((_, k) => k).sort((a, b) => lineas[a].cantidad - lineas[b].cantidad);
  for (const k of porCantidad) {
    const veces = Math.floor(resto / lineas[k].cantidad);
    if (veces > 0) {
      unitarios[k] += veces;
      resto -= veces * lineas[k].cantidad;
    }
  }
  return unitarios;
}
