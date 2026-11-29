import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { FrmAdministrador } from './frm-administrador';
import { AdministradorModel } from '../../../shared/models/administrador-model';

describe('FrmAdministrador', () => {
  let component: FrmAdministrador;
  let fixture: ComponentFixture<FrmAdministrador>;
  const dialogRef = { close: vi.fn() };
  const dialogData: { title: string; data?: AdministradorModel } = { title: 'Nuevo Administrativo' };

  const crear = async () => {
    fixture = TestBed.createComponent(FrmAdministrador);
    component = fixture.componentInstance;
    await fixture.whenStable();
  };
  const enviar = async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
  };

  beforeEach(async () => {
    dialogRef.close.mockClear();
    dialogData.title = 'Nuevo Administrativo';
    dialogData.data = undefined;

    await TestBed.configureTestingModule({
      imports: [FrmAdministrador],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
      ],
    }).compileComponents();

    await crear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should close with the administrador data when the form is valid', async () => {
    const administrador = { nombre_completo: 'Laura Patricia Solano', username: 'admin123', password: 'Clave123#' };
    component.objAdministrador.set(administrador);

    await enviar();

    expect(dialogRef.close).toHaveBeenCalledWith(administrador);
  });

  it('should not close when the form is invalid', async () => {
    await enviar();

    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('should not close when the password has no symbol', async () => {
    component.objAdministrador.set({ nombre_completo: 'Laura Patricia Solano', username: 'admin123', password: 'Clave123' });

    await enviar();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(component.frmAdministrador.password().errors().map((e) => e.kind)).toContain('pattern');
  });

  it('should prefill the form and only send the name when editing', async () => {
    fixture.destroy();
    dialogData.title = 'Editar Administrativo';
    dialogData.data = { id: 1, usuario_id: 7, nombre_completo: 'Laura Patricia Solano', username: 'admin123' };
    await crear();
    fixture.detectChanges();

    expect(component.objAdministrador()).toEqual({ nombre_completo: 'Laura Patricia Solano', username: 'admin123', password: '' });
    expect(component.isEditing).toBe(true);
    expect(component.frmAdministrador.username().readonly()).toBe(true);
    expect(fixture.nativeElement.querySelector('input[type="password"]')).toBeNull();

    component.objAdministrador.update((a) => ({ ...a, nombre_completo: 'Laura Solano Mora' }));
    await enviar();

    expect(dialogRef.close).toHaveBeenCalledWith({ nombre_completo: 'Laura Solano Mora' });
  });
});
