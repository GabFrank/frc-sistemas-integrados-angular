import { NovedadesDialogComponent } from "./novedades-dialog.component";

describe("Diálogo de novedades", () => {
  it("separa el módulo en un chip y pone en mayúscula la frase", () => {
    const c = new NovedadesDialogComponent(
      {
        version: "4.12.0",
        nuevo: ["caja-mayor: ver detalle en los movimientos", "sin modulo al frente"],
        corregido: ["factura: elegir el país: Paraguay por defecto"],
      },
      null
    );
    expect(c.nuevas).toEqual([
      { tipo: "nuevo", modulo: "caja-mayor", texto: "Ver detalle en los movimientos" },
      { tipo: "nuevo", modulo: "", texto: "Sin modulo al frente" },
    ]);
    // Solo el primer «:» separa el módulo.
    expect(c.corregidas).toEqual([
      { tipo: "corregido", modulo: "factura", texto: "Elegir el país: Paraguay por defecto" },
    ]);
  });
});
