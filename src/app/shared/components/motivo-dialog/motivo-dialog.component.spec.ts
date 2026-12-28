import { MotivoDialogComponent, MotivoDialogData } from './motivo-dialog.component';

describe('MotivoDialogComponent', () => {
  const base: MotivoDialogData = { titulo: 't', mensaje: 'm', botonConfirmar: 'ok' };

  function confirmar(data: Partial<MotivoDialogData>, texto: string) {
    const close = jasmine.createSpy('close');
    const c = new MotivoDialogComponent({ close } as any, { ...base, ...data });
    c.motivoControl.setValue(texto);
    c.onConfirmar();
    return close;
  }

  it('sin opciones sigue obligatorio y en mayúsculas', () => {
    expect(confirmar({}, '   ')).not.toHaveBeenCalled();
    expect(confirmar({}, ' no hay ')).toHaveBeenCalledWith('NO HAY');
  });

  it('opcional deja confirmar vacío', () => {
    expect(confirmar({ opcional: true }, '  ')).toHaveBeenCalledWith('');
  });

  it('sinMayusculas cierra como se escribió', () => {
    expect(confirmar({ sinMayusculas: true }, ' No hay talle ')).toHaveBeenCalledWith('No hay talle');
  });

  it('maximo corta, también si es opcional', () => {
    expect(confirmar({ maximo: 3, opcional: true }, 'cuatro')).not.toHaveBeenCalled();
  });
});
