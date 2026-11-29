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
import { FrmAdministrador } from '../forms/frm-administrador/frm-administrador';
import { FrmResetPassword } from '../forms/frm-reset-password/frm-reset-password';
import { UsuarioService } from '../../shared/services/usuario-service';

function crearAdministradorServiceFalso() {
  return {
    administradores: {
      value: signal<{ data: AdministradorModel[]; pagination?: { offset: number; limit: number; total: number } } | undefined>(undefined),
      isLoading: signal(false),
    },
    administradorPorId: {
      value: signal<{ data: AdministradorModel | null } | undefined>(undefined),
      status: signal('idle'),
      error: signal<unknown>(undefined),
      reload: vi.fn(),
    },
    filtrar: vi.fn(),
    cambiarPagina: vi.fn(),
    buscarPorId: vi.fn(),
    guardar: vi.fn(),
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
  const srvUsuario = { resetearPassword: vi.fn() };

  const cerrarDialogoCon = (resultado: unknown) =>
    dialogOpen.mockReturnValueOnce({ afterClosed: () => of(resultado) } as unknown as MatDialogRef<unknown>);

  beforeEach(async () => {
    srvAdministrador = crearAdministradorServiceFalso();
    srvUsuario.resetearPassword.mockReset();

    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        { provide: AdministradorService, useValue: srvAdministrador },
        { provide: AuthService, useValue: { userActualS: usuario } },
        { provide: UsuarioService, useValue: srvUsuario },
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

  describe('crear y editar', () => {
    const iconos = (fila: HTMLElement) =>
      Array.from(fila.querySelectorAll('button mat-icon') as NodeListOf<HTMLElement>).map((i) => i.textContent?.trim());

    it('muestra el botón para crear y el de editar en cada fila', () => {
      srvAdministrador.administradores.value.set({ data: [yo, otro] });
      fixture.detectChanges();

      const filas = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(fixture.nativeElement.querySelector('th button')).not.toBeNull();
      expect(iconos(filas[0])).toEqual(['edit']);
      expect(iconos(filas[1])).toEqual(['edit', 'delete', 'key']);
    });

    it('onCreate() abre el formulario y guarda sin id', () => {
      const datos = { nombre_completo: 'Laura Patricia Solano', username: 'admin123', password: 'Clave123#' };
      srvAdministrador.guardar.mockReturnValue(of({}));
      srvAdministrador.filtrar.mockClear();
      cerrarDialogoCon(datos);

      component.onCreate();

      expect(dialogOpen).toHaveBeenCalledWith(
        FrmAdministrador,
        expect.objectContaining({ data: expect.objectContaining({ title: 'Nuevo Administrativo' }) }),
      );
      expect(srvAdministrador.guardar).toHaveBeenCalledWith(datos, undefined);
      expect(srvAdministrador.filtrar).toHaveBeenCalled();
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'check', texto: 'Administrativo creado' }) }),
      );
    });

    it('onEdit() busca el administrativo y abre el formulario con sus datos', () => {
      srvAdministrador.guardar.mockReturnValue(of({}));
      cerrarDialogoCon({ nombre_completo: 'Luis Admin Mora' });

      component.onEdit(2);
      expect(srvAdministrador.buscarPorId).toHaveBeenCalledWith(2);

      srvAdministrador.administradorPorId.value.set({ data: otro });
      srvAdministrador.administradorPorId.status.set('resolved');
      TestBed.tick();

      expect(dialogOpen).toHaveBeenCalledWith(
        FrmAdministrador,
        expect.objectContaining({ data: expect.objectContaining({ title: 'Editar Administrativo', data: otro }) }),
      );
      expect(srvAdministrador.guardar).toHaveBeenCalledWith({ nombre_completo: 'Luis Admin Mora' }, 2);
    });

    it('onEdit() del mismo administrativo recarga la consulta', () => {
      component.onEdit(2);
      component.onEdit(2);

      expect(srvAdministrador.administradorPorId.reload).toHaveBeenCalledTimes(1);
    });

    it('muestra el mensaje del API cuando no se puede guardar', () => {
      srvAdministrador.guardar.mockReturnValue(
        throwError(() => ({ status: 409, error: { error: 'El nombre de usuario ya está registrado.' } })),
      );
      cerrarDialogoCon({ nombre_completo: 'Laura Patricia Solano', username: 'admin001', password: 'Clave123#' });

      component.onCreate();

      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'error', texto: 'El nombre de usuario ya está registrado.' }) }),
      );
    });
  });

  describe('resetear contraseña', () => {
    it('abre el diálogo con el nombre y resetea con la contraseña temporal', () => {
      srvUsuario.resetearPassword.mockReturnValue(of({}));
      cerrarDialogoCon('Temporal1');

      component.onResetPassw({ ...otro, usuario_id: 7 });

      expect(dialogOpen).toHaveBeenCalledWith(
        FrmResetPassword,
        expect.objectContaining({ data: { nombre: 'Luis Admin' } }),
      );
      expect(srvUsuario.resetearPassword).toHaveBeenCalledWith(7, 'Temporal1');
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'check', texto: 'Contraseña reseteada' }) }),
      );
    });

    it('no resetea si se cancela el diálogo', () => {
      cerrarDialogoCon(false);

      component.onResetPassw({ ...otro, usuario_id: 7 });

      expect(srvUsuario.resetearPassword).not.toHaveBeenCalled();
    });

    it('avisa cuando no se puede resetear', () => {
      srvUsuario.resetearPassword.mockReturnValue(throwError(() => ({ status: 500 })));
      cerrarDialogoCon('Temporal1');

      component.onResetPassw({ ...otro, usuario_id: 7 });

      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'error', texto: 'No se pudo resetear la contraseña' }) }),
      );
    });
  });

  describe('eliminar', () => {
    it('no muestra el botón eliminar en la fila del usuario de la sesión', () => {
      srvAdministrador.administradores.value.set({ data: [yo, otro] });
      fixture.detectChanges();

      const eliminar = (fila: HTMLElement) =>
        Array.from(fila.querySelectorAll('mat-icon') as NodeListOf<HTMLElement>).some((i) => i.textContent?.trim() === 'delete');
      const filas = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(eliminar(filas[0])).toBe(false);
      expect(eliminar(filas[1])).toBe(true);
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
