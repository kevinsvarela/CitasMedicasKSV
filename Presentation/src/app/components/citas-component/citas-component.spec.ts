import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CitasComponent } from './citas-component';
import { CitaService } from '../../shared/services/cita-service';
import { PrintService } from '../../shared/services/print.service';
import { AuthService } from '../../shared/services/auth.service';
import { User } from '../../shared/models/user-model';
import { Roles } from '../../shared/models/roles';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { FrmCita } from '../forms/frm-cita/frm-cita';
import { CitaCreateInput, CitaModel } from '../../shared/models/cita-model';

function crearCitaServiceFalso() {
  return {
    citas: {
      value: signal<{ data: CitaModel[]; pagination?: { offset: number; limit: number; total: number } } | undefined>(undefined),
      isLoading: signal(false),
      status: signal('idle'),
      error: signal<unknown>(undefined),
    },
    citaPorId: {
      value: signal<{ data: CitaModel | null } | undefined>(undefined),
      isLoading: signal(false),
      status: signal('idle'),
      error: signal<unknown>(undefined),
    },
    filtrar: vi.fn(),
    paginar: vi.fn(),
    buscarPorId: vi.fn(),
    guardar: vi.fn(),
    cancelar: vi.fn(),
    cambiarEstado: vi.fn(),
    eliminar: vi.fn(),
  };
}

describe('CitasComponent', () => {
  let component: CitasComponent;
  let fixture: ComponentFixture<CitasComponent>;
  let srvCita: ReturnType<typeof crearCitaServiceFalso>;
  let srvPrint: { print: ReturnType<typeof vi.fn> };
  let dialogOpen: ReturnType<typeof vi.fn>;
  const usuario = signal(new User({ id: '1', username: 'admin', rol_id: Roles.Admin }));

  const cita: CitaModel = {
    id: 1,
    paciente_id: 3,
    paciente: 'Ana Paciente',
    medico_id: 2,
    medico: 'Luis Médico',
    especialidad: 'Cardiología',
    fecha_hora: '2999-12-01 09:00:00',
    estado: 'Programada',
    motivo: 'Control',
  };
  const citaPasada: CitaModel = { ...cita, id: 7, fecha_hora: '2020-01-10 08:00:00' };
  const citaForm: CitaCreateInput = {
    paciente_id: 3,
    medico_id: 2,
    fecha_hora: '2999-12-01 09:00:00',
    motivo: 'Control',
  };
  const filtroVacio = { paciente: '', medico: '', estado: '', fecha_desde: '', fecha_hasta: '' };

  const cerrarDialogoCon = (resultado: unknown) =>
    dialogOpen.mockReturnValueOnce({ afterClosed: () => of(resultado) } as unknown as MatDialogRef<unknown>);

  const textoPagina = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const iconosFila = () =>
    Array.from(fixture.nativeElement.querySelectorAll('tbody tr:first-child button mat-icon') as NodeListOf<HTMLElement>)
      .map((icono) => icono.textContent?.trim());

  const crear = async (rol: number) => {
    usuario.set(new User({ id: '1', username: 'usuario', rol_id: rol }));
    fixture = TestBed.createComponent(CitasComponent);
    component = fixture.componentInstance;
    dialogOpen = vi
      .spyOn(component.dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(undefined) } as unknown as MatDialogRef<unknown>) as never;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    srvCita = crearCitaServiceFalso();
    srvPrint = { print: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CitasComponent],
      providers: [
        { provide: CitaService, useValue: srvCita },
        { provide: PrintService, useValue: srvPrint },
        { provide: AuthService, useValue: { userActualS: usuario } },
      ],
    }).compileComponents();

    await crear(Roles.Admin);
  });

  afterEach(() => vi.restoreAllMocks());

  it('se crea el componente', () => {
    expect(component).toBeTruthy();
  });

  describe('carga inicial y tabla', () => {
    it('ngOnInit solicita el listado con el filtro vacío', () => {
      expect(srvCita.filtrar).toHaveBeenCalledTimes(1);
      expect(srvCita.filtrar).toHaveBeenCalledWith(filtroVacio);
    });

    it('muestra en la tabla una fila por cita con sus datos', () => {
      srvCita.citas.value.set({ data: [cita, { ...cita, id: 2, paciente: 'Luis Paciente' }] });
      fixture.detectChanges();

      const filas = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(filas.length).toBe(2);
      expect(filas[0].textContent).toContain('2999-12-01 09:00:00');
      expect(filas[0].textContent).toContain('Ana Paciente');
      expect(filas[0].textContent).toContain('Luis Médico');
      expect(filas[0].textContent).toContain('Programada');
      expect(filas[1].textContent).toContain('Luis Paciente');
    });

    it('muestra el estado Completada como "Atendida"', () => {
      srvCita.citas.value.set({ data: [{ ...citaPasada, estado: 'Completada' }] });
      fixture.detectChanges();

      const fila = fixture.nativeElement.querySelector('tbody tr') as HTMLElement;
      expect(fila.textContent).toContain('Atendida');
      expect(fila.textContent).not.toContain('Completada');
    });

    it('muestra "Tabla vacía" mientras no hay respuesta del servicio', () => {
      expect(textoPagina()).toContain('Tabla vacía');

      srvCita.citas.value.set({ data: [] });
      fixture.detectChanges();
      expect(textoPagina()).not.toContain('Tabla vacía');
    });
  });

  describe('permisos por rol', () => {
    it('el Admin ve crear, editar y cancelar en una cita futura', () => {
      srvCita.citas.value.set({ data: [cita] });
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('th button')).not.toBeNull();
      expect(iconosFila()).toEqual(['info', 'edit', 'event_busy']);
    });

    it('marcar como atendida solo aparece cuando ya pasó la fecha y hora de la cita', () => {
      srvCita.citas.value.set({ data: [citaPasada] });
      fixture.detectChanges();

      expect(iconosFila()).toEqual(['info', 'edit', 'task_alt', 'event_busy']);
    });

    it('el Médico no crea, no edita, no cancela ni elimina, pero marca como atendida', async () => {
      fixture.destroy();
      await crear(Roles.Medico);
      srvCita.citas.value.set({ data: [citaPasada] });
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('th button')).toBeNull();
      expect(iconosFila()).toEqual(['info', 'task_alt']);
    });

    it.each([
      ['Completada', ['info']],
      ['Cancelada', ['info', 'delete']],
    ])('una cita %s no se puede modificar, cancelar ni marcar como atendida', (estado, iconos) => {
      srvCita.citas.value.set({ data: [{ ...citaPasada, estado: estado as CitaModel['estado'] }] });
      fixture.detectChanges();

      expect(iconosFila()).toEqual(iconos);
    });

    it('el Paciente solo cancela sus citas programadas, sin crear, editar, cambiar estado ni eliminar', async () => {
      fixture.destroy();
      await crear(Roles.Paciente);
      srvCita.citas.value.set({ data: [cita] });
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('th button')).toBeNull();
      expect(iconosFila()).toEqual(['info', 'event_busy']);
    });

    it('el Paciente no puede editar ni cancelar una cita que no está programada', async () => {
      fixture.destroy();
      await crear(Roles.Paciente);
      srvCita.citas.value.set({ data: [{ ...cita, estado: 'Completada' }] });
      fixture.detectChanges();

      expect(iconosFila()).toEqual(['info']);
    });
  });

  describe('ver detalle', () => {
    it('onInfo() abre el formulario en modo solo lectura con los datos de la fila', () => {
      srvCita.citas.value.set({ data: [cita] });
      TestBed.tick();

      component.onInfo(1);

      expect(dialogOpen).toHaveBeenCalledWith(
        FrmCita,
        expect.objectContaining({ data: { title: 'Detalle de la Cita', data: cita, info: true } }),
      );
      expect(srvCita.guardar).not.toHaveBeenCalled();
    });
  });

  describe('paginación', () => {
    it('muestra en el paginador el total de citas que entrega el servicio', () => {
      srvCita.citas.value.set({ data: [cita], pagination: { offset: 0, limit: 5, total: 12 } });
      fixture.detectChanges();

      expect(component.totalCitas()).toBe(12);
      expect(fixture.nativeElement.querySelector('mat-paginator')?.textContent).toContain('12');
    });

    it('onPage() pide al servicio la página seleccionada', () => {
      component.onPage({ pageIndex: 2, pageSize: 10, length: 30 });

      expect(component.pageIndex()).toBe(2);
      expect(component.pageSize()).toBe(10);
      expect(srvCita.paginar).toHaveBeenCalledWith(20, 10);
    });

    it('filtrar vuelve a la primera página', () => {
      component.onPage({ pageIndex: 2, pageSize: 10, length: 30 });

      component.onFilterChange();

      expect(component.pageIndex()).toBe(0);
    });
  });

  describe('panel de filtro', () => {
    it('onFilterChange() envía paciente, médico, estado y rango de fechas al servicio', () => {
      srvCita.filtrar.mockClear();
      component.objFilter.set({ paciente: 'Ana', medico: 'Luis', estado: 'Programada', fecha_desde: '2026-12-01', fecha_hasta: '2026-12-31' });

      component.onFilterChange();

      expect(srvCita.filtrar).toHaveBeenCalledWith({
        paciente: 'Ana', medico: 'Luis', estado: 'Programada', fecha_desde: '2026-12-01', fecha_hasta: '2026-12-31',
      });
    });

    it('onFilterClose() reinicia el filtro y cierra el panel', () => {
      component.panelFilterState.set(true);
      component.objFilter.set({ paciente: 'Ana', medico: '', estado: '', fecha_desde: '', fecha_hasta: '' });
      component.onFilterChange();
      srvCita.filtrar.mockClear();

      component.onFilterClose();

      expect(component.panelFilterState()).toBe(false);
      expect(component.filtro).toEqual(filtroVacio);
      expect(srvCita.filtrar).toHaveBeenCalledWith(filtroVacio);
    });
  });

  describe('crear y editar cita', () => {
    it('al aceptar el formulario guarda (POST, sin id), refresca y avisa "Cita agendada"', () => {
      srvCita.guardar.mockReturnValue(of({}));
      srvCita.filtrar.mockClear();
      cerrarDialogoCon(citaForm);

      component.onCreate();

      expect(srvCita.guardar).toHaveBeenCalledWith(citaForm, undefined);
      expect(srvCita.filtrar).toHaveBeenCalledWith(filtroVacio);
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ icono: 'check', texto: 'Cita agendada' }) }),
      );
    });

    it('muestra el mensaje del API cuando hay un choque de horario', () => {
      srvCita.guardar.mockReturnValue(
        throwError(() => ({ status: 409, error: { error: 'Error: El médico ya tiene una cita en ese horario.' } })),
      );
      cerrarDialogoCon(citaForm);

      component.onCreate();

      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({
          data: expect.objectContaining({ icono: 'error', texto: 'Error: El médico ya tiene una cita en ese horario.' }),
        }),
      );
    });

    it('cuando llega la cita abre el formulario "Editar Cita" y guarda con el id (PUT)', () => {
      srvCita.guardar.mockReturnValue(of({}));
      cerrarDialogoCon(citaForm);

      component.onEdit(1);
      srvCita.citaPorId.value.set({ data: cita });
      srvCita.citaPorId.status.set('resolved');
      TestBed.tick();

      expect(srvCita.buscarPorId).toHaveBeenCalledWith(1);
      expect(srvCita.guardar).toHaveBeenCalledWith(citaForm, 1);
    });
  });

  describe('cancelar, cambiar estado y eliminar', () => {
    it('onCancel() pide confirmación con dialogo-general antes de cancelar', () => {
      srvCita.cancelar.mockReturnValue(of({}));
      cerrarDialogoCon(true);

      component.onCancel(1);

      expect(dialogOpen).toHaveBeenNthCalledWith(
        1,
        DialogoGeneral,
        expect.objectContaining({
          data: expect.objectContaining({ texto: '¿Desea cancelar la cita?', textoAceptar: ' Sí ', textoCancelar: ' No ' }),
        }),
      );
      expect(srvCita.cancelar).toHaveBeenCalledWith(1);
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ texto: 'Cita cancelada' }) }),
      );
    });

    it('al confirmar, la fila pasa a Cancelada sin volver a consultar el listado', () => {
      srvCita.citas.value.set({ data: [cita, { ...cita, id: 2 }] });
      fixture.detectChanges();
      srvCita.cancelar.mockReturnValue(of({}));
      srvCita.filtrar.mockClear();
      cerrarDialogoCon(true);

      component.onCancel(1);
      fixture.detectChanges();

      const filas = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(component.dataSource().map((c) => c.estado)).toEqual(['Cancelada', 'Programada']);
      expect(filas[0].textContent).toContain('Cancelada');
      expect(iconosFila()).not.toContain('event_busy');
      expect(srvCita.filtrar).not.toHaveBeenCalled();
    });

    it.each([
      ['Paciente', Roles.Paciente],
      ['Admin', Roles.Admin],
    ])('el %s puede cancelar una cita programada', async (_, rol) => {
      fixture.destroy();
      await crear(rol);
      srvCita.citas.value.set({ data: [cita] });
      fixture.detectChanges();

      expect(iconosFila()).toContain('event_busy');
    });

    it('onCancel() no hace nada si el usuario no confirma', () => {
      srvCita.citas.value.set({ data: [cita] });
      fixture.detectChanges();
      cerrarDialogoCon('');

      component.onCancel(1);

      expect(srvCita.cancelar).not.toHaveBeenCalled();
      expect(component.dataSource()[0].estado).toBe('Programada');
    });

    it('si el API rechaza la cancelación la fila conserva su estado', () => {
      srvCita.citas.value.set({ data: [cita] });
      fixture.detectChanges();
      srvCita.cancelar.mockReturnValue(
        throwError(() => ({ status: 409, error: { error: 'Solo se pueden cancelar citas programadas.' } })),
      );
      cerrarDialogoCon(true);

      component.onCancel(1);

      expect(component.dataSource()[0].estado).toBe('Programada');
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ texto: 'Solo se pueden cancelar citas programadas.' }) }),
      );
    });

    it('onMarcarAtendida() pide confirmación y marca la cita como Completada', () => {
      srvCita.cambiarEstado.mockReturnValue(of({}));
      cerrarDialogoCon(true);

      component.onMarcarAtendida(7);

      expect(srvCita.cambiarEstado).toHaveBeenCalledWith(7, 'Completada');
      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ texto: 'Cita marcada como atendida' }) }),
      );
    });

    it('muestra el mensaje del API si la cita todavía no se puede marcar como atendida', () => {
      srvCita.cambiarEstado.mockReturnValue(
        throwError(() => ({ status: 409, error: { errors: { estado: 'La cita no se puede marcar como atendida antes de su fecha y hora.' } } })),
      );
      cerrarDialogoCon(true);

      component.onMarcarAtendida(1);

      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({
          data: expect.objectContaining({ texto: 'La cita no se puede marcar como atendida antes de su fecha y hora.' }),
        }),
      );
    });

    it('onDelete() pide confirmación y elimina la cita', () => {
      srvCita.eliminar.mockReturnValue(of({}));
      srvCita.filtrar.mockClear();
      cerrarDialogoCon(true);

      component.onDelete(1);

      expect(srvCita.eliminar).toHaveBeenCalledWith(1);
      expect(srvCita.filtrar).toHaveBeenCalled();
    });

    it('si el API rechaza la acción muestra su mensaje de error', () => {
      srvCita.eliminar.mockReturnValue(
        throwError(() => ({ status: 403, error: { error: 'No tiene permiso para realizar esta acción.' } })),
      );
      cerrarDialogoCon(true);

      component.onDelete(1);

      expect(dialogOpen).toHaveBeenLastCalledWith(
        DialogoGeneral,
        expect.objectContaining({ data: expect.objectContaining({ texto: 'No tiene permiso para realizar esta acción.' }) }),
      );
    });
  });

  describe('imprimir', () => {
    it('onPrint() envía las columnas y las filas de la tabla al servicio de impresión', () => {
      srvCita.citas.value.set({ data: [cita] });
      TestBed.tick();

      component.onPrint();

      expect(srvPrint.print).toHaveBeenCalledWith(
        ['Id', 'Fecha y hora', 'Paciente', 'Médico', 'Estado', 'Motivo'],
        [['1', '2999-12-01 09:00:00', 'Ana Paciente', 'Luis Médico', 'Programada', 'Control']],
        'Listado de citas',
      );
    });
  });
});
