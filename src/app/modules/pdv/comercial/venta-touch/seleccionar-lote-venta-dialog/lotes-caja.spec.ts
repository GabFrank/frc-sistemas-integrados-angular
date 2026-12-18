import {
  etiquetaDeLotes,
  etiquetaLote,
  juntarLotesDeLinea,
  loteMasProximoAVencer,
  loteUnicoParaAsignar,
  partirLotesDeLinea,
  repartirLotes,
  sumarLotes
} from './lotes-caja';

const lote = (loteId: number, disp: number, venc?: string): any => ({
  loteId, numeroLote: 'L' + loteId, cantidadDisponible: disp,
  fechaVencimiento: venc ? new Date(venc) : null
});

describe('lotes-caja (lotes flexibles #429)', () => {
  it('un solo lote con saldo se asigna sin selector, acotado al saldo', () => {
    const d = loteUnicoParaAsignar([lote(1, 3, '2027-01-01')], 5);
    expect(d).toEqual({ tipo: 'unico', lote: { loteId: 1, cantidad: 3 } });
  });
  it('ignora la fila SIN LOTE y los lotes en 0', () => {
    const d = loteUnicoParaAsignar([lote(null, 9), lote(2, 0), lote(3, 10)], 2);
    expect(d).toEqual({ tipo: 'unico', lote: { loteId: 3, cantidad: 2 } });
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
  const A = 'Lote A · Vto 30/06/27';
  const B = 'Lote B · Vto 31/08/27';
  const etiquetas = { 1: A, 2: B };

  it('suma por loteId: A+B quedan los dos, A+A queda uno solo', () => {
    expect(sumarLotes([{ loteId: 1, cantidad: 1 }], [{ loteId: 2, cantidad: 1 }]))
      .toEqual([{ loteId: 1, cantidad: 1 }, { loteId: 2, cantidad: 1 }]);
    expect(sumarLotes([{ loteId: 1, cantidad: 1 }], [{ loteId: 1, cantidad: 1 }]))
      .toEqual([{ loteId: 1, cantidad: 2 }]);
    expect(sumarLotes(null, [])).toBeNull();
  });

  it('reparte las primeras unidades y deja el resto', () => {
    expect(repartirLotes([{ loteId: 1, cantidad: 4 }, { loteId: 2, cantidad: 8 }], 6)).toEqual({
      tomados: [{ loteId: 1, cantidad: 4 }, { loteId: 2, cantidad: 2 }],
      resto: [{ loteId: 2, cantidad: 6 }]
    });
  });

  it('etiqueta con todos los lotes y «Lote automático» si no cubren todo', () => {
    expect(etiquetaDeLotes([{ loteId: 1, cantidad: 1 }, { loteId: 2, cantidad: 1 }], etiquetas, 2)).toBe(`${A} + ${B}`);
    expect(etiquetaDeLotes([{ loteId: 1, cantidad: 1 }], etiquetas, 3)).toBe(`${A} + Lote automático`);
    expect(etiquetaDeLotes(null, etiquetas, 3)).toBeNull();
  });

  it('1 del lote A y después 1 del B: una línea con los dos', () => {
    const res = juntarLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 1 }], etiquetas: { 1: A }, etiqueta: A, unidades: 1 },
      { lotes: [{ loteId: 2, cantidad: 1 }], etiquetas: { 2: B }, etiqueta: B, unidades: 1 }
    );
    expect(res.lotes).toEqual([{ loteId: 1, cantidad: 1 }, { loteId: 2, cantidad: 1 }]);
    expect(res.etiqueta).toBe(`${A} + ${B}`);
  });

  it('el mismo lote escaneado dos veces suma en ese lote, nada sin lote', () => {
    const res = juntarLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 1 }], etiquetas: { 1: A }, etiqueta: A, unidades: 1 },
      { lotes: [{ loteId: 1, cantidad: 1 }], etiquetas: { 1: A }, etiqueta: A, unidades: 1 }
    );
    expect(res.lotes).toEqual([{ loteId: 1, cantidad: 2 }]);
    expect(res.etiqueta).toBe(A);
  });

  it('una carga elegida y otra «Lote automático»: conserva lo elegido', () => {
    const res = juntarLotesDeLinea(
      { lotes: null, etiquetas: null, etiqueta: 'Lote automático', unidades: 1 },
      { lotes: [{ loteId: 2, cantidad: 1 }], etiquetas: { 2: B }, etiqueta: B, unidades: 1 }
    );
    expect(res.lotes).toEqual([{ loteId: 2, cantidad: 1 }]);
    expect(res.etiqueta).toBe(`${B} + Lote automático`);
  });

  it('sin lotes elegidos (sin control de lote) queda igual que antes', () => {
    const res = juntarLotesDeLinea({ lotes: null, unidades: 1 }, { lotes: null, unidades: 2 });
    expect(res).toEqual({ lotes: null, etiquetas: null, etiqueta: null });
  });

  it('recorta lotes de más antes de sumar', () => {
    const res = juntarLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 12 }], etiquetas: { 1: A }, etiqueta: A, unidades: 2 },
      { lotes: [{ loteId: 1, cantidad: 1 }], etiquetas: { 1: A }, etiqueta: A, unidades: 1 }
    );
    expect(res.lotes).toEqual([{ loteId: 1, cantidad: 3 }]);
  });

  it('al pasar unidades a una caja reparte los lotes y no deja un texto falso', () => {
    // 14 unidades: 6 del lote A y 8 del B; la caja de 12 se lleva 12.
    const { caja, sueltas } = partirLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 6 }, { loteId: 2, cantidad: 8 }], etiquetas, etiqueta: `${A} + ${B}`, unidades: 14 },
      12
    );
    expect(caja.lotes).toEqual([{ loteId: 1, cantidad: 6 }, { loteId: 2, cantidad: 6 }]);
    expect(caja.etiqueta).toBe(`${A} + ${B}`);
    expect(sueltas.lotes).toEqual([{ loteId: 2, cantidad: 2 }]);
    expect(sueltas.etiqueta).toBe(B);
  });

  it('si los lotes elegidos no llegan a la caja, la caja dice «Lote automático»', () => {
    const { caja, sueltas } = partirLotesDeLinea(
      { lotes: [{ loteId: 1, cantidad: 2 }], etiquetas, etiqueta: A, unidades: 14 },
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
