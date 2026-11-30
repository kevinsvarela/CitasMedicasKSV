import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdministradorService } from './administrador-service';
import { AdministradorModel } from '../models/administrador-model';
import { environment } from '../../../environments/environment';

const API = environment.servidor;

describe('AdministradorService', () => {
  let service: AdministradorService;
  let httpTesting: HttpTestingController;

  const administrador: AdministradorModel = { id: 1, usuario_id: 7, nombre_completo: 'Ana Admin', username: 'admin001' };
  const respuestaLista = { data: [administrador], pagination: { offset: 0, limit: 5, total: 1 } };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdministradorService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('se crea el servicio', () => {
    expect(service).toBeTruthy();
  });

  it('no hace ninguna petición mientras no se haya llamado a filtrar()', () => {
    TestBed.tick();

    httpTesting.expectNone(() => true);
  });

  it('hace GET a /administradores/filter/0/5 con el nombre del filtro', () => {
    service.filtrar({ nombre: 'Ana' });
    TestBed.tick();

    const req = httpTesting.expectOne((r) => r.url === `${API}/administradores/filter/0/5`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('nombre')).toBe('Ana');
    req.flush(respuestaLista);
  });

  it('paginar() pide la página indicada conservando el filtro', () => {
    service.filtrar({ nombre: 'Ana' });
    TestBed.tick();
    httpTesting.expectOne((r) => r.url === `${API}/administradores/filter/0/5`).flush(respuestaLista);

    service.paginar(10, 10);
    TestBed.tick();

    const req = httpTesting.expectOne((r) => r.url === `${API}/administradores/filter/10/10`);
    expect(req.request.params.get('nombre')).toBe('Ana');
    req.flush(respuestaLista);
  });

  it('filtrar() vuelve a la primera página conservando el tamaño de página', () => {
    service.paginar(10, 10);
    service.filtrar({ nombre: 'Ana' });
    TestBed.tick();

    httpTesting.expectOne((r) => r.url === `${API}/administradores/filter/0/10`).flush(respuestaLista);
  });

  it('buscarPorId() hace GET a /administradores/:id y expone el administrativo', async () => {
    service.buscarPorId(1);
    TestBed.tick();

    const req = httpTesting.expectOne(`${API}/administradores/1`);
    expect(req.request.method).toBe('GET');
    req.flush({ data: administrador });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(service.administradorPorId.value()?.data).toEqual(administrador);
  });

  it('guardar() sin id hace POST a /administradores', () => {
    const datos = { nombre_completo: 'Ana Admin', username: 'admin002', password: 'Clave123#' };
    service.guardar(datos).subscribe();

    const req = httpTesting.expectOne(`${API}/administradores`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(datos);
    req.flush({ data: administrador });
  });

  it('guardar() con id hace PUT a /administradores/:id', () => {
    service.guardar({ nombre_completo: 'Ana Administradora' }, 1).subscribe();

    const req = httpTesting.expectOne(`${API}/administradores/1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ nombre_completo: 'Ana Administradora' });
    req.flush({ data: administrador });
  });

  it('eliminar() hace DELETE a /administradores/:id', () => {
    service.eliminar(4).subscribe();

    const req = httpTesting.expectOne(`${API}/administradores/4`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ message: 'Administrativo y usuario eliminados exitosamente.' });
  });

  it('propaga el error del API al suscriptor', () => {
    let status: number | undefined;
    service.eliminar(1).subscribe({ error: (e) => (status = e.status) });

    httpTesting.expectOne(`${API}/administradores/1`).flush('Prohibido', { status: 403, statusText: 'Forbidden' });

    expect(status).toBe(403);
  });
});
