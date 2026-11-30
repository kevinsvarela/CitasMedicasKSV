import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { FrmMedico } from './frm-medico';
import { MedicoModel } from '../../../shared/models/medico-model';
import { MedicoService } from '../../../shared/services/medico-service';

describe('FrmMedico', () => {
  let component: FrmMedico;
  let fixture: ComponentFixture<FrmMedico>;
  const dialogRef = { close: vi.fn() };
  const srvMedico = {
    listarEspecialidades: vi.fn(() => of({ data: [{ id: 1, nombre: 'Cardiología' }, { id: 2, nombre: 'Pediatría' }] })),
  };
  const dialogData: { title: string; data?: MedicoModel; info?: boolean } = { title: 'Nuevo Médico' };

  beforeEach(async () => {
    dialogRef.close.mockClear();
    dialogData.title = 'Nuevo Médico';
    dialogData.data = undefined;
    dialogData.info = false;

    await TestBed.configureTestingModule({
      imports: [FrmMedico],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
        { provide: MedicoService, useValue: srvMedico },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmMedico);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should close with the medico data when the form is valid', async () => {
    const medico = {
      especialidad_id: 1,
      nombre_completo: 'Ana Maria Lopez',
      licencia: 'LIC-12345',
      telefono: '8888-1234',
      username: 'ana12345',
      password: 'Ana12345#',
    };
    component.objMedico.set({ ...medico, especialidad_id: '1' });

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith(medico);
  });

  it('should load the specialties into the dropdown', () => {
    fixture.detectChanges();
    const opciones = Array.from(fixture.nativeElement.querySelectorAll('option') as NodeListOf<HTMLOptionElement>)
      .map((o) => o.textContent?.trim());

    expect(srvMedico.listarEspecialidades).toHaveBeenCalled();
    expect(opciones).toEqual(['Seleccione una especialidad', 'Cardiología', 'Pediatría']);
  });

  it('should not close when the form is invalid', async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('should show the doctor read only, without the save button, in detail mode', async () => {
    fixture.destroy();
    dialogData.title = 'Detalle del Médico';
    dialogData.info = true;
    dialogData.data = {
      id: 1,
      especialidad_id: 2,
      nombre_completo: 'Ana Maria Lopez',
      licencia: 'LIC-12345',
      telefono: '8888-1234',
    };

    fixture = TestBed.createComponent(FrmMedico);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.frmMedico.nombre_completo().disabled()).toBe(true);
    expect(component.frmMedico.licencia().disabled()).toBe(true);
    expect(component.frmMedico.especialidad_id().disabled()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Cerrar');
    expect(fixture.nativeElement.textContent).not.toContain('Guardar');
  });

  it('should prefill the form with the selected doctor', () => {
    fixture.destroy();
    dialogData.title = 'Editar Médico';
    dialogData.data = {
      id: 1,
      especialidad_id: 2,
      nombre_completo: 'Ana Maria Lopez',
      licencia: 'LIC-12345',
      telefono: '8888-1234',
    };

    fixture = TestBed.createComponent(FrmMedico);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.objMedico()).toEqual({
      especialidad_id: '2',
      nombre_completo: 'Ana Maria Lopez',
      licencia: 'LIC-12345',
      telefono: '8888-1234',
      username: '',
      password: '',
    });
    expect(component.isEditing).toBe(true);
  });
});
