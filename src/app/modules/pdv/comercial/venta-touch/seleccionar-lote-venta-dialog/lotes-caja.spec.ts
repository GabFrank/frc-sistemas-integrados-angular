import {
  etiquetaDeLotes,
  etiquetaLote,
  infoLote,
  juntarLotesDeLinea,
  loteMasProximoAVencer,
  loteUnicoParaAsignar,
  partirLotesDeLinea,
  repartirLotes,
  sumarLotes
} from './lotes-caja';
import { SeleccionarLoteVentaDialogComponent } from './seleccionar-lote-venta-dialog.component';
import { VentaItem } from '../../../../operaciones/venta/venta-item.model';

const lote = (loteId: number, disp: number, venc?: string): any => ({
  loteId, numeroLote: 'L' + loteId, cantidadDisponible: disp,
  fechaVencimiento: venc ? new Date(venc) : null
});

describe('lotes-caja (lotes flexibles #429)', () => {
  it('un solo lote con saldo se asigna sin selector, acotado al saldo', () => {
    const d = loteUnicoParaAsignar([lote(1, 3, '2027-01-01')], 5);
    expect(d).toEqual({ tipo: 'unico', lote: { loteId: 1, cantidad: 3, origen: 'UNICO' } });
  });
  it('ignora la fila SIN LOTE y los lotes en 0', () => {
    const d = loteUnicoParaAsignar([lote(null, 9), lote(2, 0), lote(3, 10)], 2);
    expect(d).toEqual({ tipo: 'unico', lote: { loteId: 3, cantidad: 2, origen: 'UNICO' } });
  });
  it('sin stock por lote agrega automático', () => {
    expect(loteUnicoParaAsignar([], 2).tipo).toBe('automatico');
    expect(loteUnicoParaAsignar([lote(1, 0)], 2).tipo).toBe('automatico');
  });
  it('varios lotes abren el selector', () => {
    expect(loteUnicoParaAsignar([lote(1, 1), lote(2, 1)], 2).tipo).toBe('selector');
  });
  it('premarca el de vencimiento más próximo; sin fecha va al final', () => {
    const l = loteMasProximoAVencer([lote(1, 5), lote(2, 5, '2027-06-01'), lote(3, 5, '2027-01-01'), lote(4, 0, '2026-01-01')]);
    expect(l.loteId).toBe(3);
  });
  it('etiqueta con número y vencimiento corto', () => {
    expect(etiquetaLote('L2610A', '2027-06-30')).toBe('Lote L2610A · Vto 30/06/27');
    expect(etiquetaLote('L2611A', '31/08/2027')).toBe('Lote L2611A · Vto 31/08/27');
    expect(etiquetaLote('X', null)).toBe('Lote X');
  });
});

describe('lotes-caja: juntar y partir líneas (#892)', () => {
  const info = {
    '1': infoLote('A', '2027-06-30'),
    '2': infoLote('B', '2027-08-31'),
    '3': infoLote('C', '2027-01-15'),
    '4': infoLote('D', '2028-01-31'),
    '5': infoLote('E', '2027-12-31', '2027-02-01')
  };
  const A = 'Lote A · Vto 30/06/27';
  const B = 'Lote B · Vto 31/08/27';

  it('suma por loteId: A+B quedan los dos, A+A queda uno solo', () => {
    expect(sumarLotes([{ loteId: 1, cantidad: 1 }], [{ loteId: 2, cantidad: 1 }]))
      .toEqual([{ loteId: 1, cantidad: 1 }, { loteId: 2, cantidad: 1 }]);
    expect(sumarLotes([{ loteId: 1, cantidad: 1 }], [{ loteId: 1, cantidad: 1 }]))
      .toEqual([{ loteId: 1, cantidad: 2 }]);
    expect(sumarLotes(null, [])).toBeNull();
  });

  it('el mismo lote como número y como texto (ID de GraphQL) se suma en una entrada', () => {
    expect(sumarLotes([{ loteId: '106' as any, cantidad: 1 }], [{ loteId: 106, cantidad: 2 }]))
      .toEqual([{ loteId: '106' as any, cantidad: 3 }]);
  });

  it('reparte las primeras unidades y deja el resto', () => {
    expect(repartirLotes([{ loteId: 1, cantidad: 4 }, { loteId: 2, cantidad: 8 }], 6)).toEqual({
      tomados: [{ loteId: 1, cantidad: 4 }, { loteId: 2, cantidad: 2 }],
      resto: [{ loteId: 2, cantidad: 6 }]
    });
  });

  it('un solo lote: el texto de siempre, sin cantidad ni tooltip', () => {
    expect(etiquetaDeLotes([{ loteId: 1, cantidad: 2 }], info, 2)).toEqual({ etiqueta: A, etiquetaCompleta: null });
  });

  it('varios lotes: con cantidad, ordenados por retiro o vencimiento, «Lote automático» si no cubren', () => {
    const r = etiquetaDeLotes([{ loteId: 2, cantidad: 1 }, { loteId: 1, cantidad: 2 }], info, 4);
    expect(r.etiqueta).toBe('Lote A ×2 · Vto 30/06/27 + Lote B ×1 · Vto 31/08/27 + Lote automático');
    expect(r.etiquetaCompleta).toBeNull();
  });

  it('muestra como mucho 3 (los que salen primero) y el resto va al tooltip', () => {
    const lotes = [1, 2, 3, 4, 5].map((loteId) => ({ loteId, cantidad: 1 }));
    const r = etiquetaDeLotes(lotes, info, 5);
    // C vence 15/01/27; E tiene retiro 01/02/27 (manda sobre su vencimiento); después A.
    expect(r.etiqueta).toBe(
      'Lote C ×1 · Vto 15/01/27 + Lote E ×1 · Vto 31/12/27 + Lote A ×1 · Vto 30/06/27 … y 2 lotes más'
    );
    expect(r.etiquetaCompleta.split('\n')).toEqual([
      'Lote C ×1 · Vto 15/01/27', 'Lote E ×1 · Vto 31/12/27', 'Lote A ×1 · Vto 30/06/27',
      'Lote B ×1 · Vto 31/08/27', 'Lote D ×1 · Vto 31/01/28'
    ]);
  });

  it('con lotes ocultos, «Lote automático» va al final, después de «… y N lotes más»', () => {
    const lotes = [1, 2, 3, 4].map((loteId) => ({ loteId, cantidad: 1 }));
    const r = etiquetaDeLotes(lotes, info, 5);
    expect(r.etiqueta).toBe(
      'Lote C ×1 · Vto 15/01/27 + Lote A ×1 · Vto 30/06/27 + Lote B ×1 · Vto 31/08/27 … y 1 lote más + Lote automático'
    );
    expect(r.etiquetaCompleta.endsWith('\nLote automático')).toBe(true);
  });

  it('1 del lote A y después 1 del B: una línea con los dos', () => {
    const res = juntarLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 1 }], info: { '1': info['1'] }, etiqueta: A, unidades: 1 },
      { lotes: [{ loteId: 2, cantidad: 1 }], info: { '2': info['2'] }, etiqueta: B, unidades: 1 }
    );
    expect(res.lotes).toEqual([{ loteId: 1, cantidad: 1 }, { loteId: 2, cantidad: 1 }]);
    expect(res.etiqueta).toBe('Lote A ×1 · Vto 30/06/27 + Lote B ×1 · Vto 31/08/27');
  });

  it('el mismo lote escaneado dos veces suma en ese lote, nada sin lote', () => {
    const res = juntarLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 1 }], info: { '1': info['1'] }, etiqueta: A, unidades: 1 },
      { lotes: [{ loteId: 1, cantidad: 1 }], info: { '1': info['1'] }, etiqueta: A, unidades: 1 }
    );
    expect(res.lotes).toEqual([{ loteId: 1, cantidad: 2 }]);
    expect(res.etiqueta).toBe(A);
  });

  it('una carga elegida y otra «Lote automático»: conserva lo elegido', () => {
    const res = juntarLotesDeLinea(
      { lotes: null, info: null, etiqueta: 'Lote automático', unidades: 1 },
      { lotes: [{ loteId: 2, cantidad: 1 }], info: { '2': info['2'] }, etiqueta: B, unidades: 1 }
    );
    expect(res.lotes).toEqual([{ loteId: 2, cantidad: 1 }]);
    expect(res.etiqueta).toBe(`${B} + Lote automático`);
  });

  it('sin lotes elegidos (sin control de lote) queda igual que antes', () => {
    const res = juntarLotesDeLinea({ lotes: null, unidades: 1 }, { lotes: null, unidades: 2 });
    expect(res).toEqual({ lotes: null, info: null, etiqueta: null, etiquetaCompleta: null, automatico: null });
  });

  it('recorta lotes de más antes de sumar', () => {
    const res = juntarLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 12 }], info, etiqueta: A, unidades: 2 },
      { lotes: [{ loteId: 1, cantidad: 1 }], info, etiqueta: A, unidades: 1 }
    );
    expect(res.lotes).toEqual([{ loteId: 1, cantidad: 3 }]);
  });

  it('al pasar unidades a una caja reparte los lotes y no deja un texto falso', () => {
    // 14 unidades: 6 del lote A y 8 del B; la caja de 12 se lleva 12.
    const { caja, sueltas } = partirLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 6 }, { loteId: 2, cantidad: 8 }], info, etiqueta: '', unidades: 14 },
      12
    );
    expect(caja.lotes).toEqual([{ loteId: 1, cantidad: 6 }, { loteId: 2, cantidad: 6 }]);
    expect(caja.etiqueta).toBe('Lote A ×6 · Vto 30/06/27 + Lote B ×6 · Vto 31/08/27');
    expect(sueltas.lotes).toEqual([{ loteId: 2, cantidad: 2 }]);
    expect(sueltas.etiqueta).toBe(B);
  });

  it('si los lotes elegidos no llegan a la caja, la caja dice «Lote automático»', () => {
    const { caja, sueltas } = partirLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 2 }], info, etiqueta: A, unidades: 14 },
      12
    );
    expect(caja.lotes).toEqual([{ loteId: 1, cantidad: 2 }]);
    expect(caja.etiqueta).toBe(`${A} + Lote automático`);
    expect(sueltas.lotes).toBeNull();
    expect(sueltas.etiqueta).toBe('Lote automático');
  });

  it('una línea sin lotes elegidos deja el mismo texto en las dos partes', () => {
    const { caja, sueltas } = partirLotesDeLinea({ lotes: null, etiqueta: 'Lote automático', unidades: 14 }, 12);
    expect(caja.etiqueta).toBe('Lote automático');
    expect(sueltas.etiqueta).toBe('Lote automático');
  });
});

describe('origen de la asignación (#895)', () => {
  const linea = (lotes: any, automatico: any, unidades = 1): any => ({ lotes, automatico, unidades });

  it('conserva el origen de cada lote al juntar', () => {
    const res = juntarLotesDeLinea(
      linea([{ loteId: 1, cantidad: 1, origen: 'ELEGIDO' }], false),
      linea([{ loteId: 2, cantidad: 1, origen: 'SUGERIDO' }], false)
    );
    expect(res.lotes.map((l) => l.origen)).toEqual(['ELEGIDO', 'SUGERIDO']);
    expect(res.automatico).toBe(false);
  });

  it('el mismo lote con dos orígenes queda con el más dudoso, en cualquier orden', () => {
    const a = [{ loteId: 1, cantidad: 1, origen: 'ELEGIDO' }] as any;
    const b = [{ loteId: 1, cantidad: 1, origen: 'SUGERIDO' }] as any;
    const c = [{ loteId: 1, cantidad: 1, origen: 'UNICO' }] as any;
    expect(sumarLotes(a, b)).toEqual([{ loteId: 1, cantidad: 2, origen: 'SUGERIDO' }]);
    expect(sumarLotes(b, a)).toEqual([{ loteId: 1, cantidad: 2, origen: 'SUGERIDO' }]);
    expect(sumarLotes(a, c)).toEqual([{ loteId: 1, cantidad: 2, origen: 'UNICO' }]);
  });

  it('una carga automática marca la línea, sin perder lo elegido', () => {
    const res = juntarLotesDeLinea(linea(null, true), linea([{ loteId: 2, cantidad: 1, origen: 'ELEGIDO' }], false));
    expect(res.automatico).toBe(true);
    expect(res.lotes[0].origen).toBe('ELEGIDO');
  });

  it('un producto sin control de lote no lleva marca', () => {
    expect(juntarLotesDeLinea(linea(null, undefined), linea(null, undefined)).automatico).toBeNull();
    expect(partirLotesDeLinea(linea(null, undefined, 14), 12).caja.automatico).toBeNull();
  });

  it('al pasar unidades a una caja las dos partes conservan origen y marca', () => {
    const { caja, sueltas } = partirLotesDeLinea(linea([{ loteId: 1, cantidad: 13, origen: 'ELEGIDO' }], true, 14), 12);
    expect(caja.lotes).toEqual([{ loteId: 1, cantidad: 12, origen: 'ELEGIDO' }]);
    expect(sueltas.lotes).toEqual([{ loteId: 1, cantidad: 1, origen: 'ELEGIDO' }]);
    expect([caja.automatico, sueltas.automatico]).toEqual([true, true]);
  });

  it('toInput manda la marca solo si el producto lleva lote', () => {
    const item = new VentaItem();
    expect('loteAutomatico' in item.toInput()).toBe(false);
    item.loteAutomatico = false;
    expect(item.toInput().loteAutomatico).toBe(false);
  });
});

describe('SeleccionarLoteVentaDialogComponent - origen (#895)', () => {
  const proto: any = SeleccionarLoteVentaDialogComponent.prototype;
  const fila = (loteId: number): any => ({ loteId, numeroLote: 'L' + loteId, disponible: 10, cantidad: 0, seleccionado: false });

  function ctx(): any {
    const c = Object.assign(Object.create(proto), {
      seleccion: new Map(), universo: [], cantidadRequerida: 2, pendiente: 2, lotesElegidos: [],
      filas: [fila(1), fila(2)], totalElementos: 2, dialogoAbierto: false,
      cdr: { markForCheck: () => {} }, dialogRef: { close: jasmine.createSpy() }
    });
    proto.premarcarMasProximo.call(c, [lote(1, 10, '2027-01-01'), lote(2, 10, '2027-02-01')]);
    proto.recalcular.call(c);
    return c;
  }
  const confirmado = (c: any) => {
    proto.confirmar.call(c);
    return c.dialogRef.close.calls.mostRecent().args[0].lotes;
  };

  it('confirmar el premarcado sin tocarlo es SUGERIDO', () => {
    expect(confirmado(ctx())).toEqual([{ loteId: 1, cantidad: 2, origen: 'SUGERIDO' }]);
  });

  it('marcar otro lote es ELEGIDO', () => {
    const c = ctx();
    proto.alternarLote.call(c, c.filas[1]);
    expect(confirmado(c)).toEqual([{ loteId: 2, cantidad: 2, origen: 'ELEGIDO' }]);
  });

  it('tipear el mismo lote que venía marcado es ELEGIDO', () => {
    const c = ctx();
    c.filas = [c.filas[0]];
    proto.elegirUnicoResultado.call(c);
    expect(confirmado(c)).toEqual([{ loteId: 1, cantidad: 2, origen: 'ELEGIDO' }]);
  });

  it('destildar y volver a tildar el premarcado es ELEGIDO', () => {
    const c = ctx();
    proto.alternarLote.call(c, c.filas[0]);
    proto.alternarLote.call(c, c.filas[0]);
    expect(confirmado(c)).toEqual([{ loteId: 1, cantidad: 2, origen: 'ELEGIDO' }]);
  });
});
