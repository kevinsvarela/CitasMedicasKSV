import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { FrmLogin } from './frm-login';
import { AuthService } from '../../../shared/services/auth.service';

describe('FrmLogin', () => {
  let component: FrmLogin;
  let fixture: ComponentFixture<FrmLogin>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FrmLogin],
      providers: [
        provideRouter([]),
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: AuthService, useValue: { login: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmLogin);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
