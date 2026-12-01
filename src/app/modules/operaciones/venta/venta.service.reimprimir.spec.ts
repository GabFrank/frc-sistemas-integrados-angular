import { ApolloError } from "@apollo/client/core";
import { EMPTY, of, throwError } from "rxjs";
import { catchError } from "rxjs/operators";
import { VentaService } from "./venta.service";

/** Reimprimir una venta: PDV contra el filial, y lista de ventas de la caja contra el central (por cliente o servidor). */
describe("VentaService.onReimprimirVenta", () => {
  let svc: VentaService;
  let impresionPos: any;
  let genericService: any;
  let avisos: string[];

  beforeEach(() => {
    avisos = [];
    impresionPos = {
      contextoImpresionServidor: { timeoutMs: 60000, silenciarAvisoTimeout: true },
      porCliente: (servidor: boolean) => servidor === false && impresionPos.estaPc,
      imprimeEstaPc: () => impresionPos.estaPc,
      estaPc: false,
      imprimirTicket: jasmine.createSpy("imprimirTicket").and.returnValue(of(true)),
      imprimirTicketCentral: jasmine.createSpy("imprimirTicketCentral").and.returnValue(of(true)),
      avisarSinRespuesta: (que: string) => catchError(() => {
        avisos.push(que);
        return EMPTY;
      }),
    };
    genericService = { onCustomMutation: jasmine.createSpy("onCustomMutation").and.returnValue(of(true)) };
    svc = Object.create(VentaService.prototype);
    Object.assign(svc as any, {
      impresionPos,
      genericService,
      reimprimirVenta: {},
      configService: { getConfig: () => ({ printers: { ticket: "ticket" }, local: "CAJA 1" }) },
    });
  });

  it("PDV en «desde esta PC»: pide el ticket al filial, como siempre", (done) => {
    impresionPos.estaPc = true;
    svc.onReimprimirVenta(79270, false).subscribe((ok) => {
      expect(ok).toBeTrue();
      expect(impresionPos.imprimirTicket).toHaveBeenCalledWith("VENTA", 79270, jasmine.any(String));
      expect(impresionPos.imprimirTicketCentral).not.toHaveBeenCalled();
      done();
    });
  });

  it("caja contra el central en «desde esta PC»: el central arma el ticket y sale por esta PC", (done) => {
    impresionPos.estaPc = true;
    svc.onReimprimirVenta(79270, true, 24).subscribe((ok) => {
      expect(ok).toBeTrue();
      expect(impresionPos.imprimirTicketCentral).toHaveBeenCalledWith("VENTA", 79270, 24, jasmine.any(String));
      expect(genericService.onCustomMutation).not.toHaveBeenCalled();
      done();
    });
  });

  it("si no salió por esta PC devuelve null (no se avisa éxito)", (done) => {
    impresionPos.estaPc = true;
    impresionPos.imprimirTicketCentral.and.returnValue(of(false));
    svc.onReimprimirVenta(79270, true, 24).subscribe((ok) => {
      expect(ok).toBeNull();
      done();
    });
  });

  it("caja por servidor: la mutation lleva sucId y el contexto de impresión", (done) => {
    svc.onReimprimirVenta(79270, true, 24).subscribe((ok) => {
      expect(ok).toBeTrue();
      const [, vars, servidor, silent, opciones] = genericService.onCustomMutation.calls.mostRecent().args;
      expect(vars).toEqual({ id: 79270, printerName: "ticket", local: "CAJA 1", sucId: 24 });
      expect(servidor).toBeTrue();
      expect(silent).toBeFalse();
      expect(opciones).toBe(impresionPos.contextoImpresionServidor);
      done();
    });
  });

  it("un rechazo del servidor (ya avisado por el genérico) no suma el aviso de «sin respuesta»", (done) => {
    genericService.onCustomMutation.and.returnValue(throwError(() => [{ message: "No autorizado" }]));
    let emitio = false;
    svc.onReimprimirVenta(79270, true, 24).subscribe({
      next: () => (emitio = true),
      complete: () => {
        expect(emitio).toBeFalse();
        expect(avisos).toEqual([]);
        done();
      },
    });
  });

  it("sin respuesta del servidor avisa", (done) => {
    genericService.onCustomMutation.and.returnValue(
      throwError(() => new ApolloError({ networkError: new Error("Http failure") })));
    svc.onReimprimirVenta(79270, true, 24).subscribe({
      complete: () => {
        expect(avisos).toEqual(["la reimpresión de la venta"]);
        done();
      },
    });
  });

  it("sin sucId (llamador viejo) va por la mutation aunque esté «desde esta PC»", (done) => {
    impresionPos.estaPc = true;
    svc.onReimprimirVenta(79270).subscribe(() => {
      expect(impresionPos.imprimirTicketCentral).not.toHaveBeenCalled();
      expect(genericService.onCustomMutation).toHaveBeenCalled();
      done();
    });
  });

  it("PDV por servidor (filial): la mutation de siempre, sin el contexto de impresión", (done) => {
    svc.onReimprimirVenta(79270, false).subscribe(() => {
      const [, vars, servidor, ...resto] = genericService.onCustomMutation.calls.mostRecent().args;
      expect(vars.id).toBe(79270);
      expect(servidor).toBeFalse();
      expect(resto).toEqual([]);
      done();
    });
  });
});
