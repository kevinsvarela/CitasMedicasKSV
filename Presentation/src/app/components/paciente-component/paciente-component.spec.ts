import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { PacienteComponent } from './paciente-component';
import { PacienteService } from '../../shared/services/paciente-service';
import { PrintService } from '../../shared/services/print.service';
import { FrmPaciente } from '../forms/frm-paciente/frm-paciente';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { FrmResetPassword } from '../forms/frm-reset-password/frm-reset-password';
import { UsuarioService } from '../../shared/services/usuario-service';
import { PacienteCreateInput, PacienteModel } from '../../shared/models/paciente-model';

function crearPacienteServiceFalso() {
  return {
    pacientes: {
      value: signal<{ data: PacienteModel[]; pagination?: { offset: number; limit: number; total: number } } | undefined>(undefined),
      isLoading: signal(false),
      status: signal('idle'),
      error: signal<unknown>(undefined),
    },
    pacientePorId: {
      value: signal<{ data: PacienteModel | null } | undefined>(undefined),
      isLoading: signal(false),
      status: signal('idle'),
      error: signal<unknown>(undefined),
    },
    filtrar: vi.fn(),
    cambiarPagina: vi.fn(),
    buscarPorId: vi.fn(),
    guardar: vi.fn(),
    eliminar: vi.fn(),
  };
}

describe('PacienteComponent', () => {
  let component: PacienteComponent;
  let fixture: ComponentFixture<PacienteComponent>;
  let srvPaciente: ReturnType<typeof crearPacienteServiceFalso>;
  let srvPrint: { print: ReturnType<typeof vi.fn> };
  let dialogOpen: ReturnType<typeof vi.fn>;

  const paciente: PacienteModel = {
    id: 1,
    cedula: '701230456',
    nombre_completo: 'Ana Paciente',
    fecha_nacimiento: '1995-04-12',
    telefono: '8888-1234',
  };
  const pacienteForm: PacienteCreateInput = {
    cedula: '701230456',
    nombre_completo: 'Ana Paciente',
    fecha_nacimiento: '1995-04-12',
    telefono: '8888-1234',
  };
  const filtroVacio = { nombre: '', cedula: '' };
  const srvUsuario = { resetearPassword: vi.fn() };

  const cerrarDialogoCon = (resultado: unknown) =>
    dialogOpen.mockReturnValueOnce({ afterClosed: () => of(resultado) } as unknown as MatDialogRef<unknown>);

  const textoPagina = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(async () => {
    srvPaciente = crearPacienteServiceFalso();
    srvUsuario.resetearPassword.mockReset();
    srvPrint = { print: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [PacienteComponent],
      providers: [
        { provide: PacienteService, useValue: srvPaciente },
        { provide: PrintService, useValue: srvPrint },
        { provide: UsuarioService, useValue: srvUsuario },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PacienteComponent);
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

  describe('carga inicial y tabla', () => {
    it('ngOnInit solicita el listado con el filtro vacío', () => {
      expect(srvPaciente.filtrar).toHaveBeenCalledTimes(1);
      expect(srvPaciente.filtrar).toHaveBeenCalledWith(filtroVacio);
    });

    it('copia en dataSource los pacientes que entrega el servicio', () => {
      srvPaciente.pacientes.value.set({ data: [paciente] });
      TestBed.tick();

      expect(component.dataSource()).toEqual([paciente]);
    });

    it('muestra en la tabla una fila por paciente con sus datos', () => {
      srvPaciente.pacientes.value.set({ data: [paciente, { ...paciente, id: 2, nombre_completo: 'Luis Paciente' }] });
      fixture.detectChanges();

      const filas = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(filas.length).toBe(2);
      expect(filas[0].textContent).toContain('701230456');
      expect(filas[0].textContent).toContain('Ana Paciente');
      expect(filas[0].textContent).toContain('1995-04-12');
      expect(filas[0].textContent).toContain('8888-1234');
      expect(filas[1].textContent).toContain('Luis Paciente');
    });

    it('muestra "Tabla vacía" mientras no hay respuesta del servicio', () => {
      expect(textoPagina()).toContain('Tabla vacía');

      srvPaciente.pacientes.value.set({ data: [] });
      fixture.detectChanges();
      expect(textoPagina()).not.toContain('Tabla vacía');
    });

    it('muestra "Cargando..." mientras el listado está cargando', () => {
      srvPaciente.pacientes.isLoading.set(true);
      fixture.detectChanges();
      expect(textoPagina()).toContain('Cargando...');

      srvPaciente.pacientes.isLoading.set(false);
      fixture.detectChanges();
      expect(textoPagina()).not.toContain('Cargando...');
    });
  });

  describe('panel de filtro', () => {
    it('toggleFilterPanel() abre y cierra el panel', () => {
      expect(component.panelFilterState()).toBe(false);
      component.toggleFilterPanel();
      expect(component.panelFilterState()).toBe(true);
      component.toggleFilterPanel();
      expect(component.panelFilterState()).toBe(false);
    });

    it('el botón "Filtrar" del pie expande el panel y cambia su texto', () => {
      const botonFiltrar = () =>
        Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('mat-card-footer button'))[0];
      const panel = fixture.nativeElement.querySelector('mat-expansion-panel') as HTMLElement;

      expect(botonFiltrar().textContent).toContain('Filtrar');
      botonFiltrar().click();
      fixture.detectChanges();

      expect(component.panelFilterState()).toBe(true);
      expect(panel.classList).toContain('mat-expanded');
      expect(botonFiltrar().textContent).toContain('Ocultar filtro');
    });

    it('onFilterChange() envía el nombre y la cédula al servicio', () => {
      srvPaciente.filtrar.mockClear();
      component.objFilter.set({ nombre: 'Ana', cedula: '7012' });

      component.onFilterChange();

      expect(srvPaciente.filtrar).toHaveBeenCalledWith({ nombre: 'Ana', cedula: '7012' });
    });

    it('escribir en el campo Nombre actualiza el modelo del formulario', () => {
      component.toggleFilterPanel();
      fixture.detectChanges();

      const inputNombre = fixture.nativeElement.querySelector('mat-expansion-panel input') as HTMLInputElement;
      inputNombre.value = 'Ana';
      inputNombre.dispatchEvent(new Event('input'));

      expect(component.objFilter().nombre).toBe('Ana');
    });

    it('escribir en el campo Nombre filtra el listado con el texto actual', () => {
      component.toggleFilterPanel();
      fixture.detectChanges();
      srvPaciente.filtrar.mockClear();

      const inputNombre = fixture.nativeElement.querySelector('mat-expansion-panel input') as HTMLInputElement;
      inputNombre.value = 'Ana';
      inputNombre.dispatchEvent(new Event('input'));
      inputNombre.dispatchEvent(new Event('keyup'));

      expect(srvPaciente.filtrar).toHaveBeenCalledWith(expect.objectContaining({ nombre: 'Ana' }));
    });

    it('onFilterClose() reinicia el filtro y cierra el panel', () => {
      component.panelFilterState.set(true);
      component.objFilter.set({ nombre: 'Ana', cedula: '' });
      component.onFilterChange();
      srvPaciente.filtrar.mockClear();

      component.onFilterClose();

      expect(component.panelFilterState()).toBe(false);
      expect(component.filtro).toEqual(filtroVacio);
      expect(srvPaciente.filtrar).toHaveBeenCalledWith(filtroVacio);
    });
  });

  describe('crear paciente', () => {
    it('onCreate() abre el formulario "Nuevo Paciente" sin datos', () => {
      component.onCreate();

      expect(component.buscarID()).toBeNull();
      expect(dialogOpen).toHaveBeenCalledWith(
        FrmPaciente,
        expect.objectContaining({
          data: { title: 'Nuevo Paciente', data: undefined, info: undefined },
          disableClose: true,
        }),
      );
    });

    it('el botón "+" de la tabla llama a onCreate()', () => {
      const onCreate = vi.spyOn(component, 'onCreate');
      (fixture.nativeElement.querySelector('th button') as HTMLButtonElement).click();
      expect(onCreate).toHaveBeenCalled();
    });

    it('al aceptar el formulario guarda (POST, sin id), refresca el listado y avisa "Datos creados"', () => {
      srvPaciente.guardar.mockReturnValue(of({}));
      srvPaciente.filtrar.mockClear();
      cerrarDialogoCon(pacienteForm);

      component.onCreate();

      expect(srvPaciente.guardar).toHaveBeenCalledWith(pacienteForm, undefined);
      expect(srvPaciente.filtrar).toHaveBeenCalledWith(filtroVacio);
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'check', texto: 'Datos creados' }) }),
      );
    });

    it.each([
      ['undefined', undefined],
      ['false', false],
    ])('si el formulario se cierra con %s no guarda nada', (_, resultado) => {
      cerrarDialogoCon(resultado);

      component.onCreate();

      expect(srvPaciente.guardar).not.toHaveBeenCalled();
      expect(dialogOpen).toHaveBeenCalledTimes(1);
    });

    it('si el API falla muestra el diálogo de error y no refresca el listado', () => {
      srvPaciente.guardar.mockReturnValue(throwError(() => ({ status: 500 })));
      srvPaciente.filtrar.mockClear();
      cerrarDialogoCon(pacienteForm);

      component.onCreate();

      expect(srvPaciente.filtrar).not.toHaveBeenCalled();
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({
          data: { icono: 'error', texto: 'No se pudo guardar el paciente', textoAceptar: ' Aceptar ' },
        }),
      );
    });

    it('si el API rechaza los datos muestra su mensaje', () => {
      srvPaciente.guardar.mockReturnValue(
        throwError(() => ({ status: 422, error: { errors: { nombre_completo: 'El nombre completo es obligatorio y debe tener entre 11 y 150 caracteres, solo letras y espacios.' } } })),
      );
      cerrarDialogoCon(pacienteForm);

      component.onCreate();

      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'error', texto: 'El nombre completo es obligatorio y debe tener entre 11 y 150 caracteres, solo letras y espacios.' }) }),
      );
    });
  });

  describe('editar paciente', () => {
    it('onEdit() guarda el id buscado y pide el paciente al servicio', () => {
      component.onEdit(1);

      expect(component.buscarID()).toBe(1);
      expect(srvPaciente.buscarPorId).toHaveBeenCalledWith(1);
    });

    it('el botón editar de una fila llama a onEdit() con el id del paciente', () => {
      const onEdit = vi.spyOn(component, 'onEdit');
      srvPaciente.pacientes.value.set({ data: [paciente] });
      fixture.detectChanges();

      const botonEditar = Array.from(fixture.nativeElement.querySelectorAll('tbody button') as NodeListOf<HTMLButtonElement>)
        .find((b) => b.textContent?.includes('edit'));
      botonEditar?.click();

      expect(onEdit).toHaveBeenCalledWith(1);
    });

    it('cuando llega el paciente abre el formulario "Editar Paciente" con sus datos', () => {
      const mostrarDialogo = vi.spyOn(component, 'mostrarDialogo');

      component.onEdit(1);
      srvPaciente.pacientePorId.value.set({ data: paciente });
      srvPaciente.pacientePorId.status.set('resolved');
      TestBed.tick();

      expect(mostrarDialogo).toHaveBeenCalledWith('Editar Paciente', paciente, false, 1);
      expect(dialogOpen).toHaveBeenCalledWith(
        FrmPaciente,
        expect.objectContaining({ data: { title: 'Editar Paciente', data: paciente, info: false } }),
      );
    });

    it('no abre el formulario si no hay un id buscado', () => {
      srvPaciente.pacientePorId.value.set({ data: paciente });
      srvPaciente.pacientePorId.status.set('resolved');
      TestBed.tick();

      expect(dialogOpen).not.toHaveBeenCalled();
    });

    it('al aceptar la edición guarda con el id (PUT) y avisa "Datos actualizados"', () => {
      srvPaciente.guardar.mockReturnValue(of({}));
      cerrarDialogoCon(pacienteForm);

      component.onEdit(1);
      srvPaciente.pacientePorId.value.set({ data: paciente });
      srvPaciente.pacientePorId.status.set('resolved');
      TestBed.tick();

      expect(srvPaciente.guardar).toHaveBeenCalledWith(pacienteForm, 1);
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'check', texto: 'Datos actualizados' }) }),
      );
    });

    it('si la búsqueda falla registra el error y alerta al usuario', () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      const alerta = vi.spyOn(window, 'alert').mockImplementation(() => {});

      component.onEdit(99);
      srvPaciente.pacientePorId.error.set(new Error('404'));
      srvPaciente.pacientePorId.status.set('error');
      TestBed.tick();

      expect(consoleError).toHaveBeenCalledWith('No se pudo buscar el paciente con ID 99:', expect.any(Error));
      expect(alerta).toHaveBeenCalledWith('No se pudo cargar el paciente');
      expect(dialogOpen).not.toHaveBeenCalled();
    });
  });

  describe('paginación', () => {
    it('ngOnInit empieza en la primera página de 5', () => {
      expect(srvPaciente.cambiarPagina).toHaveBeenCalledWith(0, 5);
      expect(component.pageIndex()).toBe(0);
    });

    it('el paginador muestra el total que devuelve el API', () => {
      srvPaciente.pacientes.value.set({ data: [paciente], pagination: { offset: 0, limit: 5, total: 12 } });
      fixture.detectChanges();

      expect(component.total()).toBe(12);
      expect(fixture.nativeElement.querySelector('mat-paginator')?.textContent).toContain('12');
    });

    it('onPage() pide la página y el tamaño elegidos', () => {
      component.onPage({ pageIndex: 2, pageSize: 10, length: 30 });

      expect(component.pageIndex()).toBe(2);
      expect(srvPaciente.cambiarPagina).toHaveBeenLastCalledWith(20, 10);
    });

    it('al cambiar el filtro vuelve a la primera página', () => {
      component.onPage({ pageIndex: 2, pageSize: 5, length: 30 });
      srvPaciente.cambiarPagina.mockClear();

      component.onFilterChange();

      expect(component.pageIndex()).toBe(0);
      expect(srvPaciente.cambiarPagina).toHaveBeenCalledWith(0, 5);
    });
  });

  describe('ver detalle', () => {
    it('onInfo() abre el formulario en modo solo lectura con los datos de la fila', () => {
      srvPaciente.pacientes.value.set({ data: [paciente] });
      TestBed.tick();

      component.onInfo(1);

      expect(dialogOpen).toHaveBeenCalledWith(
        FrmPaciente,
        expect.objectContaining({ data: { title: 'Detalle del Paciente', data: paciente, info: true } }),
      );
      expect(srvPaciente.guardar).not.toHaveBeenCalled();
    });
  });

  describe('eliminar', () => {
    it('onDelete() pide confirmación, elimina y refresca el listado', () => {
      srvPaciente.eliminar.mockReturnValue(of({}));
      srvPaciente.filtrar.mockClear();
      cerrarDialogoCon(true);

      component.onDelete(1);

      expect(dialogOpen).toHaveBeenNthCalledWith(
        1,
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ textoAceptar: ' Sí ', textoCancelar: ' No ' }) }),
      );
      expect(srvPaciente.eliminar).toHaveBeenCalledWith(1);
      expect(srvPaciente.filtrar).toHaveBeenCalled();
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'check', texto: 'Paciente eliminado' }) }),
      );
    });

    it('onDelete() no elimina si el usuario no confirma', () => {
      cerrarDialogoCon('');

      component.onDelete(1);

      expect(srvPaciente.eliminar).not.toHaveBeenCalled();
    });

    it('muestra el mensaje del API cuando el paciente tiene citas (409)', () => {
      srvPaciente.eliminar.mockReturnValue(
        throwError(() => ({ status: 409, error: { error: 'No se puede eliminar el paciente porque tiene citas programadas.' } })),
      );
      cerrarDialogoCon(true);

      component.onDelete(1);

      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({
          data: expect.objectContaining({ icono: 'error', texto: 'No se puede eliminar el paciente porque tiene citas programadas.' }),
        }),
      );
    });

    it('si se elimina el último paciente de una página vuelve a la anterior', () => {
      component.onPage({ pageIndex: 1, pageSize: 5, length: 6 });
      srvPaciente.pacientes.value.set({ data: [paciente] });
      TestBed.tick();
      srvPaciente.eliminar.mockReturnValue(of({}));
      cerrarDialogoCon(true);

      component.onDelete(1);

      expect(component.pageIndex()).toBe(0);
      expect(srvPaciente.cambiarPagina).toHaveBeenLastCalledWith(0, 5);
    });
  });

  describe('resetear contraseña', () => {
    it('abre el diálogo con el nombre y resetea con la contraseña temporal', () => {
      srvUsuario.resetearPassword.mockReturnValue(of({}));
      cerrarDialogoCon('Temporal1');

      component.onResetPassw({ ...paciente, usuario_id: 7 });

      expect(dialogOpen).toHaveBeenCalledWith(
        FrmResetPassword,
        expect.objectContaining({ data: { nombre: 'Ana Paciente' } }),
      );
      expect(srvUsuario.resetearPassword).toHaveBeenCalledWith(7, 'Temporal1');
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'check', texto: 'Contraseña reseteada' }) }),
      );
    });

    it('no resetea si se cancela el diálogo', () => {
      cerrarDialogoCon(false);

      component.onResetPassw({ ...paciente, usuario_id: 7 });

      expect(srvUsuario.resetearPassword).not.toHaveBeenCalled();
    });

    it('avisa cuando no se puede resetear', () => {
      srvUsuario.resetearPassword.mockReturnValue(throwError(() => ({ status: 500 })));
      cerrarDialogoCon('Temporal1');

      component.onResetPassw({ ...paciente, usuario_id: 7 });

      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'error', texto: 'No se pudo resetear la contraseña' }) }),
      );
    });
  });

  describe('imprimir', () => {
    it('onPrint() envía las columnas y las filas de la tabla al servicio de impresión', () => {
      srvPaciente.pacientes.value.set({
        data: [paciente, { id: 2, cedula: '501230456', nombre_completo: 'Sin Datos', fecha_nacimiento: '' }],
      });
      TestBed.tick();

      component.onPrint();

      expect(srvPrint.print).toHaveBeenCalledWith(
        ['Id', 'Cédula', 'Nombre', 'Fecha de nacimiento', 'Teléfono'],
        [
          ['1', '701230456', 'Ana Paciente', '1995-04-12', '8888-1234'],
          ['2', '501230456', 'Sin Datos', '', ''],
        ],
        'Catálogo de pacientes',
      );
    });

    it('el botón "Imprimir" llama a onPrint()', () => {
      const onPrint = vi.spyOn(component, 'onPrint');
      const botonImprimir = Array.from(
        fixture.nativeElement.querySelectorAll('mat-card-footer button') as NodeListOf<HTMLButtonElement>,
      ).find((b) => b.textContent?.includes('Imprimir'));

      botonImprimir?.click();

      expect(onPrint).toHaveBeenCalled();
    });
  });
});
