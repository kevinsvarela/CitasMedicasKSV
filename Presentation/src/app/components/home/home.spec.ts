import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Home } from './home';
import { AuthService } from '../../shared/services/auth.service';
import { CitaService } from '../../shared/services/cita-service';
import { User } from '../../shared/models/user-model';
import { Roles } from '../../shared/models/roles';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;
  const usuario = signal(new User({ id: '1', username: 'admin001', rol_id: Roles.Admin }));
  const srvCita = { contar: vi.fn() };

  const crear = async (rol: number) => {
    usuario.set(new User({ id: '1', username: 'usuario', rol_id: rol }));
    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  };
  const accesos = () =>
    Array.from(fixture.nativeElement.querySelectorAll('a p.font-bold') as NodeListOf<HTMLElement>).map((p) => p.textContent?.trim());

  beforeEach(async () => {
    srvCita.contar.mockReset();
    srvCita.contar.mockReturnValue(of(3));

    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { userActualS: usuario } },
        { provide: CitaService, useValue: srvCita },
      ],
    }).compileComponents();

    await crear(Roles.Admin);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('saluda al usuario y muestra su rol', () => {
    expect(fixture.nativeElement.textContent).toContain('Bienvenido, usuario');
    expect(fixture.nativeElement.textContent).toContain('Administrador');
  });

  it('pide los totales de hoy y de cada estado', () => {
    const hoy = new Date().toLocaleDateString('en-CA');
    expect(srvCita.contar).toHaveBeenCalledWith({ fecha_desde: hoy, fecha_hasta: hoy });
    expect(srvCita.contar).toHaveBeenCalledWith({ estado: 'Programada' });
    expect(srvCita.contar).toHaveBeenCalledWith({ estado: 'Completada' });
    expect(srvCita.contar).toHaveBeenCalledWith({ estado: 'Cancelada' });
    expect(component.totales()).toEqual({ hoy: 3, Programada: 3, Completada: 3, Cancelada: 3 });
  });

  it.each([
    ['Admin', Roles.Admin, ['Citas', 'Pacientes', 'Médicos']],
    ['Médico', Roles.Medico, ['Citas', 'Médicos']],
    ['Paciente', Roles.Paciente, ['Citas']],
  ])('el %s solo ve los accesos que puede usar', async (_, rol, esperados) => {
    fixture.destroy();
    await crear(rol);

    expect(accesos()).toEqual(esperados);
  });
});
