import { TestBed } from '@angular/core/testing';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of } from 'rxjs';

import { Vale } from '../vale.model';
import { ValeService } from '../vale.service';
import { CambiarMontoValeDialogComponent } from './cambiar-monto-vale-dialog.component';

describe('CambiarMontoValeDialogComponent', () => {
  function montar(respuesta: any) {
    const onCambiarMonto = jasmine.createSpy('onCambiarMonto').and.returnValue(of(respuesta));
    const close = jasmine.createSpy('close');
    const vale = Object.assign(new Vale(), { id: 7, monto: 500000, montoSolicitado: 500000 });
    TestBed.configureTestingModule({
      declarations: [CambiarMontoValeDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { vale } },
        { provide: MatDialogRef, useValue: { close } },
        { provide: ValeService, useValue: { onCambiarMonto } }
      ]
    });
    TestBed.overrideComponent(CambiarMontoValeDialogComponent, { set: { template: '' } });
    return { c: TestBed.createComponent(CambiarMontoValeDialogComponent).componentInstance, onCambiarMonto, close };
  }

  it('no manda vacío, cero, ni más de lo pedido', () => {
    const { c, onCambiarMonto } = montar({ id: 7 });
    for (const m of [null, 0, 500001]) {
      c.montoControl.setValue(m);
      c.onGuardar();
    }
    expect(onCambiarMonto).not.toHaveBeenCalled();
  });

  it('manda el monto menor y cierra', () => {
    const { c, onCambiarMonto, close } = montar({ id: 7 });
    c.montoControl.setValue(300000);
    c.onGuardar();
    expect(onCambiarMonto).toHaveBeenCalledWith(7, 300000);
    expect(close).toHaveBeenCalledWith({ id: 7 });
  });

  it('si el central no deja, queda abierto y se puede reintentar', () => {
    const { c, close } = montar(null);
    c.montoControl.setValue(300000);
    c.onGuardar();
    expect(close).not.toHaveBeenCalled();
    expect(c.enviando).toBeFalse();
  });
});
