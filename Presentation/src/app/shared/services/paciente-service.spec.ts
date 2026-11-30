import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PacienteService } from './paciente-service';
import { PacienteCreateInput, PacienteModel } from '../models/paciente-model';
import { environment } from '../../../environments/environment';

const API = environment.servidor;

describe('PacienteService', () => {
  let service: PacienteService;
  let httpTesting: HttpTestingController;

  const paciente: PacienteModel = {
    id: 1,
    cedula: '701230456',
    nombre_completo: 'Ana Paciente',
    fecha_nacimiento: '1995-04-12',
    telefono: '8888-1234',
  };
  const respuestaLista = { data: [paciente], pagination: { offset: 0, limit: 5, total: 1 } };

  const estabilizar = () => TestBed.inject(ApplicationRef).whenStable();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PacienteService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('se crea el servicio', () => {
    expect(service).toBeTruthy();
  });

  describe('pacientes (listado filtrado)', () => {
    it('no hace ninguna petición mientras no se haya llamado a filtrar()', () => {
      TestBed.tick();

      httpTesting.expectNone(() => true);
      expect(service.pacientes.value()).toBeUndefined();
      expect(service.pacientes.status()).toBe('idle');
    });

    it('hace GET a /pacientes/filter/0/5 con los parámetros del filtro', () => {
      service.filtrar({ nombre: 'Ana', cedula: '7012' });
      TestBed.tick();

      const req = httpTesting.expectOne((r) => r.url === `${API}/pacientes/filter/0/5`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('nombre')).toBe('Ana');
      expect(req.request.params.get('cedula')).toBe('7012');
      req.flush(respuestaLista);
    });

    it('expone la respuesta del API en pacientes.value()', async () => {
      service.filtrar({ nombre: '' });
      TestBed.tick();
      httpTesting.expectOne(`${API}/pacientes/filter/0/5?nombre=`).flush(respuestaLista);
      await estabilizar();

      expect(service.pacientes.status()).toBe('resolved');
      expect(service.pacientes.value()).toEqual(respuestaLista);
    });

    it('vuelve a consultar cuando se reutiliza y modifica el mismo objeto de filtro', () => {
      const parametros = { nombre: 'Ana', cedula: '' };
      const vacia = { data: [], pagination: { offset: 0, limit: 5, total: 0 } };

      service.filtrar(parametros);
      TestBed.tick();
      httpTesting.expectOne((r) => r.params.get('nombre') === 'Ana').flush(vacia);

      parametros.nombre = 'Luis';
      service.filtrar(parametros);
      TestBed.tick();
      httpTesting.expectOne((r) => r.params.get('nombre') === 'Luis').flush(vacia);
    });

    it('pasa a estado error cuando el API falla', async () => {
      service.filtrar({ nombre: '' });
      TestBed.tick();
      httpTesting
        .expectOne((r) => r.url === `${API}/pacientes/filter/0/5`)
        .flush('fallo', { status: 500, statusText: 'Server Error' });
      await estabilizar();

      expect(service.pacientes.status()).toBe('error');
      expect(service.pacientes.error()).toBeTruthy();
    });
  });

  describe('paginación', () => {
    it('paginar() pide la página indicada conservando el filtro', () => {
      service.filtrar({ nombre: 'Ana' });
      TestBed.tick();
      httpTesting.expectOne((r) => r.url === `${API}/pacientes/filter/0/5`).flush(respuestaLista);

      service.paginar(10, 10);
      TestBed.tick();

      const req = httpTesting.expectOne((r) => r.url === `${API}/pacientes/filter/10/10`);
      expect(req.request.params.get('nombre')).toBe('Ana');
      req.flush(respuestaLista);
    });

    it('filtrar() vuelve a la primera página conservando el tamaño de página', () => {
      service.paginar(10, 10);
      service.filtrar({ nombre: 'Ana' });
      TestBed.tick();

      httpTesting.expectOne((r) => r.url === `${API}/pacientes/filter/0/10`).flush(respuestaLista);
    });
  });

  describe('pacientePorId', () => {
    it('no hace ninguna petición mientras no se haya llamado a buscarPorId()', () => {
      TestBed.tick();

      httpTesting.expectNone(() => true);
      expect(service.pacientePorId.status()).toBe('idle');
    });

    it('hace GET a /pacientes/:id y expone el paciente encontrado', async () => {
      service.buscarPorId(1);
      TestBed.tick();

      const req = httpTesting.expectOne(`${API}/pacientes/1`);
      expect(req.request.method).toBe('GET');
      req.flush({ data: paciente });
      await estabilizar();

      expect(service.pacientePorId.status()).toBe('resolved');
      expect(service.pacientePorId.value()?.data).toEqual(paciente);
    });

    it('consulta de nuevo cuando cambia el id buscado', () => {
      service.buscarPorId(1);
      TestBed.tick();
      httpTesting.expectOne(`${API}/pacientes/1`).flush({ data: paciente });

      service.buscarPorId(2);
      TestBed.tick();
      httpTesting.expectOne(`${API}/pacientes/2`).flush({ data: { ...paciente, id: 2 } });
    });

    it('pasa a estado error cuando el paciente no existe', async () => {
      service.buscarPorId(99);
      TestBed.tick();
      httpTesting.expectOne(`${API}/pacientes/99`).flush('No encontrado', { status: 404, statusText: 'Not Found' });
      await estabilizar();

      expect(service.pacientePorId.status()).toBe('error');
    });
  });

  describe('guardar()', () => {
    const datos: PacienteCreateInput = {
      cedula: '701230456',
      nombre_completo: 'Ana Paciente',
      fecha_nacimiento: '1995-04-12',
      telefono: '8888-1234',
      username: 'ana',
      password: 'secreto',
    };

    it('hace POST a /pacientes cuando no se indica id (creación)', () => {
      let respuesta: unknown;
      service.guardar(datos).subscribe((r) => (respuesta = r));

      const req = httpTesting.expectOne(`${API}/pacientes`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(datos);
      req.flush({ id: 10 });

      expect(respuesta).toEqual({ id: 10 });
    });

    it('hace PUT a /pacientes/:id cuando se indica id (modificación)', () => {
      service.guardar(datos, 5).subscribe();

      const req = httpTesting.expectOne(`${API}/pacientes/5`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(datos);
      req.flush({});
    });

    it('trata el id 0 como modificación (PUT) y no como creación', () => {
      service.guardar(datos, 0).subscribe();

      const req = httpTesting.expectOne(`${API}/pacientes/0`);
      expect(req.request.method).toBe('PUT');
      req.flush({});
    });

    it('eliminar() hace DELETE a /pacientes/:id', () => {
      service.eliminar(4).subscribe();

      const req = httpTesting.expectOne(`${API}/pacientes/4`);
      expect(req.request.method).toBe('DELETE');
      req.flush({ message: 'Paciente y usuario eliminados exitosamente.' });
    });

    it('listar() hace GET a /pacientes y devuelve todos los registros', () => {
      let respuesta: unknown;
      service.listar().subscribe((r) => (respuesta = r));

      const req = httpTesting.expectOne(`${API}/pacientes`);
      expect(req.request.method).toBe('GET');
      req.flush({ data: [paciente] });

      expect(respuesta).toEqual({ data: [paciente] });
    });

    it('propaga el error del API al suscriptor', () => {
      let status: number | undefined;
      service.guardar(datos).subscribe({ error: (e) => (status = e.status) });

      httpTesting.expectOne(`${API}/pacientes`).flush('Conflicto', { status: 409, statusText: 'Conflict' });

      expect(status).toBe(409);
    });
  });
});
