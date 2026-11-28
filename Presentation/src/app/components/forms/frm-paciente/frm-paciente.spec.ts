import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { FrmPaciente } from './frm-paciente';
import { PacienteModel } from '../../../shared/models/paciente-model';

describe('FrmPaciente', () => {
  let component: FrmPaciente;
  let fixture: ComponentFixture<FrmPaciente>;
  const dialogRef = { close: vi.fn() };
  const dialogData: { title: string; data?: PacienteModel; info?: boolean } = { title: 'Nuevo Paciente' };

  beforeEach(async () => {
    dialogRef.close.mockClear();
    dialogData.title = 'Nuevo Paciente';
    dialogData.data = undefined;
    dialogData.info = undefined;

    await TestBed.configureTestingModule({
      imports: [FrmPaciente],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmPaciente);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should close with the paciente data when the form is valid', async () => {
    const paciente = {
      cedula: '701230456',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1995-04-12',
      telefono: '8888-1234',
      username: 'ana12345',
      password: 'Ana12345#',
    };
    component.objPaciente.set(paciente);

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith(paciente);
  });

  it('should close without phone because it is optional', async () => {
    const paciente = {
      cedula: '512345678901',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1995-04-12',
      telefono: '',
      username: 'ana12345',
      password: 'Ana12345#',
    };
    component.objPaciente.set(paciente);

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith(paciente);
  });

  it('should not close when the form is invalid', async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('should prefill the form with the selected patient', () => {
    fixture.destroy();
    dialogData.title = 'Editar Paciente';
    dialogData.data = {
      id: 1,
      cedula: '701230456',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1995-04-12',
      telefono: '8888-1234',
    };

    fixture = TestBed.createComponent(FrmPaciente);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.objPaciente()).toEqual({
      cedula: '701230456',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1995-04-12',
      telefono: '8888-1234',
      username: '',
      password: '',
    });
    expect(component.isEditing).toBe(true);
    expect(component.frmPaciente.cedula().readonly()).toBe(true);
  });

  it('should show the patient read-only, without Guardar, in detail mode', () => {
    fixture.destroy();
    dialogData.title = 'Detalle del Paciente';
    dialogData.info = true;
    dialogData.data = {
      id: 1,
      cedula: '701230456',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1995-04-12',
      telefono: '8888-1234',
    };

    fixture = TestBed.createComponent(FrmPaciente);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const botones = Array.from(fixture.nativeElement.querySelectorAll('mat-dialog-actions button') as NodeListOf<HTMLButtonElement>)
      .map((b) => b.textContent?.trim());
    expect(component.info).toBe(true);
    expect(component.frmPaciente.nombre_completo().readonly()).toBe(true);
    expect(component.frmPaciente.fecha_nacimiento().readonly()).toBe(true);
    expect(botones).toEqual(['Cerrar']);
  });
});
