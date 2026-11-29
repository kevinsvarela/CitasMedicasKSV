import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CambioPasswordForm } from '../models/interfaces';
import { environment } from '../../../environments/environment';

const _SERVIDOR = environment.servidor;

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);

  cambiarPassword(datos: CambioPasswordForm) {
    return this.http.patch<any>(`${_SERVIDOR}/usuarios/password`, datos);
  }

  resetearPassword(id: number, nueva: string) {
    return this.http.patch<any>(`${_SERVIDOR}/usuarios/reset-password/${id}`, { nueva });
  }
}
