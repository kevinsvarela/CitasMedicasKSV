import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UsuarioService } from './usuario-service';
import { environment } from '../../../environments/environment';

const API = environment.servidor;

describe('UsuarioService', () => {
  let service: UsuarioService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(UsuarioService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('se crea el servicio', () => {
    expect(service).toBeTruthy();
  });

  it('cambiarPassword() hace PATCH a /usuarios/password sin enviar ningún id', () => {
    const datos = { actual: 'Actual123#', nueva: 'Nueva123#', confirmacion: 'Nueva123#' };
    service.cambiarPassword(datos).subscribe();

    const req = httpTesting.expectOne(`${API}/usuarios/password`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(datos);
    req.flush({ message: 'Contraseña actualizada exitosamente.' });
  });

  it('resetearPassword() hace PATCH a /usuarios/reset-password/:id con la contraseña temporal', () => {
    service.resetearPassword(5, 'Temporal1').subscribe();

    const req = httpTesting.expectOne(`${API}/usuarios/reset-password/5`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ nueva: 'Temporal1' });
    req.flush({ message: 'Contraseña reseteada exitosamente.' });
  });

  it('propaga el error del API al suscriptor', () => {
    let status: number | undefined;
    service.cambiarPassword({ actual: 'x', nueva: 'Nueva123#', confirmacion: 'Nueva123#' })
      .subscribe({ error: (e) => (status = e.status) });

    httpTesting.expectOne(`${API}/usuarios/password`).flush('Error', { status: 422, statusText: 'Unprocessable Entity' });

    expect(status).toBe(422);
  });
});
