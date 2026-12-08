import { Combo } from "../../../productos/combo/combo.model";
import { armarItemsDeCombo, repartirPrecioCombo } from "./combo-pdv";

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
    id: 8,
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
    expect(res.items.map((i) => i.comboId)).toEqual([8, 8]);
    expect(res.items.map((i) => i.comboCantidad)).toEqual([3, 3]);
    expect(res.items[0].toInput().comboId).toBe(8);
    expect(res.items[0].toInput().comboCantidad).toBe(3);
  });

  it("un ítem suelto no manda la clave comboId", () => {
    const res = armarItemsDeCombo(combo(producto(1, "SIDRA", 25000)), 1, precioPrincipal);
    res.items[0].comboId = undefined;
    expect("comboId" in res.items[0].toInput()).toBeFalse();
    expect("comboCantidad" in res.items[0].toInput()).toBeFalse();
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

describe("repartirPrecioCombo", () => {
  const total = (lineas: { cantidad: number }[], u: number[]) => u.reduce((s, x, k) => s + x * lineas[k].cantidad, 0);

  it("reparte en proporción y cierra exacto con una línea de cantidad 1", () => {
    const lineas = [{ cantidad: 2, precio: 11000 }, { cantidad: 1, precio: 16000 }, { cantidad: 1, precio: 7500 }];
    const u = repartirPrecioCombo(lineas, 40000);
    expect(total(lineas, u)).toBe(40000);
    expect(u[0]).toBe(9670);
    expect(u.every((x, k) => x < lineas[k].precio)).toBeTrue();
  });

  it("sin línea de cantidad 1 nunca cobra de más", () => {
    const lineas = [{ cantidad: 2, precio: 10001 }, { cantidad: 3, precio: 7777 }];
    const u = repartirPrecioCombo(lineas, 33333);
    expect(total(lineas, u)).toBeLessThanOrEqual(33333);
    expect(33333 - total(lineas, u)).toBeLessThan(2);
  });

  it("no rebaja si el precio no es menor a la suma, y nunca deja una línea en cero", () => {
    expect(repartirPrecioCombo([{ cantidad: 1, precio: 5000 }], 5000)).toBeNull();
    expect(repartirPrecioCombo([{ cantidad: 1, precio: 5000 }], 0)).toBeNull();
    const lineas = [{ cantidad: 1, precio: 100000 }, { cantidad: 1, precio: 1 }];
    const u = repartirPrecioCombo(lineas, 50000);
    expect(u[1]).toBe(1);
    expect(total(lineas, u)).toBe(50000);
  });
});

describe("armarItemsDeCombo con precio propio", () => {
  const conPrecio = (precio: number) => ({ ...combo(producto(1, "SIDRA", 25000), producto(2, "MOÑO", 3000)), precio } as Combo);

  it("pone el precio repartido por combo en cada línea", () => {
    const res = armarItemsDeCombo(conPrecio(50000), 2, precioPrincipal);
    expect(res.precioDelCombo).toBe("aplicado");
    // 2 de cada uno por combo: 2 x precioCombo de cada línea suma el precio de un combo.
    expect(res.items.reduce((s, i) => s + 2 * i.precioCombo, 0)).toBe(50000);
    expect(res.items[0].precio).toBe(25000);
  });

  it("cobra la suma si no rebaja o si algún precio está en otra moneda", () => {
    expect(armarItemsDeCombo(conPrecio(60000), 1, precioPrincipal).precioDelCombo).toBe("noRebaja");
    const otra = armarItemsDeCombo(conPrecio(50000), 1, precioPrincipal, () => false);
    expect(otra.precioDelCombo).toBe("otraMoneda");
    expect(otra.items.every((i) => i.precioCombo == null)).toBeTrue();
    expect(armarItemsDeCombo(combo(producto(1, "SIDRA", 25000)), 1, precioPrincipal).precioDelCombo).toBe("sinPrecio");
  });
});
