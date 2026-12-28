import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogRef } from '@angular/material/dialog';
import { GenerarPenalizacionesDialogComponent } from './generar-penalizaciones-dialog.component';

describe('GenerarPenalizacionesDialogComponent', () => {
  let fixture: ComponentFixture<GenerarPenalizacionesDialogComponent>;
  let close: jasmine.Spy;

  // El botón de Material toma '' como «deshabilitado»: por eso la prueba renderiza la plantilla.
  const generar = (): HTMLButtonElement =>
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((b) => b.textContent.trim() === 'Generar');

  beforeEach(() => {
    close = jasmine.createSpy('close');
    TestBed.configureTestingModule({
      declarations: [GenerarPenalizacionesDialogComponent],
      imports: [ReactiveFormsModule, MatButtonModule],
      providers: [{ provide: MatDialogRef, useValue: { close } }],
      schemas: [NO_ERRORS_SCHEMA],
    });
    fixture = TestBed.createComponent(GenerarPenalizacionesDialogComponent);
    fixture.detectChanges();
  });

  it('con el rango por defecto (ayer) se puede generar', () => {
    expect(fixture.componentInstance.error).toBe('');
    expect(generar().disabled).toBeFalse();
    generar().click();
    expect(close).toHaveBeenCalled();
  });

  it('con el rango al revés no deja generar', () => {
    const c = fixture.componentInstance;
    c.hastaControl.setValue(new Date(2026, 11, 1));
    c.desdeControl.setValue(new Date(2026, 11, 5));
    fixture.detectChanges();
    expect(c.error).toContain('anterior');
    expect(generar().disabled).toBeTrue();
  });

  it('sin fecha no deja generar', () => {
    fixture.componentInstance.desdeControl.setValue(null);
    fixture.detectChanges();
    expect(generar().disabled).toBeTrue();
  });
});
