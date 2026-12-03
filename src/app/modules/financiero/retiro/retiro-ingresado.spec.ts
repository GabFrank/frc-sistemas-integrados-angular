import { CajaSinRetiro, RetiroIngresado, textoCajaSinRetiroIngresada, textoRetiroIngresado } from './retiro.model';

describe('textoRetiroIngresado', () => {
  const base: RetiroIngresado = {
    retiroId: 1151, sucursalId: 24, sucursalNombre: 'SUC. KM2', cajaSalidaId: 662,
    cajaVirtualId: 3, cajaVirtualNombre: 'TESORERIA', movimientoId: 90, usuario: 'JUAN PEREZ',
    ingresadoEn: '2026-11-14 18:30', // así lo manda el escalar Date del central

  };

  it('nombra la caja mayor, el usuario y la fecha', () => {
    expect(textoRetiroIngresado(base))
      .toBe('Caja #662 (SUC. KM2): retiro #1151 procesado en TESORERIA por JUAN PEREZ el 14/11/26 18:30');
  });

  it('sin usuario lo ingresó el sistema', () => {
    expect(textoRetiroIngresado({ ...base, usuario: null }))
      .toBe('Caja #662 (SUC. KM2): retiro #1151 procesado en TESORERIA por el sistema el 14/11/26 18:30');
  });

  it('sin movimiento pero con caja mayor: procesado sin montos', () => {
    expect(textoRetiroIngresado({ ...base, movimientoId: null, usuario: null, ingresadoEn: null }))
      .toBe('Caja #662 (SUC. KM2): retiro #1151 procesado en TESORERIA sin montos');
  });

  it('sin movimiento ni caja mayor: dado por procesado', () => {
    expect(textoRetiroIngresado({ ...base, movimientoId: null, cajaVirtualId: null, cajaVirtualNombre: null, usuario: null, ingresadoEn: null }))
      .toBe('Caja #662 (SUC. KM2): retiro #1151 dado por procesado sin ingreso a caja mayor');
  });

  it('con montos los muestra después del número de retiro', () => {
    expect(textoRetiroIngresado({ ...base, retiroGs: 1500000, retiroRs: 200 }))
      .toBe(`Caja #662 (SUC. KM2): retiro #1151 (${(1500000).toLocaleString('es-PY')} Gs · 200 R$) procesado en TESORERIA por JUAN PEREZ el 14/11/26 18:30`);
  });

  it('con una sola moneda en dólares', () => {
    expect(textoRetiroIngresado({ ...base, retiroDs: 50 }))
      .toContain('retiro #1151 (50 US$) procesado en TESORERIA');
  });

  it('sin movimiento no muestra montos aunque vengan', () => {
    expect(textoRetiroIngresado({ ...base, movimientoId: null, usuario: null, ingresadoEn: null, retiroGs: 1000 }))
      .toBe('Caja #662 (SUC. KM2): retiro #1151 procesado en TESORERIA sin montos');
  });

  it('sin nombre de sucursal usa el id', () => {
    expect(textoRetiroIngresado({ ...base, sucursalNombre: null })).toContain('Caja #662 (sucursal 24)');
  });
});

describe('textoCajaSinRetiroIngresada', () => {
  const base = {
    cajaId: 662, sucursalId: 24, sucursalNombre: 'SUC. KM2', abierta: false, cajaVirtualNombre: 'TESORERIA',
    usuario: 'JUAN PEREZ', ingresadoEn: '2026-12-01 22:05', montoGs: 500000, montoRs: 150.5,
  } as CajaSinRetiro;

  it('dice dónde, cuánto, quién y cuándo', () => {
    expect(textoCajaSinRetiroIngresada(base))
      .toBe('Caja #662 (SUC. KM2): ingresada sin retiro (500.000 Gs · 150,5 R$) en TESORERIA por JUAN PEREZ el 01/12/26 22:05');
  });

  it('si la caja se reabrió, avisa qué hacer con el retiro que llegue', () => {
    expect(textoCajaSinRetiroIngresada({ ...base, abierta: true }))
      .toContain('. La caja se reabrió: si el cajero hizo el retiro, anulá este ingreso desde la caja mayor antes de procesarlo.');
  });
});
