import {
  accionesVentaRed, EMPRESA_PROPIA, reemplazarVenta, empresasDe, filtrarPorEmpresa, periodoAnterior, unirCreditosConvenio, VentaRed
} from './convenio-red.model';
import { reclamarMutation, ventasRedQuery, VENTA_RED_FIELDS } from './graphql/convenio-red-queries';

function venta(p: Partial<VentaRed>): VentaRed {
  return {
    uuid: 'u1', rol: 'EMPLEADORA', empresa: 'Farmacia', empresa_par_id: 2, funcionario_id: 10, nombre: 'Ana',
    documento: '123', fecha: '2026-12-05T10:00:00-03:00', periodo: '2026-12', fuera_termino: false, monto: '50000',
    monto_original: '50000', descontado: '0', estado: 'VIGENTE', motivo: null, nota: null, evidencia: null,
    numero_comprobante: '987', sucursal_id: 1, version: 1, ...p,
  };
}

describe('Red de convenios: lista de convenios del legajo', () => {
  const propias = [
    { creadoEn: '2026-12-01T09:00:00-03:00', venta: { id: 55 }, valorTotal: 30000, saldoTotal: 30000, cantidadCuotas: 1, estado: 'ABIERTO' },
    { creadoEn: '2026-12-10T09:00:00-03:00', venta: { id: 56 }, valorTotal: 10000, saldoTotal: 0, cantidadCuotas: 1, estado: 'FINALIZADO' },
  ];

  it('une propias y de la red con la columna Empresa, más nuevas primero', () => {
    const filas = unirCreditosConvenio(propias, [venta({}), venta({ uuid: 'u2', empresa: 'Don Franco', fecha: '2026-12-08T10:00:00-03:00' })]);
    expect(filas.map(f => f.empresa)).toEqual([EMPRESA_PROPIA, 'Don Franco', 'Farmacia', EMPRESA_PROPIA]);
    expect(filas[0].referencia).toBe('#56');
    expect(filas[2].referencia).toBe('#987');
    expect(filas[2].origen).toBe('RED');
  });

  it('no duplica una venta de la red que llega dos veces', () => {
    expect(unirCreditosConvenio([], [venta({}), venta({})]).length).toBe(1);
  });

  it('saldo de la red: monto menos lo descontado; anulada en cero', () => {
    const [a, b] = unirCreditosConvenio([], [
      venta({ descontado: '20000' }),
      venta({ uuid: 'u2', estado: 'ANULADA', fecha: '2026-12-01T10:00:00-03:00' }),
    ]);
    expect(a.saldo).toBe(30000);
    expect(b.saldo).toBe(0);
    expect(unirCreditosConvenio([], [venta({ estado: 'NO_DESCONTAR' })])[0].saldo).toBe(0);
  });

  it('filtra por empresa y lista Propia primero', () => {
    const filas = unirCreditosConvenio(propias, [venta({}), venta({ uuid: 'u2', empresa: 'Don Franco' })]);
    expect(empresasDe(filas)).toEqual([EMPRESA_PROPIA, 'Don Franco', 'Farmacia']);
    expect(filtrarPorEmpresa(filas, 'Farmacia').length).toBe(1);
    expect(filtrarPorEmpresa(filas, EMPRESA_PROPIA).length).toBe(2);
    expect(filtrarPorEmpresa(filas, null).length).toBe(4);
  });

  it('si la red no responde, quedan las propias', () => {
    expect(unirCreditosConvenio(propias, null).length).toBe(2);
  });

  it('500 ventas se unen y ordenan sin perder ninguna', () => {
    const red = Array.from({ length: 500 }, (_, i) => venta({ uuid: 'u' + i, fecha: new Date(2026, 11, 1 + (i % 28)).toISOString() }));
    const filas = unirCreditosConvenio(propias, red);
    expect(filas.length).toBe(502);
    for (let i = 1; i < filas.length; i++) {
      expect(new Date(filas[i - 1].fecha).getTime()).toBeGreaterThanOrEqual(new Date(filas[i].fecha).getTime());
    }
  });
});

describe('Red de convenios: acciones por estado', () => {
  it('empleadora', () => {
    expect(accionesVentaRed(venta({ estado: 'VIGENTE' }))).toEqual(['RECLAMAR', 'NO_DESCONTAR']);
    expect(accionesVentaRed(venta({ estado: 'VIGENTE', descontado: '1000' }))).toEqual(['RECLAMAR']);
    expect(accionesVentaRed(venta({ estado: 'EN_RECLAMO' }))).toEqual(['RETIRAR_RECLAMO']);
    expect(accionesVentaRed(venta({ estado: 'PENDIENTE_VINCULO' }))).toEqual(['VINCULAR', 'RECLAMAR']);
    expect(accionesVentaRed(venta({ estado: 'ANULADA' }))).toEqual([]);
    expect(accionesVentaRed(venta({ estado: 'NO_DESCONTAR' }))).toEqual([]);
  });

  it('vendedora', () => {
    expect(accionesVentaRed(venta({ rol: 'VENDEDORA', estado: 'VIGENTE' }))).toEqual(['CORREGIR']);
    expect(accionesVentaRed(venta({ rol: 'VENDEDORA', estado: 'EN_RECLAMO' }))).toEqual(['CORREGIR', 'RECHAZAR_RECLAMO']);
    expect(accionesVentaRed(venta({ rol: 'VENDEDORA', estado: 'ANULADA' }))).toEqual([]);
  });

  it('sin venta (fila propia) no hay acciones', () => {
    expect(accionesVentaRed(null)).toEqual([]);
  });
});

describe('Red de convenios: contrato con el central (convenio-venta.graphqls del #765)', () => {
  const texto = (doc: any) => doc.loc.source.body as string;

  it('pide los campos de ConvenioVentaRed tal cual el esquema', () => {
    const esquema = ['uuid', 'rol', 'empresa', 'empresa_par_id', 'funcionario_id', 'nombre', 'documento', 'fecha', 'periodo',
      'fuera_termino', 'monto', 'monto_original', 'descontado', 'estado', 'motivo', 'nota', 'evidencia', 'numero_comprobante',
      'sucursal_id', 'version'];
    expect(VENTA_RED_FIELDS.trim().split(/\s+/).sort()).toEqual(esquema.sort());
  });

  it('usa los nombres y argumentos del esquema', () => {
    expect(texto(ventasRedQuery)).toContain('convenioVentasRed(rol: $rol, empresaParId: $empresaParId, estado: $estado, periodo: $periodo');
    expect(texto(reclamarMutation)).toContain('convenioVentaReclamar(uuid: $uuid, motivo: $motivo, nota: $nota)');
  });

  it('período anterior en formato aaaa-mm', () => {
    expect(periodoAnterior(new Date(2026, 0, 15))).toBe('2025-12');
    expect(periodoAnterior(new Date(2026, 11, 11))).toBe('2026-11');
  });
});

describe('Red de convenios: actualizar una venta tras una acción', () => {
  it('conserva lo descontado y la empresa si la respuesta no los trae', () => {
    const antes = [venta({ descontado: '20000' })];
    const r = reemplazarVenta(antes, { ...venta({ estado: 'EN_RECLAMO' }), descontado: null, empresa: null });
    expect(r[0].estado).toBe('EN_RECLAMO');
    expect(r[0].descontado).toBe('20000');
    expect(r[0].empresa).toBe('Farmacia');
  });
});
