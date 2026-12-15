import { filasItems, pareceCompraACredito, ItemAgrupable } from './compras-credito';

describe('compras-credito (#764)', () => {
  const salario: ItemAgrupable = { id: 1, descripcion: 'SALARIO BASE', monto: 3100000, tipo: 'HABER', referenciaTipo: undefined };
  const ips: ItemAgrupable = { id: 2, descripcion: 'DESCUENTO IPS', monto: 279000, tipo: 'DESCUENTO', referenciaTipo: undefined };
  const cuota = (id: number, monto: number, tipo = 'DESCUENTO'): ItemAgrupable =>
    ({ id, descripcion: 'CUOTA CREDITO - venta #' + id, monto, tipo, referenciaTipo: 'CREDITO_CONVENIO_CUOTA' });
  const bodega = { consolidar: true, descripcion: 'COMPRAS EN LA BODEGA' };

  it('sin agrupacion (apagada o sin leer) devuelve la lista tal cual', () => {
    const items = [salario, cuota(10, 1000), cuota(11, 2000)];
    expect(filasItems(items, null, false)).toBe(items);
    expect(filasItems(items, { consolidar: false, descripcion: 'X' }, false)).toBe(items);
  });

  it('junta las cuotas en una fila en el lugar de la primera, con la suma', () => {
    const filas = filasItems([salario, cuota(10, 1000), ips, cuota(11, 2500)], bodega, false);
    expect(filas.map(f => f.descripcion)).toEqual(['SALARIO BASE', 'COMPRAS EN LA BODEGA', 'DESCUENTO IPS']);
    expect(filas[1].monto).toBe(3500);
    expect(filas[1].agrupado).toBeTrue();
    expect(filas[1].cuotas.map(c => c.id)).toEqual([10, 11]);
  });

  it('con una sola cuota tambien agrupa', () => {
    const filas = filasItems([salario, cuota(10, 1000)], bodega, false);
    expect(filas[1].descripcion).toBe('COMPRAS EN LA BODEGA');
    expect(filas[1].agrupado).toBeTrue();
  });

  it('abierta, muestra las cuotas debajo de la fila agrupada', () => {
    const filas = filasItems([salario, cuota(10, 1000), ips, cuota(11, 2500)], bodega, true);
    expect(filas.map(f => f.id ?? 'grupo')).toEqual([1, 'grupo', 10, 11, 2]);
    expect(filas[2].detalleCuota).toBeTrue();
  });

  it('una cuota pasada a HABER queda suelta y no se suma', () => {
    const filas = filasItems([cuota(10, 1000), cuota(11, 500, 'HABER')], bodega, false);
    expect(filas.length).toBe(2);
    expect(filas[0].monto).toBe(1000);
    expect(filas[1].id).toBe(11);
  });

  it('sin texto configurado usa el por defecto', () => {
    expect(filasItems([cuota(10, 1000)], { consolidar: true, descripcion: ' ' }, false)[0].descripcion)
      .toBe('COMPRAS A CREDITO');
  });

  it('suma el monto en moneda de origen y toma moneda y cotizacion de la primera', () => {
    const gs = { id: 1, denominacion: 'GUARANI' } as any;
    const a = { ...cuota(10, 1.35), moneda: gs, montoMoneda: 10000, cotizacion: 7400 };
    const b = { ...cuota(11, 2.7), moneda: gs, montoMoneda: 20000, cotizacion: 7400 };
    const fila = filasItems([a, b], bodega, false)[0];
    expect(fila.montoMoneda).toBe(30000);
    expect(fila.moneda).toBe(gs);
    expect(fila.cotizacion).toBe(7400);
  });

  it('reconoce un item manual que repite la fila', () => {
    const conCuotas = [cuota(1, 1000)];
    expect(pareceCompraACredito('compras en la bodega', bodega, conCuotas)).toBeTrue();
    expect(pareceCompraACredito('COMPRAS EN LA BODEGA 11/26', bodega, conCuotas)).toBeTrue();
    expect(pareceCompraACredito('COMPRAS A CREDITO', null, conCuotas)).toBeTrue();
    // Compras en otras empresas: no son cuotas de este convenio.
    expect(pareceCompraACredito('COMPRAS EN LA FARMACIA', bodega, conCuotas)).toBeFalse();
    expect(pareceCompraACredito('COMPRAS EN DON FRANCO', bodega, conCuotas)).toBeFalse();
    expect(pareceCompraACredito('VALE', bodega, conCuotas)).toBeFalse();
    expect(pareceCompraACredito('', bodega, conCuotas)).toBeFalse();
    // Sin cuotas (las borraron): cargarlas a mano es lo que corresponde.
    expect(pareceCompraACredito('COMPRAS EN LA BODEGA', bodega, [])).toBeFalse();
  });
});
