import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { vi } from 'vitest';
import { authGuard } from './auth-guard';
import { AuthService } from '../../services/auth.service';
import { User } from '../../models/user-model';
import { Roles } from '../../models/roles';

describe('authGardGuard', () => {
  const executeGuard: CanActivateFn = (...guardParameters) =>
    TestBed.runInInjectionContext(() => authGuard(...guardParameters));

  const authService = {
    isLoggedIn: vi.fn(),
    loggout: vi.fn(),
    userActualS: signal(new User()),
  };

  const ruta = (roles?: number[]) => ({ data: roles ? { roles } : {} }) as unknown as ActivatedRouteSnapshot;
  const estado = (url: string) => ({ url }) as RouterStateSnapshot;
  const iniciarSesion = (rol: number) => {
    authService.isLoggedIn.mockReturnValue(true);
    authService.userActualS.set(new User({ id: '1', username: 'usuario', rol_id: rol }));
  };

  beforeEach(() => {
    authService.isLoggedIn.mockReset();
    authService.loggout.mockReset();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: authService }],
    });
  });

  it('should be created', () => {
    expect(executeGuard).toBeTruthy();
  });

  it('cierra la sesión y bloquea cuando no hay sesión activa', () => {
    authService.isLoggedIn.mockReturnValue(false);

    expect(executeGuard(ruta([Roles.Admin]), estado('/paciente'))).toBe(false);
    expect(authService.loggout).toHaveBeenCalled();
  });

  it('deja pasar a un rol incluido en data.roles', () => {
    iniciarSesion(Roles.Admin);

    expect(executeGuard(ruta([Roles.Admin]), estado('/paciente'))).toBe(true);
  });

  it.each([
    ['Médico', Roles.Medico],
    ['Paciente', Roles.Paciente],
  ])('redirige a /403 a un %s que entra a una ruta solo para Admin', (_, rol) => {
    iniciarSesion(rol);

    const resultado = executeGuard(ruta([Roles.Admin]), estado('/paciente'));

    expect(resultado).toBeInstanceOf(UrlTree);
    expect(resultado.toString()).toBe('/403');
    expect(authService.loggout).not.toHaveBeenCalled();
  });

  it('deja pasar cuando la ruta no define roles', () => {
    iniciarSesion(Roles.Paciente);

    expect(executeGuard(ruta(), estado('/otra'))).toBe(true);
  });
});
