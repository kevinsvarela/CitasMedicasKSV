import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { FrmResetPassword } from './frm-reset-password';

describe('FrmResetPassword', () => {
  let component: FrmResetPassword;
  let fixture: ComponentFixture<FrmResetPassword>;
  const dialogRef = { close: vi.fn() };

  const enviar = async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
  };

  beforeEach(async () => {
    dialogRef.close.mockClear();

    await TestBed.configureTestingModule({
      imports: [FrmResetPassword],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: { nombre: 'Ana Lucía Mora Castro' } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmResetPassword);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show the name of the user', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ana Lucía Mora Castro');
  });

  it('should close with the temporary password when the form is valid', async () => {
    component.objReset.set({ nueva: 'Temporal1' });

    await enviar();

    expect(dialogRef.close).toHaveBeenCalledWith('Temporal1');
  });

  it('should not close when the password is empty', async () => {
    await enviar();

    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('should not close when the password is shorter than 8 characters', async () => {
    component.objReset.set({ nueva: 'Temp1' });

    await enviar();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(component.frmReset.nueva().errors().map((e) => e.kind)).toContain('minLength');
  });
});
