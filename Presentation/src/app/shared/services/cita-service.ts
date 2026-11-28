import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { map } from 'rxjs';
import { CitaCreateInput, CitaModel, EstadoCita } from '../models/cita-model';
import { environment } from '../../../environments/environment';

type ParametrosCita = Record<string, string | number | boolean>;
const _SERVIDOR = environment.servidor;
interface RespuestaCitas {
  data: CitaModel[];
  pagination: {
    offset: number;
    limit: number;
    total: number;
  };
}

interface RespuestaCita {
  data: CitaModel | null;
}

@Injectable({ providedIn: 'root' })
export class CitaService {
  private readonly parametros = signal<ParametrosCita | null>(null);
  private readonly citaId = signal<number | null>(null);
  private readonly http = inject(HttpClient);
  
  readonly citas = httpResource<RespuestaCitas>(() => {
    const parametros = this.parametros();
    if (parametros === null) {
      return undefined;
    }

    return {
      url:  `${_SERVIDOR}/citas/filter/0/5`,
      params: parametros,
    };
  });

  readonly citaPorId = httpResource<RespuestaCita>(() => {
    const id = this.citaId();
    return id === null ? undefined : `${_SERVIDOR}/citas/${id}`;
  });

  filtrar(parametros: ParametrosCita): void {
    this.parametros.set({ ...parametros });
  }

  buscarPorId(id: number): void {
    this.citaId.set(id);
  }

  guardar(datos: CitaCreateInput, id?: number) {
    if (id !== undefined) {
      return this.http.put<any>(`${_SERVIDOR}/citas/${id}`, datos);
    } else {
      return this.http.post<any>(`${_SERVIDOR}/citas`, datos);
    }
  }

  cancelar(id: number) {
    return this.http.patch<any>(`${_SERVIDOR}/citas/cancel/${id}`, {});
  }

  cambiarEstado(id: number, estado: EstadoCita) {
    return this.http.patch<any>(`${_SERVIDOR}/citas/estado/${id}`, { estado });
  }

  eliminar(id: number) {
    return this.http.delete<any>(`${_SERVIDOR}/citas/${id}`);
  }

  contar(parametros: ParametrosCita) {
    return this.http.get<RespuestaCitas>(`${_SERVIDOR}/citas/filter/0/1`, { params: parametros })
      .pipe(map((respuesta) => respuesta.pagination.total));
  }
}
