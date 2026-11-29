import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { FrmCambiarPassword } from './frm-cambiar-password';
import { UsuarioService } from '../../../shared/services/usuario-service';
import { DialogoGeneral } from '../dialogo-general/dialogo-general';

describe('FrmCambiarPassword', () => {
  let component: FrmCambiarPassword;
  let fixture: ComponentFixture<FrmCambiarPassword>;
  let dialogOpen: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;
  const srvUsuario = { cambiarPassword: vi.fn() };
  const valido = { actual: 'Actual123#', nueva: 'Nueva123#', confirmacion: 'Nueva123#' };

  const enviar = async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
  };

  beforeEach(async () => {
    srvUsuario.cambiarPassword.mockReset();

    await TestBed.configureTestingModule({
      imports: [FrmCambiarPassword],
      providers: [
        provideRouter([]),
        { provide: UsuarioService, useValue: srvUsuario },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmCambiarPassword);
    component = fixture.componentInstance;
    dialogOpen = vi
      .spyOn(component.dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(undefined) } as unknown as MatDialogRef<unknown>) as never;
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as never;
    await fixture.whenStable();
  });

  afterEach(() => vi.restoreAllMocks());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should send the change and go home when the form is valid', async () => {
    srvUsuario.cambiarPassword.mockReturnValue(of({}));
    component.objCambio.set(valido);

    await enviar();

    expect(srvUsuario.cambiarPassword).toHaveBeenCalledWith(valido);
    expect(dialogOpen).toHaveBeenCalledWith(
      DialogoGeneral,
      expect.objectContaining({ data: expect.objectContaining({ icono: 'check', texto: 'Contraseña actualizada' }) }),
    );
    expect(navigate).toHaveBeenCalledWith(['/home']);
  });

  it('should not send when the form is empty', async () => {
    await enviar();

    expect(srvUsuario.cambiarPassword).not.toHaveBeenCalled();
  });

  it('should not send when the new password is shorter than 8 characters', async () => {
    component.objCambio.set({ actual: 'Actual123#', nueva: 'Corta1', confirmacion: 'Corta1' });

    await enviar();

    expect(srvUsuario.cambiarPassword).not.toHaveBeenCalled();
    expect(component.frmCambio.nueva().errors().map((e) => e.kind)).toContain('minLength');
  });

  it('should not send when the new password is the same as the current one', async () => {
    component.objCambio.set({ actual: 'Actual123#', nueva: 'Actual123#', confirmacion: 'Actual123#' });

    await enviar();

    expect(srvUsuario.cambiarPassword).not.toHaveBeenCalled();
    expect(component.frmCambio.nueva().errors().map((e) => e.kind)).toContain('igual');
  });

  it('should not send when the confirmation does not match', async () => {
    component.objCambio.set({ ...valido, confirmacion: 'Otra1234#' });

    await enviar();

    expect(srvUsuario.cambiarPassword).not.toHaveBeenCalled();
    expect(component.frmCambio.confirmacion().errors().map((e) => e.kind)).toContain('distinta');
  });

  it('should show the API message when the current password is wrong', async () => {
    srvUsuario.cambiarPassword.mockReturnValue(
      throwError(() => ({ status: 422, error: { errors: { actual: 'La contraseña actual es incorrecta.' } } })),
    );
    component.objCambio.set(valido);

    await enviar();

    expect(dialogOpen).toHaveBeenCalledWith(
      DialogoGeneral,
      expect.objectContaining({ data: expect.objectContaining({ icono: 'error', texto: 'La contraseña actual es incorrecta.' }) }),
    );
    expect(navigate).not.toHaveBeenCalled();
  });
});
