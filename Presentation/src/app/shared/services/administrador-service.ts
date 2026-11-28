import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { AdministradorModel } from '../models/administrador-model';
import { environment } from '../../../environments/environment';

type ParametrosAdministrador = Record<string, string | number | boolean>;
const _SERVIDOR = environment.servidor;
interface RespuestaAdministradores {
  data: AdministradorModel[];
  pagination: {
    offset: number;
    limit: number;
    total: number;
  };
}

@Injectable({ providedIn: 'root' })
export class AdministradorService {
  private readonly parametros = signal<ParametrosAdministrador | null>(null);
  private readonly pagina = signal<{ offset: number; limit: number }>({ offset: 0, limit: 5 });
  private readonly http = inject(HttpClient);

  readonly administradores = httpResource<RespuestaAdministradores>(() => {
    const parametros = this.parametros();
    const pagina = this.pagina();
    if (parametros === null) {
      return undefined;
    }

    return {
      url:  `${_SERVIDOR}/administradores/filter/${pagina.offset}/${pagina.limit}`,
      params: parametros,
    };
  });

  filtrar(parametros: ParametrosAdministrador): void {
    this.parametros.set({ ...parametros });
  }

  cambiarPagina(offset: number, limit: number): void {
    this.pagina.set({ offset, limit });
  }

  eliminar(id: number) {
    return this.http.delete<any>(`${_SERVIDOR}/administradores/${id}`);
  }
}
