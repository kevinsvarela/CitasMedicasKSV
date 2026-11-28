import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AdminComponent } from './admin-component';
import { AdministradorService } from '../../shared/services/administrador-service';
import { AuthService } from '../../shared/services/auth.service';
import { AdministradorModel } from '../../shared/models/administrador-model';
import { User } from '../../shared/models/user-model';
import { Roles } from '../../shared/models/roles';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';

function crearAdministradorServiceFalso() {
  return {
    administradores: {
      value: signal<{ data: AdministradorModel[]; pagination?: { offset: number; limit: number; total: number } } | undefined>(undefined),
      isLoading: signal(false),
    },
    filtrar: vi.fn(),
    cambiarPagina: vi.fn(),
    eliminar: vi.fn(),
  };
}

describe('AdminComponent', () => {
  let component: AdminComponent;
  let fixture: ComponentFixture<AdminComponent>;
  let srvAdministrador: ReturnType<typeof crearAdministradorServiceFalso>;
  let dialogOpen: ReturnType<typeof vi.fn>;
  const usuario = signal(new User({ id: '7', username: 'admin001', rol_id: Roles.Admin }));

  const yo: AdministradorModel = { id: 1, usuario_id: 7, nombre_completo: 'Ana Admin', username: 'admin001' };
  const otro: AdministradorModel = { id: 2, usuario_id: 8, nombre_completo: 'Luis Admin', username: 'admin002' };

  const cerrarDialogoCon = (resultado: unknown) =>
    dialogOpen.mockReturnValueOnce({ afterClosed: () => of(resultado) } as unknown as MatDialogRef<unknown>);

  beforeEach(async () => {
    srvAdministrador = crearAdministradorServiceFalso();

    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        { provide: AdministradorService, useValue: srvAdministrador },
        { provide: AuthService, useValue: { userActualS: usuario } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
    dialogOpen = vi
      .spyOn(component.dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(undefined) } as unknown as MatDialogRef<unknown>) as never;
    fixture.detectChanges();
  });

  afterEach(() => vi.restoreAllMocks());

  it('se crea el componente', () => {
    expect(component).toBeTruthy();
  });

  describe('listado, filtro y paginación', () => {
    it('ngOnInit pide la primera página con el filtro vacío', () => {
      expect(srvAdministrador.cambiarPagina).toHaveBeenCalledWith(0, 5);
      expect(srvAdministrador.filtrar).toHaveBeenCalledWith({ nombre: '' });
    });

    it('muestra una fila por administrativo con su nombre y usuario', () => {
      srvAdministrador.administradores.value.set({ data: [yo, otro], pagination: { offset: 0, limit: 5, total: 2 } });
      fixture.detectChanges();

      const filas = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(filas.length).toBe(2);
      expect(filas[1].textContent).toContain('Luis Admin');
      expect(filas[1].textContent).toContain('admin002');
      expect(component.total()).toBe(2);
    });

    it('onFilterChange() filtra por nombre y vuelve a la primera página', () => {
      component.onPage({ pageIndex: 2, pageSize: 5, length: 20 });
      srvAdministrador.cambiarPagina.mockClear();
      component.objFilter.set({ nombre: 'Luis' });

      component.onFilterChange();

      expect(srvAdministrador.filtrar).toHaveBeenLastCalledWith({ nombre: 'Luis' });
      expect(srvAdministrador.cambiarPagina).toHaveBeenCalledWith(0, 5);
    });

    it('onPage() pide la página y el tamaño elegidos', () => {
      component.onPage({ pageIndex: 1, pageSize: 10, length: 30 });

      expect(component.pageIndex()).toBe(1);
      expect(srvAdministrador.cambiarPagina).toHaveBeenLastCalledWith(10, 10);
    });

    it('onFilterClose() reinicia el filtro y cierra el panel', () => {
      component.panelFilterState.set(true);
      component.filtro = { nombre: 'Luis' };

      component.onFilterClose();

      expect(component.panelFilterState()).toBe(false);
      expect(srvAdministrador.filtrar).toHaveBeenLastCalledWith({ nombre: '' });
    });
  });

  describe('eliminar', () => {
    it('no muestra el botón eliminar en la fila del usuario de la sesión', () => {
      srvAdministrador.administradores.value.set({ data: [yo, otro] });
      fixture.detectChanges();

      const filas = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(filas[0].querySelector('button')).toBeNull();
      expect(filas[1].querySelector('button')).not.toBeNull();
    });

    it('pide confirmación, elimina y refresca el listado', () => {
      srvAdministrador.eliminar.mockReturnValue(of({}));
      srvAdministrador.filtrar.mockClear();
      cerrarDialogoCon(true);

      component.onDelete(2);

      expect(srvAdministrador.eliminar).toHaveBeenCalledWith(2);
      expect(srvAdministrador.filtrar).toHaveBeenCalled();
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'check', texto: 'Administrativo eliminado' }) }),
      );
    });

    it('no elimina si el usuario no confirma', () => {
      cerrarDialogoCon('');

      component.onDelete(2);

      expect(srvAdministrador.eliminar).not.toHaveBeenCalled();
    });

    it.each([
      ['eliminarse a sí mismo', 403, 'No puede eliminar su propio usuario.'],
      ['eliminar al último administrativo', 409, 'No se puede eliminar el último administrativo del sistema.'],
    ])('muestra el mensaje del API al intentar %s', (_, status, mensaje) => {
      srvAdministrador.eliminar.mockReturnValue(throwError(() => ({ status, error: { error: mensaje } })));
      cerrarDialogoCon(true);

      component.onDelete(1);

      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'error', texto: mensaje }) }),
      );
    });
  });
});
