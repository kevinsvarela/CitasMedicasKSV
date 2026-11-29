import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { map } from 'rxjs';
import { CitaCreateInput, CitaModel, EstadoCita } from '../models/cita-model';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { Roles } from '../models/roles';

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
  private readonly pagina = signal({ offset: 0, limit: 5 });
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly ruta = computed(() => Number(this.authService.userActualS().rol_id) === Roles.Admin ? 'filter' : 'mis-citas');
  
  readonly citas = httpResource<RespuestaCitas>(() => {
    const parametros = this.parametros();
    const { offset, limit } = this.pagina();
    if (parametros === null) {
      return undefined;
    }

    return {
      url:  `${_SERVIDOR}/citas/${this.ruta()}/${offset}/${limit}`,
      params: parametros,
    };
  });

  readonly citaPorId = httpResource<RespuestaCita>(() => {
    const id = this.citaId();
    return id === null ? undefined : `${_SERVIDOR}/citas/${id}`;
  });

  filtrar(parametros: ParametrosCita): void {
    this.pagina.update((p) => ({ ...p, offset: 0 }));
    this.parametros.set({ ...parametros });
  }

  paginar(offset: number, limit: number): void {
    this.pagina.set({ offset, limit });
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
    return this.http.get<RespuestaCitas>(`${_SERVIDOR}/citas/${this.ruta()}/0/1`, { params: parametros })
      .pipe(map((respuesta) => respuesta.pagination.total));
  }
}
