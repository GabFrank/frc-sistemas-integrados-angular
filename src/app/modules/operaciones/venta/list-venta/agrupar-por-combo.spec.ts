import { VentaItem } from "../venta-item.model";
import { agruparItemsPorCombo } from "./agrupar-por-combo";

describe("agruparItemsPorCombo", () => {
  const item = (id: number, cantidad: number, precio: number) => ({ id, cantidad, precio } as VentaItem);
  const combo = (id: number, comboId: number, descripcion?: string) =>
    ({ id, comboId, combo: descripcion ? { id: comboId, descripcion } : null } as unknown as VentaItem);

  it("junta los ítems de cada combo con su encabezado y total, y deja los sueltos donde estaban", () => {
    const items = [item(1, 2, 11000), item(2, 1, 5000), item(3, 1, 16000), item(4, 1, 7500)];
    const r = agruparItemsPorCombo(items, [combo(1, 8, "CANASTA"), combo(3, 8, "CANASTA"), combo(4, 9)]);
    expect(r.map((i) => i.id)).toEqual([1, 3, 2, 4]);
    expect(r[0].grupoCombo).toEqual({ descripcion: "CANASTA", total: 38000 });
    expect(r[1].grupoCombo).toBeUndefined();
    expect(r[2].grupoCombo).toBeUndefined();
    expect(r[3].grupoCombo).toEqual({ descripcion: "#9", total: 7500 });
  });

  it("sin combos devuelve la misma lista y no toca los objetos", () => {
    const items = [Object.freeze(item(1, 1, 100)) as VentaItem];
    expect(agruparItemsPorCombo(items, [{ id: 1 } as VentaItem])).toBe(items);
    expect(agruparItemsPorCombo(items, null)).toBe(items);
  });
});
