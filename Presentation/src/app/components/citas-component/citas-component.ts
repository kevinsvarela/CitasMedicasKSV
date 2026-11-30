import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { CitaService } from '../../shared/services/cita-service';
import { CitaCreateInput, CitaModel, ETIQUETAS_ESTADO, EstadoCita } from '../../shared/models/cita-model';
import { FrmCita } from '../forms/frm-cita/frm-cita';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { PrintService } from '../../shared/services/print.service';
import { AuthService } from '../../shared/services/auth.service';
import { Roles } from '../../shared/models/roles';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatExpansionModule } from '@angular/material/expansion';
import { form, FormField } from '@angular/forms/signals';
type FilterForm = {
  paciente: string;
  medico: string;
  estado: string;
  fecha_desde: string;
  fecha_hasta: string;
};
@Component({
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatTableModule, 
    MatDialogModule, MatExpansionModule, MatFormFieldModule, MatInputModule,
  FormField, MatPaginatorModule],
  selector: 'app-citas-component',
  styleUrl: './citas-component.css',
  templateUrl: './citas-component.html',
})
export class CitasComponent implements OnInit {
  buscarID = signal<number | null>(null);
  filtro : { paciente: string; medico: string; estado: string; fecha_desde: string; fecha_hasta: string } = { paciente: '', medico: '', estado: '', fecha_desde: '', fecha_hasta: '' };
  displayedColumns: string[] = [
    'id',
    'fecha_hora',
    'paciente',
    'medico',
    'especialidad',
    'estado',
    'motivo',
    'botonera'
  ];
  readonly estados: EstadoCita[] = ['Programada', 'Completada', 'Cancelada'];
  dataSource = signal<CitaModel[]>([]);
  srvCita = inject(CitaService);
  private readonly srvPrint = inject(PrintService);
  private readonly authService = inject(AuthService);
  dialog = inject(MatDialog);
  panelFilterState = signal(false);

  readonly opcionesPagina = [5, 10, 20];
  pageIndex = signal(0);
  pageSize = signal(5);
  totalCitas = computed(() => this.srvCita.citas.value()?.pagination?.total ?? 0);

  readonly rol = computed(() => Number(this.authService.userActualS().rol_id));
  readonly esAdmin = computed(() => this.rol() === Roles.Admin);
  readonly esMedico = computed(() => this.rol() === Roles.Medico);
  readonly esPaciente = computed(() => this.rol() === Roles.Paciente);
  readonly puedeCrear = computed(() => this.esAdmin());

  objFilter = signal<FilterForm>({
    paciente : '',
    medico : '',
    estado : '',
    fecha_desde : '',
    fecha_hasta : ''
  });

  frmFilter = form(this.objFilter, (s) => {
    s.paciente;
    s.medico;
    s.estado;
    s.fecha_desde;
    s.fecha_hasta;
  });  


  constructor() {
    effect(() => {
      const respuesta = this.srvCita.citas.value();
      if (respuesta !== undefined) {
        this.dataSource.set(respuesta.data);
      }

    });

    effect(() => {
      const id = this.buscarID();
      const respuesta = this.srvCita.citaPorId;

      if (id === null) {
        return;
      }

      if (respuesta.status() === 'resolved') {
        const cita = respuesta.value()?.data;

        this.mostrarDialogo('Editar Cita', cita!, false, id);
      } else if (respuesta.status() === 'error') {
        console.error(`No se pudo buscar la cita con ID ${id}:`, respuesta.error());
        alert('No se pudo cargar la cita');
      }
    });
  }
  private resetearFiltro() {
    this.filtro = { paciente: '', medico: '', estado: '', fecha_desde: '', fecha_hasta: '' };
    this.filtrarCitas();
  }
  private filtrarCitas() {
    this.pageIndex.set(0);
    this.srvCita.filtrar(this.filtro);
  }
  onPage(evento: PageEvent) {
    this.pageIndex.set(evento.pageIndex);
    this.pageSize.set(evento.pageSize);
    this.srvCita.paginar(evento.pageIndex * evento.pageSize, evento.pageSize);
  }
  private alertar(icono: string, mensaje: string, textoAceptar: string) {
    this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '20rem',
      data: {
        icono: icono,
        texto: mensaje,
        textoAceptar: textoAceptar
      }
    });
  }
  private confirmar(mensaje: string, accion: () => void) {
    const dialogRef = this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '20rem',
      data: {
        icono: 'help',
        texto: mensaje,
        textoAceptar: ' Sí ',
        textoCancelar: ' No '
      }
    });
    dialogRef.afterClosed().subscribe((aceptado) => {
      if (aceptado === true) {
        accion();
      }
    });
  }
  private marcarCancelada(id: number) {
    this.dataSource.update((citas) =>
      citas.map((cita) => cita.id === id ? { ...cita, estado: 'Cancelada' as EstadoCita } : cita)
    );
  }
  private mensajeError(error: any, mensaje: string): string {
    const cuerpo = error?.error;
    if (typeof cuerpo?.error === 'string') {
      return cuerpo.error;
    }
    const errores = cuerpo?.errors ? Object.values(cuerpo.errors) : [];
    return errores.length > 0 ? String(errores[0]) : mensaje;
  }

  puedeEditar(cita: CitaModel): boolean {
    return cita.estado === 'Programada' && this.esAdmin();
  }
  puedeCancelar(cita: CitaModel): boolean {
    return cita.estado === 'Programada' && (this.esAdmin() || this.esPaciente());
  }
  etiqueta(estado?: EstadoCita): string {
    return estado ? ETIQUETAS_ESTADO[estado] : '';
  }
  puedeMarcarAtendida(cita: CitaModel): boolean {
    return cita.estado === 'Programada'
      && (this.esAdmin() || this.esMedico())
      && new Date(cita.fecha_hora.replace(' ', 'T')) <= new Date();
  }
  puedeEliminar(cita: CitaModel): boolean {
    return cita.estado === 'Cancelada' && this.esAdmin();
  }

  public mostrarDialogo(titulo: string, datos?: CitaModel, info?: boolean, id?: number) {
    const dialogRef = this.dialog.open<FrmCita, unknown, CitaCreateInput | false | undefined>(FrmCita, {
      width: '50vw',
      maxWidth: '35rem',
      data: {
        title: titulo,
        data: datos,
        info: info
      },
      disableClose : true
    });
    dialogRef.afterClosed().subscribe((citaCreada) => {
      if (citaCreada === undefined || citaCreada === false) {
        return;
      }

      this.srvCita.guardar(citaCreada, id).subscribe({
        complete: () => {
          this.resetearFiltro();
          this.alertar('check', id === undefined ? 'Cita agendada' : 'Cita actualizada', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo guardar la cita'), ' Aceptar ');
        },
      });
    });
  }

  onCreate() {
    this.buscarID.set(null);

    this.mostrarDialogo('Nueva Cita');
  }
  onEdit(id: number) {
    if (this.buscarID() === id) {
      this.srvCita.citaPorId.reload();
    }
    this.buscarID.set(id);

    this.srvCita.buscarPorId(id);
  }
  onInfo(id: number) {
    const cita = this.dataSource().find((fila) => fila.id === id);
    if (cita !== undefined) {
      this.mostrarDialogo('Detalle de la Cita', cita, true);
    }
  }
  onCancel(id: number) {
    this.confirmar('¿Desea cancelar la cita?', () => {
      this.srvCita.cancelar(id).subscribe({
        complete: () => {
          this.marcarCancelada(id);
          this.alertar('check', 'Cita cancelada', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo cancelar la cita'), ' Aceptar ');
        },
      });
    });
  }
  onMarcarAtendida(id: number) {
    this.confirmar('¿Desea marcar la cita como atendida?', () => {
      this.srvCita.cambiarEstado(id, 'Completada').subscribe({
        complete: () => {
          this.filtrarCitas();
          this.alertar('check', 'Cita marcada como atendida', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo cambiar el estado de la cita'), ' Aceptar ');
        },
      });
    });
  }
  onDelete(id: number) {
    this.confirmar('¿Desea eliminar la cita? Esta acción no se puede deshacer.', () => {
      this.srvCita.eliminar(id).subscribe({
        complete: () => {
          this.filtrarCitas();
          this.alertar('check', 'Cita eliminada', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo eliminar la cita'), ' Aceptar ');
        },
      });
    });
  }
  onPrint(): void {
    const columnas = ['Id', 'Fecha y hora', 'Paciente', 'Médico', 'Estado', 'Motivo'];
    const filas = this.dataSource().map((fila) => [
      fila.id?.toString() ?? '',
      fila.fecha_hora,
      fila.paciente ?? '',
      fila.medico ?? '',
      this.etiqueta(fila.estado),
      fila.motivo ?? ''
    ]);
    this.srvPrint.print(columnas, filas, 'Listado de citas');
  }
  onFilterClose() {
    this.resetearFiltro();
    this.panelFilterState.set(false);
  }
  toggleFilterPanel(): void {
    this.panelFilterState.update((isOpen) => !isOpen);
  }

  onFilterChange() {
    this.filtro.paciente = this.objFilter().paciente;
    this.filtro.medico = this.objFilter().medico;
    this.filtro.estado = this.objFilter().estado;
    this.filtro.fecha_desde = this.objFilter().fecha_desde;
    this.filtro.fecha_hasta = this.objFilter().fecha_hasta;
    this.filtrarCitas();
  }

  ngOnInit(): void {
    this.resetearFiltro();
  }
}
