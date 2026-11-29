import { Component, signal, inject, OnInit } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { CitaCreateInput, CitaModel } from '../../../shared/models/cita-model';
import { MedicoModel } from '../../../shared/models/medico-model';
import { PacienteModel } from '../../../shared/models/paciente-model';
import { MedicoService } from '../../../shared/services/medico-service';
import { PacienteService } from '../../../shared/services/paciente-service';
import { form, FormField, FormRoot, maxLength, required, RootFieldContext, validate } from '@angular/forms/signals';

interface CitaDialogData {
  title: string;
  data?: CitaModel;
  info?: boolean;
  esPaciente?: boolean;
}

type CitaForm = {
  paciente_id: string;
  medico_id: string;
  fecha_hora: string;
  motivo: string;
};

function idValido(context: RootFieldContext<string>, mensaje: string): { kind: string; message: string } | null {
  const numericValue = Number(context.value());
  if (isNaN(numericValue) || !Number.isInteger(numericValue) || numericValue <= 0) {
    return { kind: 'invalid', message: mensaje };
  }
  return null;
}

@Component({
  imports: [
    MatDialogModule, MatDividerModule, MatButtonModule, MatFormFieldModule, MatInputModule,
    FormRoot, FormField
],
  selector: 'app-frm-cita',
  styleUrl: './frm-cita.css',
  templateUrl: './frm-cita.html',
})
export class FrmCita implements OnInit {
  titulo: string = "";
  private readonly dialogRef = inject(MatDialogRef<FrmCita, CitaCreateInput | undefined>);

  private readonly data = inject<CitaDialogData>(MAT_DIALOG_DATA);
  private readonly srvMedico = inject(MedicoService);
  private readonly srvPaciente = inject(PacienteService);
  medicos = signal<MedicoModel[]>([]);
  pacientes = signal<PacienteModel[]>([]);
  readonly isEditing = this.data.data !== undefined;
  readonly esPaciente = this.data.esPaciente === true;
  private readonly fechaOriginal = this.data.data ? this.aFormulario(this.data.data.fecha_hora) : '';

  objCita = signal<CitaForm>({
    paciente_id: '',
    medico_id: '',
    fecha_hora: '',
    motivo: ''
  });

  frmCita = form(this.objCita, (s) => {
    if (!this.esPaciente) {
      required(s.paciente_id, {message: "El paciente es requerido"});
      validate(s.paciente_id, (context: RootFieldContext<string>) => idValido(context, 'Paciente inválido'));
    }

    required(s.medico_id, {message: "El médico es requerido"});
    validate(s.medico_id, (context: RootFieldContext<string>) => idValido(context, 'Médico inválido'));

    required(s.fecha_hora, {message: "La fecha y hora son requeridas"});
    validate(s.fecha_hora, (context: RootFieldContext<string>): { kind: string; message: string } | null => {
      const value = context.value();
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
        return { kind: 'pattern', message: 'Fecha y hora inválidas' };
      }
      if (value !== this.fechaOriginal && new Date(value) <= new Date()) {
        return { kind: 'pasado', message: 'La fecha y hora no pueden estar en el pasado' };
      }
      return null;
    });

    maxLength(s.motivo, 500, {message: "El motivo no puede tener más de 500 caracteres"});

  }, {
    submission: {
      action: async () => {
        this.dialogRef.close(this.aCita());
      }
    }
  });

  private aCita(): CitaCreateInput {
    const valor = this.objCita();
    const motivo = valor.motivo.trim();
    const cita: CitaCreateInput = {
      medico_id: Number(valor.medico_id),
      fecha_hora: `${valor.fecha_hora.replace('T', ' ')}:00`,
      motivo: motivo === '' ? null : motivo,
    };
    if (!this.esPaciente) {
      cita.paciente_id = Number(valor.paciente_id);
    }
    return cita;
  }

  private aFormulario(fechaHora: string): string {
    return fechaHora.slice(0, 16).replace(' ', 'T');
  }

  private cargarListas(): void {
    this.srvMedico.listar().subscribe((respuesta) => this.medicos.set(respuesta.data));
    if (!this.esPaciente) {
      this.srvPaciente.listar().subscribe((respuesta) => this.pacientes.set(respuesta.data));
    }
  }

  ngOnInit() : void {
    this.titulo = this.data.title;
    this.cargarListas();
    if (this.data.data) {
      this.objCita.set({
        paciente_id: String(this.data.data.paciente_id),
        medico_id: String(this.data.data.medico_id),
        fecha_hora: this.fechaOriginal,
        motivo: this.data.data.motivo ?? '',
      });
    }
  }
}
