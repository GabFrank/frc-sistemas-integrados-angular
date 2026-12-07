import { Combo } from "../../../productos/combo/combo.model";
import { armarItemsDeCombo } from "./combo-pdv";

function producto(id: number, descripcion: string, precio: number | null, activo = true): any {
  return {
    id,
    descripcion,
    costo: { costoMedio: 100 },
    presentaciones: [{ id: id * 10, cantidad: 1, activo, precios: precio == null ? [] : [{ id: id * 100, precio, principal: true, activo: true }] }],
  };
}

function combo(...productos: any[]): Combo {
  return {
    codigo: "00001",
    descripcion: "CANASTA",
    comboItens: productos.map((p, i) => ({ id: i + 1, cantidad: 2, presentacion: { id: p.id * 10, producto: p } })),
  } as Combo;
}

const precioPrincipal = (p: any) => p.precios.find((x: any) => x.principal);

describe("armarItemsDeCombo", () => {
  it("arma una línea por ítem con la cantidad multiplicada por los combos", () => {
    const res = armarItemsDeCombo(combo(producto(1, "SIDRA", 25000), producto(2, "MOÑO", 3000)), 3, precioPrincipal);
    expect(res.sinPrecio).toEqual([]);
    expect(res.items.length).toBe(2);
    expect(res.items.map((i) => i.cantidad)).toEqual([6, 6]);
    expect(res.items[0].precio).toBe(25000);
    expect(res.items[0].presentacion.id).toBe(10);
    expect(res.items[0].precioCosto).toBe(100);
  });

  it("si un ítem no tiene precio vendible no arma ninguno y lo nombra", () => {
    const res = armarItemsDeCombo(combo(producto(1, "SIDRA", 25000), producto(2, "BOLSA", 0)), 1, precioPrincipal);
    expect(res.items).toEqual([]);
    expect(res.sinPrecio).toEqual(["BOLSA"]);
  });

  it("trata como sin precio a un ítem sin precio o con la presentación inactiva", () => {
    const res = armarItemsDeCombo(combo(producto(1, "SIDRA", null), producto(2, "MOÑO", 3000, false)), 1, precioPrincipal);
    expect(res.items).toEqual([]);
    expect(res.sinPrecio).toEqual(["SIDRA", "MOÑO"]);
  });
});
