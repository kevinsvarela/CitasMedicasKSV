import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { FrmCita } from './frm-cita';
import { CitaModel } from '../../../shared/models/cita-model';
import { MedicoService } from '../../../shared/services/medico-service';
import { PacienteService } from '../../../shared/services/paciente-service';

const enDias = (dias: number) => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const dosDigitos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}T${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}`;
};
const FUTURA = enDias(7);
const FUTURA_API = `${FUTURA.replace('T', ' ')}:00`;
const PASADA = enDias(-7);

describe('FrmCita', () => {
  let component: FrmCita;
  let fixture: ComponentFixture<FrmCita>;
  const dialogRef = { close: vi.fn() };
  const srvMedico = { listar: vi.fn(() => of({ data: [{ id: 2, especialidad_id: 1, nombre_completo: 'Luis Médico', licencia: 'LIC-1' }] })) };
  const srvPaciente = { listar: vi.fn(() => of({ data: [{ id: 3, cedula: '701230456', nombre_completo: 'Ana Paciente', fecha_nacimiento: '1995-04-12' }] })) };
  const dialogData: { title: string; data?: CitaModel; info?: boolean } = { title: 'Nueva Cita' };

  const crear = async () => {
    fixture = TestBed.createComponent(FrmCita);
    component = fixture.componentInstance;
    await fixture.whenStable();
  };
  const enviar = async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
  };

  beforeEach(async () => {
    dialogRef.close.mockClear();
    srvMedico.listar.mockClear();
    srvPaciente.listar.mockClear();
    dialogData.title = 'Nueva Cita';
    dialogData.data = undefined;
    dialogData.info = false;

    await TestBed.configureTestingModule({
      imports: [FrmCita],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
        { provide: MedicoService, useValue: srvMedico },
        { provide: PacienteService, useValue: srvPaciente },
      ],
    }).compileComponents();

    await crear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load the doctors and patients into the dropdowns', () => {
    fixture.detectChanges();
    const opciones = Array.from(fixture.nativeElement.querySelectorAll('option') as NodeListOf<HTMLOptionElement>)
      .map((o) => o.textContent?.trim());

    expect(srvMedico.listar).toHaveBeenCalled();
    expect(srvPaciente.listar).toHaveBeenCalled();
    expect(opciones).toContain('Ana Paciente (701230456)');
    expect(opciones).toContain('Luis Médico');
  });

  it('should close with the cita in API format when the form is valid', async () => {
    component.objCita.set({ paciente_id: '3', medico_id: '2', fecha_hora: FUTURA, motivo: ' Control ' });

    await enviar();

    expect(dialogRef.close).toHaveBeenCalledWith({
      paciente_id: 3,
      medico_id: 2,
      fecha_hora: FUTURA_API,
      motivo: 'Control',
    });
  });

  it('should send motivo as null when it is empty', async () => {
    component.objCita.set({ paciente_id: '3', medico_id: '2', fecha_hora: FUTURA, motivo: '' });

    await enviar();

    expect(dialogRef.close).toHaveBeenCalledWith(expect.objectContaining({ motivo: null }));
  });

  it('should not close when the form is invalid', async () => {
    await enviar();

    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('should not close when the date is in the past', async () => {
    component.objCita.set({ paciente_id: '3', medico_id: '2', fecha_hora: PASADA, motivo: '' });

    await enviar();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(component.frmCita.fecha_hora().errors().map((e) => e.kind)).toContain('pasado');
  });

  it('should allow keeping the original date when editing', async () => {
    fixture.destroy();
    dialogData.data = {
      id: 1,
      paciente_id: 3,
      medico_id: 2,
      fecha_hora: `${PASADA.replace('T', ' ')}:00`,
      estado: 'Programada',
      motivo: 'Control',
    };
    await crear();
    fixture.detectChanges();

    expect(component.frmCita.fecha_hora().errors()).toEqual([]);
  });

  it('should not close when the reason is longer than 500 characters', async () => {
    component.objCita.set({ paciente_id: '3', medico_id: '2', fecha_hora: FUTURA, motivo: 'a'.repeat(501) });

    await enviar();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(component.frmCita.motivo().errors().map((e) => e.kind)).toContain('maxLength');
  });

  it('should show the cita details without loading the lists when it is read only', async () => {
    fixture.destroy();
    srvMedico.listar.mockClear();
    srvPaciente.listar.mockClear();
    dialogData.title = 'Detalle de la Cita';
    dialogData.info = true;
    dialogData.data = {
      id: 1,
      paciente_id: 3,
      paciente: 'Ana Paciente',
      medico_id: 2,
      medico: 'Luis Médico',
      especialidad: 'Cardiología',
      fecha_hora: '2026-12-01 09:30:00',
      estado: 'Programada',
      motivo: 'Control',
    };
    await crear();
    fixture.detectChanges();

    const valores = Array.from(fixture.nativeElement.querySelectorAll('input, textarea') as NodeListOf<HTMLInputElement>)
      .map((campo) => campo.value);
    expect(valores).toEqual(['Ana Paciente', 'Luis Médico', 'Cardiología', '2026-12-01 09:30:00', 'Programada', 'Control']);
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Cerrar');
    expect(srvMedico.listar).not.toHaveBeenCalled();
    expect(srvPaciente.listar).not.toHaveBeenCalled();
  });

  it('should prefill the form with the selected cita', () => {
    fixture.destroy();
    dialogData.title = 'Editar Cita';
    dialogData.data = {
      id: 1,
      paciente_id: 3,
      medico_id: 2,
      fecha_hora: '2026-12-01 09:30:00',
      estado: 'Programada',
      motivo: 'Control',
    };

    fixture = TestBed.createComponent(FrmCita);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.objCita()).toEqual({
      paciente_id: '3',
      medico_id: '2',
      fecha_hora: '2026-12-01T09:30',
      motivo: 'Control',
    });
    expect(component.isEditing).toBe(true);
  });
});
