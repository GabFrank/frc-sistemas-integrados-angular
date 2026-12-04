import { PagoTouchComponent } from "./pago-touch.component";

/**
 * #841: con el PDV en otra moneda, un «valor» en texto (el saldo con toFixed al cambiar de moneda) dejaba la línea
 * en NaN y corrompía el saldo. Componente sin levantar (Object.create), como cotizacion-delivery.spec.ts.
 */
describe("PagoTouchComponent: valor en texto con el PDV en otra moneda (#841)", () => {
  const GS = { id: 1, denominacion: "GUARANI", cambio: 1, decimales: 0 };
  const USD = { id: 3, denominacion: "DOLAR", cambio: 6500, decimales: 2 };
  const RS = { id: 2, denominacion: "REAL", cambio: 1300, decimales: 2 };
  let c: any;
  let avisos: string[];

  function abrir(valorDelCampo: any): void {
    c = Object.create(PagoTouchComponent.prototype);
    avisos = [];
    const valores: any = { valor: valorDelCampo, saldo: 100 };
    const control = (k: string) => ({ get value() { return valores[k]; }, setValue: (v: any) => (valores[k] = v) });
    const controls = { valor: control("valor"), saldo: control("saldo"), moneda: control("moneda") };
    c.formGroup = { valid: true, controls, get: (k: string) => controls[k] };
    c.data = { valor: 100 }; // 100 US$
    c.valorParcialPagado = 0;
    c.esOtraMoneda = true;
    c.monedas = [GS, USD, RS];
    c.monedaBase = USD;
    c.selectedMoneda = RS;
    c.monedaModulo = { empresa$: { value: GS } };
    c.monedasService = { decimalesDeMoneda: (m: any) => m?.decimales ?? 0 };
    c.selectedFormaPago = { descripcion: "EFECTIVO" };
    c.formaPagoList = [{ descripcion: "EFECTIVO" }];
    c.cobroDetalleList = [];
    c.notificacionSnackbar = { openWarn: (m: string) => avisos.push(m) };
    c.setFormaPago = () => {};
    c.setFocusToValorInput = () => {};
    c.escanearSiEsTarjeta = () => false;
    c.valores = valores;
  }

  it("«462.90» en R$ registra 462.9 y el saldo queda finito", () => {
    abrir("462.90");
    c.addCobroDetalle();
    expect(c.cobroDetalleList.length).toBe(1);
    expect(c.cobroDetalleList[0].valor).toBe(462.9);
    // 462,90 R$ × 1300/6500 = 92,58 US$
    expect(c.valorParcialPagado).toBeCloseTo(92.58, 6);
    expect(isFinite(c.valores.saldo)).toBeTrue();
    expect(avisos).toEqual([]);
  });

  it("un monto que no es número no agrega línea, avisa y no toca el saldo", () => {
    abrir("abc");
    c.addCobroDetalle();
    expect(c.cobroDetalleList.length).toBe(0);
    expect(c.valorParcialPagado).toBe(0);
    expect(avisos.length).toBe(1);
    expect(c.valores.valor).toBeCloseTo(500, 6); // el saldo de 100 US$ en R$
  });
});
