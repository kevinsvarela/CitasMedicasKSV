import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CitaService } from './cita-service';
import { CitaCreateInput, CitaModel } from '../models/cita-model';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { User } from '../models/user-model';
import { Roles } from '../models/roles';

const API = environment.servidor;

describe('CitaService', () => {
  let service: CitaService;
  let httpTesting: HttpTestingController;
  const usuario = signal(new User({ id: '1', username: 'admin001', rol_id: Roles.Admin }));

  const cita: CitaModel = {
    id: 1,
    paciente_id: 3,
    paciente: 'Ana Paciente',
    medico_id: 2,
    medico: 'Luis Médico',
    especialidad: 'Cardiología',
    fecha_hora: '2026-12-01 09:00:00',
    estado: 'Programada',
    motivo: 'Control',
  };
  const respuestaLista = { data: [cita], pagination: { offset: 0, limit: 5, total: 1 } };

  const estabilizar = () => TestBed.inject(ApplicationRef).whenStable();

  beforeEach(() => {
    usuario.set(new User({ id: '1', username: 'admin001', rol_id: Roles.Admin }));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { userActualS: usuario } },
      ],
    });
    service = TestBed.inject(CitaService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('se crea el servicio', () => {
    expect(service).toBeTruthy();
  });

  describe('citas (listado filtrado)', () => {
    it('no hace ninguna petición mientras no se haya llamado a filtrar()', () => {
      TestBed.tick();

      httpTesting.expectNone(() => true);
      expect(service.citas.value()).toBeUndefined();
      expect(service.citas.status()).toBe('idle');
    });

    it('hace GET a /citas/filter/0/5 con los parámetros del filtro', () => {
      service.filtrar({ paciente: 'Ana', medico: 'Luis', estado: 'Programada', fecha_desde: '2026-12-01', fecha_hasta: '2026-12-31' });
      TestBed.tick();

      const req = httpTesting.expectOne((r) => r.url === `${API}/citas/filter/0/5`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('paciente')).toBe('Ana');
      expect(req.request.params.get('medico')).toBe('Luis');
      expect(req.request.params.get('estado')).toBe('Programada');
      expect(req.request.params.get('fecha_desde')).toBe('2026-12-01');
      expect(req.request.params.get('fecha_hasta')).toBe('2026-12-31');
      req.flush(respuestaLista);
    });

    it('expone la respuesta del API en citas.value()', async () => {
      service.filtrar({ paciente: '' });
      TestBed.tick();
      httpTesting.expectOne(`${API}/citas/filter/0/5?paciente=`).flush(respuestaLista);
      await estabilizar();

      expect(service.citas.status()).toBe('resolved');
      expect(service.citas.value()).toEqual(respuestaLista);
    });

    it('paginar() pide la página indicada conservando el filtro', () => {
      service.filtrar({ paciente: 'Ana' });
      TestBed.tick();
      httpTesting.expectOne((r) => r.url === `${API}/citas/filter/0/5`).flush(respuestaLista);

      service.paginar(10, 10);
      TestBed.tick();

      const req = httpTesting.expectOne((r) => r.url === `${API}/citas/filter/10/10`);
      expect(req.request.params.get('paciente')).toBe('Ana');
      req.flush(respuestaLista);
    });

    it('filtrar() vuelve a la primera página conservando el tamaño de página', () => {
      service.paginar(10, 10);
      service.filtrar({ paciente: 'Ana' });
      TestBed.tick();

      httpTesting.expectOne((r) => r.url === `${API}/citas/filter/0/10`).flush(respuestaLista);
    });

    it.each([[Roles.Medico], [Roles.Paciente]])('con rol %i hace GET a /citas/mis-citas/0/5', (rol) => {
      usuario.set(new User({ id: '2', username: 'usuario', rol_id: rol }));
      service.filtrar({ estado: 'Programada' });
      TestBed.tick();

      const req = httpTesting.expectOne((r) => r.url === `${API}/citas/mis-citas/0/5`);
      expect(req.request.params.get('estado')).toBe('Programada');
      req.flush(respuestaLista);
    });

    it('pasa a estado error cuando el API falla', async () => {
      service.filtrar({ paciente: '' });
      TestBed.tick();
      httpTesting
        .expectOne((r) => r.url === `${API}/citas/filter/0/5`)
        .flush('fallo', { status: 500, statusText: 'Server Error' });
      await estabilizar();

      expect(service.citas.status()).toBe('error');
    });
  });

  describe('citaPorId', () => {
    it('hace GET a /citas/:id y expone la cita encontrada', async () => {
      service.buscarPorId(1);
      TestBed.tick();

      const req = httpTesting.expectOne(`${API}/citas/1`);
      expect(req.request.method).toBe('GET');
      req.flush({ data: cita });
      await estabilizar();

      expect(service.citaPorId.status()).toBe('resolved');
      expect(service.citaPorId.value()?.data).toEqual(cita);
    });

    it('pasa a estado error cuando no tiene permiso sobre la cita', async () => {
      service.buscarPorId(9);
      TestBed.tick();
      httpTesting.expectOne(`${API}/citas/9`).flush('Prohibido', { status: 403, statusText: 'Forbidden' });
      await estabilizar();

      expect(service.citaPorId.status()).toBe('error');
    });
  });

  describe('acciones', () => {
    const datos: CitaCreateInput = {
      paciente_id: 3,
      medico_id: 2,
      fecha_hora: '2026-12-01 09:00:00',
      motivo: 'Control',
    };

    it('guardar() hace POST a /citas cuando no se indica id', () => {
      service.guardar(datos).subscribe();

      const req = httpTesting.expectOne(`${API}/citas`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(datos);
      req.flush({ message: 'Cita agendada exitosamente.' });
    });

    it('guardar() hace PUT a /citas/:id cuando se indica id', () => {
      service.guardar(datos, 5).subscribe();

      const req = httpTesting.expectOne(`${API}/citas/5`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(datos);
      req.flush({});
    });

    it('cancelar() hace PATCH a /citas/cancel/:id', () => {
      service.cancelar(4).subscribe();

      const req = httpTesting.expectOne(`${API}/citas/cancel/4`);
      expect(req.request.method).toBe('PATCH');
      req.flush({});
    });

    it('cambiarEstado() hace PATCH a /citas/estado/:id con el estado', () => {
      service.cambiarEstado(4, 'Completada').subscribe();

      const req = httpTesting.expectOne(`${API}/citas/estado/4`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ estado: 'Completada' });
      req.flush({});
    });

    it('eliminar() hace DELETE a /citas/:id', () => {
      service.eliminar(4).subscribe();

      const req = httpTesting.expectOne(`${API}/citas/4`);
      expect(req.request.method).toBe('DELETE');
      req.flush({});
    });

    it('contar() pide una sola fila con el filtro y devuelve el total', () => {
      let total: number | undefined;
      service.contar({ estado: 'Programada' }).subscribe((t) => (total = t));

      const req = httpTesting.expectOne((r) => r.url === `${API}/citas/filter/0/1`);
      expect(req.request.params.get('estado')).toBe('Programada');
      req.flush({ data: [cita], pagination: { offset: 0, limit: 1, total: 7 } });

      expect(total).toBe(7);
    });

    it('contar() usa /citas/mis-citas cuando el usuario no es Admin', () => {
      usuario.set(new User({ id: '2', username: 'medico001', rol_id: Roles.Medico }));
      service.contar({ estado: 'Programada' }).subscribe();

      httpTesting.expectOne((r) => r.url === `${API}/citas/mis-citas/0/1`)
        .flush({ data: [cita], pagination: { offset: 0, limit: 1, total: 2 } });
    });

    it('propaga el error del API al suscriptor', () => {
      let status: number | undefined;
      service.guardar(datos).subscribe({ error: (e) => (status = e.status) });

      httpTesting.expectOne(`${API}/citas`).flush('Conflicto', { status: 409, statusText: 'Conflict' });

      expect(status).toBe(409);
    });
  });
});
