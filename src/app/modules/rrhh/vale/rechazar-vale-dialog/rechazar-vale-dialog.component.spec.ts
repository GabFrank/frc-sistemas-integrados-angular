import { TestBed } from '@angular/core/testing';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of } from 'rxjs';

import { Vale } from '../vale.model';
import { ValeService } from '../vale.service';
import { RechazarValeDialogComponent } from './rechazar-vale-dialog.component';

describe('RechazarValeDialogComponent', () => {
  function montar(respuesta: any) {
    const onRechazar = jasmine.createSpy('onRechazar').and.returnValue(of(respuesta));
    const close = jasmine.createSpy('close');
    const vale = new Vale();
    vale.id = 7;
    TestBed.configureTestingModule({
      declarations: [RechazarValeDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { vale } },
        { provide: MatDialogRef, useValue: { close } },
        { provide: ValeService, useValue: { onRechazar } }
      ]
    });
    TestBed.overrideComponent(RechazarValeDialogComponent, { set: { template: '' } });
    return { c: TestBed.createComponent(RechazarValeDialogComponent).componentInstance, onRechazar, close };
  }

  it('sin motivo, o con solo espacios, no manda nada', () => {
    const { c, onRechazar } = montar({ id: 7 });
    c.onRechazar();
    c.motivoControl.setValue('   ');
    c.onRechazar();
    expect(onRechazar).not.toHaveBeenCalled();
  });

  it('manda el motivo recortado y cierra', () => {
    const { c, onRechazar, close } = montar({ id: 7 });
    c.motivoControl.setValue(' Ya tenés dos vales ');
    c.onRechazar();
    expect(onRechazar).toHaveBeenCalledWith(7, 'Ya tenés dos vales');
    expect(close).toHaveBeenCalled();
  });

  it('si falla queda abierto y se puede reintentar', () => {
    const { c, close } = montar(null);
    c.motivoControl.setValue('No corresponde');
    c.onRechazar();
    expect(close).not.toHaveBeenCalled();
    expect(c.enviando).toBeFalse();
  });
});
