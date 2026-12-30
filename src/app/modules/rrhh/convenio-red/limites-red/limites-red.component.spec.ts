import { of, throwError } from 'rxjs';
import { avisoLimite, creditoVisible, LimiteRed } from '../convenio-red.model';
import { EditarLimiteRedDialogComponent } from '../editar-limite-red-dialog/editar-limite-red-dialog.component';
import { LimitesRedComponent } from './limites-red.component';

function limite(p: Partial<LimiteRed> = {}): LimiteRed {
  return {
    empresa_par_id: 2, empresa: 'Farmacia', funcionario_id: 10, nombre: 'ANA', documento: '123', limite_asignado: '500000',
    credito_actual: '800000', pendiente: '100000', estado_vinculo: 'ACTIVO', envio: 'ENVIADO', ...p,
  };
}

function crear(puedeEditar: boolean, elegido: number = null, onGetLimites?: any) {
  const svc = {
    onGetLimites: onGetLimites || jasmine.createSpy().and.returnValue(of({ aviso: null, filas: [limite(), limite({ empresa_par_id: 3, empresa: 'Gourmet', nombre: 'BETO', documento: '456' })] })),
    onAsignarLimite: jasmine.createSpy().and.returnValue(of(true)),
  };
  const dialog = { open: () => ({ afterClosed: () => of(elegido) }) };
  const c = new LimitesRedComponent(svc as any, dialog as any);
  c.puedeEditar = puedeEditar;
  c.ngOnInit();
  return { c, svc };
}

describe('Crédito de funcionarios en la red (#830)', () => {
  it('solo quien puede editar ve la acción', () => {
    expect(crear(false).c.columnas).not.toContain('acciones');
    expect(crear(true).c.columnas).toContain('acciones');
  });

  it('filtra por nombre, documento y empresa', () => {
    const { c } = crear(true);
    c.texto = 'bet'; c.filtrar();
    expect(c.limites.data.map(l => l.nombre)).toEqual(['BETO']);
    c.texto = '123'; c.filtrar();
    expect(c.limites.data.map(l => l.nombre)).toEqual(['ANA']);
    c.texto = ''; c.empresaParId = 3; c.filtrar();
    expect(c.limites.data.map(l => l.nombre)).toEqual(['BETO']);
  });

  it('manda el monto elegido (0 incluido) y recarga; al cancelar no manda nada', () => {
    const { c, svc } = crear(true, 0);
    c.editar(limite());
    expect(svc.onAsignarLimite).toHaveBeenCalledWith(2, 10, 0);
    expect(svc.onGetLimites).toHaveBeenCalledTimes(2);
    const cancelado = crear(true, null);
    cancelado.c.editar(limite());
    expect(cancelado.svc.onAsignarLimite).not.toHaveBeenCalled();
  });

  it('un error al leer se muestra en la pantalla', () => {
    const { c } = crear(true, null, () => throwError(() => new Error('sin red')));
    expect(c.error).toContain('sin red');
    expect(c.cargando).toBeFalse();
  });

  it('si la otra empresa no contesta usa el límite asignado', () => {
    expect(creditoVisible(limite())).toBe(800000);
    expect(creditoVisible(limite({ credito_actual: null }))).toBe(500000);
    expect(creditoVisible(limite({ credito_actual: null, limite_asignado: null }))).toBeNull();
    expect(avisoLimite(limite())).toBeNull();
    expect(avisoLimite(limite({ envio: 'PENDIENTE' }))).toBe('Cambio en camino');
    expect(avisoLimite(limite({ envio: 'PENDIENTE', estado_vinculo: 'SIN_VINCULO' }))).toBe('Todavía no está registrado allá');
  });

  it('el diálogo deja guardar solo si hay algo para cambiar', () => {
    const dlg = (l: LimiteRed, monto: number) => {
      const d = new EditarLimiteRedDialogComponent({ close: () => null } as any, l);
      expect(d.monto.value).toBeNull();
      expect(d.puedeGuardar).toBeFalse();
      d.monto.setValue(monto);
      return d;
    };
    const igual = dlg(limite({ credito_actual: '500000' }), 500000);
    expect(igual.puedeGuardar).toBeFalse();
    igual.monto.setValue(0);
    expect(igual.puedeGuardar).toBeTrue();
    igual.monto.setValue(300000);
    expect(igual.puedeGuardar).toBeTrue();
    igual.monto.setValue(null);
    expect(igual.puedeGuardar).toBeFalse();
    expect(dlg(limite({ credito_actual: '500000', envio: 'ERROR' }), 500000).puedeGuardar).toBeTrue();
    expect(dlg(limite({ credito_actual: '800000', limite_asignado: null }), 800000).puedeGuardar).toBeTrue();
  });
});
