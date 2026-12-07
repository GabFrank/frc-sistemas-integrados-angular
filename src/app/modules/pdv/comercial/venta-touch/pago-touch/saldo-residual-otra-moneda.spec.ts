import { PagoTouchComponent } from "./pago-touch.component";

/**
 * #843: con el PDV en guaraníes, cobrar todo el saldo en R$ con el monto propuesto (90.000 / 1.150 = 78,26) dejaba
 * 1 Gs. y no se podía finalizar. Componente sin levantar (Object.create), como valor-texto-otra-moneda.spec.ts.
 */
describe("PagoTouchComponent: resto de redondeo al cobrar en otra moneda (#843)", () => {
  const GS = { id: 1, denominacion: "GUARANI", cambio: 1, decimales: 0 };
  const RS = { id: 2, denominacion: "REAL", cambio: 1150, decimales: 2 };
  let c: any;

  function abrir(valorDelCampo: number): void {
    c = Object.create(PagoTouchComponent.prototype);
    const valores: any = { valor: valorDelCampo, saldo: 90000 };
    const control = (k: string) => ({ get value() { return valores[k]; }, setValue: (v: any) => (valores[k] = v) });
    const controls = { valor: control("valor"), saldo: control("saldo"), moneda: control("moneda") };
    c.formGroup = { valid: true, controls, get: (k: string) => controls[k] };
    c.data = { valor: 90000 };
    c.valorParcialPagado = 0;
    c.esOtraMoneda = false;
    c.monedas = [GS, RS];
    c.monedaBase = GS;
    c.selectedMoneda = RS;
    c.monedaModulo = { empresa$: { value: GS } };
    c.monedasService = { decimalesDeMoneda: (m: any) => m?.decimales ?? 0 };
    c.selectedFormaPago = { descripcion: "EFECTIVO" };
    c.formaPagoList = [{ descripcion: "EFECTIVO" }];
    c.cobroDetalleList = [];
    c.notificacionSnackbar = { openWarn: () => {} };
    c.setFormaPago = () => {};
    c.setFocusToValorInput = () => {};
    c.escanearSiEsTarjeta = () => false;
    c.valores = valores;
  }

  it("R$ 78,26 por 90.000 Gs. cierra el saldo en 0", () => {
    abrir(78.26);
    c.addCobroDetalle();
    expect(c.cobroDetalleList.length).toBe(1);
    expect(c.cobroDetalleList[0].valor).toBe(78.26); // la línea queda como se cobró
    expect(c.valores.saldo).toBe(0);
    expect(c.valores.valor).toBe(0);
    expect(c.saldoCero()).toBeTrue();
  });

  it("al borrar esa línea el saldo vuelve al total", () => {
    abrir(78.26);
    c.addCobroDetalle();
    c.onDeleteItem(c.cobroDetalleList[0], 0);
    expect(c.cobroDetalleList.length).toBe(0);
    expect(c.valores.saldo).toBeCloseTo(90000, 6);
  });

  it("un pago parcial en R$ sigue pidiendo el resto", () => {
    abrir(78.25); // 89.987,5 Gs.
    c.addCobroDetalle();
    expect(c.valores.saldo).toBeCloseTo(12.5, 6);
    expect(c.saldoCero()).toBeFalse();
  });

  it("el resto de la línea en R$ cierra aunque después se cobre en guaraníes", () => {
    abrir(39.13); // 44.999,5 Gs.
    c.addCobroDetalle();
    c.selectedMoneda = GS;
    c.formGroup.controls.valor.setValue(45000);
    c.addCobroDetalle();
    expect(c.cobroDetalleList.length).toBe(2);
    expect(c.valores.saldo).toBe(0);
  });
});
