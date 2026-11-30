import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { PacienteCreateInput, PacienteModel } from '../models/paciente-model';
import { environment } from '../../../environments/environment';

type ParametrosPaciente = Record<string, string | number | boolean>;
const _SERVIDOR = environment.servidor;
interface RespuestaPacientes {
  data: PacienteModel[];
  pagination: {
    offset: number;
    limit: number;
    total: number;
  };
}

interface RespuestaPaciente {
  data: PacienteModel | null;
}

@Injectable({ providedIn: 'root' })
export class PacienteService {
  private readonly parametros = signal<ParametrosPaciente | null>(null);
  private readonly pacienteId = signal<number | null>(null);
  private readonly pagina = signal({ offset: 0, limit: 5 });
  private readonly http = inject(HttpClient);
  
  readonly pacientes = httpResource<RespuestaPacientes>(() => {
    const parametros = this.parametros();
    const { offset, limit } = this.pagina();
    if (parametros === null) {
      return undefined;
    }

    return {
      url:  `${_SERVIDOR}/pacientes/filter/${offset}/${limit}`,
      params: parametros,
    };
  });

  readonly pacientePorId = httpResource<RespuestaPaciente>(() => {
    const id = this.pacienteId();
    return id === null ? undefined : `${_SERVIDOR}/pacientes/${id}`;
  });

  filtrar(parametros: ParametrosPaciente): void {
    this.pagina.update((p) => ({ ...p, offset: 0 }));
    this.parametros.set({ ...parametros });
  }

  listar() {
    return this.http.get<{ data: PacienteModel[] }>(`${_SERVIDOR}/pacientes`);
  }

  paginar(offset: number, limit: number): void {
    this.pagina.set({ offset, limit });
  }

  buscarPorId(id: number): void {
    this.pacienteId.set(id);
  }

 guardar(datos: PacienteCreateInput, id?: number) {
    if (id !== undefined) {
      return this.http.put<any>(`${_SERVIDOR}/pacientes/${id}`, datos);
    } else {
      return this.http.post<any>(`${_SERVIDOR}/pacientes`, datos);
    }
  }

  eliminar(id: number) {
    return this.http.delete<any>(`${_SERVIDOR}/pacientes/${id}`);
  }
}
