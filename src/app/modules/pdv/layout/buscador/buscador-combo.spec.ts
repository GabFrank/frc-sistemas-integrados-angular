import { Subject, of, throwError } from "rxjs";
import { BuscadorComponent } from "./buscador.component";
import { Combo } from "../../../productos/combo/combo.model";

describe("BuscadorComponent: código de combo", () => {
  let component: BuscadorComponent;
  let comboService: jasmine.SpyObj<any>;
  let notificaciones: Subject<any>;
  let avisos: any[];
  let abrirDialogo: jasmine.Spy;
  let emitidos: any[];

  beforeEach(() => {
    comboService = jasmine.createSpyObj("ComboService", ["onPorCodigo"]);
    notificaciones = new Subject<any>();
    avisos = [];
    notificaciones.subscribe((n) => avisos.push(n));
    const config = { getConfig: () => ({ precios: "", modo: "NOT" }) };
    component = new BuscadorComponent(null, null, null, { notification$: notificaciones } as any, config as any, comboService);
    abrirDialogo = spyOn(component, "buscarProductoDialog");
    emitidos = [];
    component.comboEvent.subscribe((e) => emitidos.push(e));
  });

  const buscar = (texto: string) => {
    component.buscadorControl.setValue(texto);
    (component as any).buscarComboOAbrirDialogo();
  };

  it("emite el combo con la cantidad y limpia el buscador", () => {
    const combo = { codigo: "00001", descripcion: "CANASTA" } as Combo;
    comboService.onPorCodigo.and.returnValue(of(combo));
    component.cantidadControl.setValue(3);
    buscar(" 00001 ");
    expect(comboService.onPorCodigo).toHaveBeenCalledWith("00001");
    expect(emitidos).toEqual([{ combo, cantidad: 3 }]);
    expect(abrirDialogo).not.toHaveBeenCalled();
    expect(component.buscadorControl.value).toBeNull();
    expect(component.cantidadControl.value).toBe(1);
  });

  it("sin combo, con error GraphQL o con error de red abre el diálogo sin avisos", () => {
    const respuestas = [of(null), throwError(() => ({ message: "Cannot query field comboPorCodigo" })), throwError(() => new Error("red"))];
    for (const respuesta of respuestas) {
      comboService.onPorCodigo.and.returnValue(respuesta);
      buscar("00001");
    }
    expect(abrirDialogo).toHaveBeenCalledTimes(3);
    expect(emitidos).toEqual([]);
    expect(avisos).toEqual([]);
  });

  it("un texto con letras, espacios o símbolos no consulta: va directo al diálogo", () => {
    buscar("coca cola");
    buscar("CANASTA1");
    buscar("ZZ'TICKET1");
    expect(comboService.onPorCodigo).not.toHaveBeenCalled();
    expect(abrirDialogo).toHaveBeenCalledTimes(3);
  });

  it("con la vista de precios no consulta ni emite", () => {
    component.mostrarPrecios = true;
    buscar("00001");
    expect(comboService.onPorCodigo).not.toHaveBeenCalled();
    expect(abrirDialogo).toHaveBeenCalledTimes(1);
    expect(emitidos).toEqual([]);
  });
});
