import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { PacienteService } from '../../shared/services/paciente-service';
import { PacienteCreateInput, PacienteModel } from '../../shared/models/paciente-model';
import { FrmPaciente } from '../forms/frm-paciente/frm-paciente';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { FrmResetPassword } from '../forms/frm-reset-password/frm-reset-password';
import { UsuarioService } from '../../shared/services/usuario-service';
import { PrintService } from '../../shared/services/print.service';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { form, FormField } from '@angular/forms/signals';
type FilterForm = {
  nombre: string;
  cedula: string;
};
@Component({
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatTableModule, 
    MatDialogModule, MatExpansionModule, MatFormFieldModule, MatInputModule,
    MatPaginatorModule, FormField],
  selector: 'app-paciente-component',
  styleUrl: './paciente-component.css',
  templateUrl: './paciente-component.html',
})
export class PacienteComponent implements OnInit {
  buscarID = signal<number | null>(null);
  filtro : { nombre: string; cedula: string } = { nombre: '', cedula: '' };
  displayedColumns: string[] = [
    'id',
    'cedula',
    'nombre_completo',
    'fecha_nacimiento',
    'telefono',
    'botonera'
  ];
  dataSource = signal<PacienteModel[]>([]);
  srvPaciente = inject(PacienteService);
  private readonly srvPrint = inject(PrintService);
  private readonly srvUsuario = inject(UsuarioService);
  dialog = inject(MatDialog);
  panelFilterState = signal(false);
  pageIndex = signal(0);
  pageSize = 5;
  readonly pageSizeOptions = [5, 10, 20];
  readonly total = computed(() => this.srvPaciente.pacientes.value()?.pagination?.total ?? 0);

  objFilter = signal<FilterForm>({
    nombre : '',
    cedula : ''
  });

  frmFilter = form(this.objFilter, (s) => {
    s.nombre;
    s.cedula;
  });  


  constructor() {
    effect(() => {
      const respuesta = this.srvPaciente.pacientes.value();
      if (respuesta !== undefined) {
        this.dataSource.set(respuesta.data);
      }

    });

    effect(() => {
      const id = this.buscarID();
      const respuesta = this.srvPaciente.pacientePorId;

      if (id === null) {
        return;
      }

      if (respuesta.status() === 'resolved') {
        const paciente = respuesta.value()?.data;

        this.mostrarDialogo('Editar Paciente', paciente!, false, id);
      } else if (respuesta.status() === 'error') {
        console.error(`No se pudo buscar el paciente con ID ${id}:`, respuesta.error());
        alert('No se pudo cargar el paciente');
      }
    });
  }
  private resetearFiltro() {
    this.filtro = { nombre: '', cedula: '' };
    this.irAPagina(0);
    this.filtrarPacientes();
  }
  private irAPagina(pageIndex: number) {
    this.pageIndex.set(pageIndex);
    this.srvPaciente.cambiarPagina(pageIndex * this.pageSize, this.pageSize);
  }
  private filtrarPacientes() {
    this.srvPaciente.filtrar(this.filtro);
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
  private mensajeError(error: any, mensaje: string): string {
    const cuerpo = error?.error;
    if (typeof cuerpo?.error === 'string') {
      return cuerpo.error;
    }
    const errores = cuerpo?.errors ? Object.values(cuerpo.errors) : [];
    return errores.length > 0 ? String(errores[0]) : mensaje;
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

  public mostrarDialogo(titulo: string, datos?: PacienteModel, info?: boolean, id?: number) {
    const dialogRef = this.dialog.open<FrmPaciente, unknown, PacienteCreateInput | false | undefined>(FrmPaciente, {
      width: '50vw',
      maxWidth: '35rem',
      data: {
        title: titulo,
        data: datos,
        info: info
      },
      disableClose : true
    });
    dialogRef.afterClosed().subscribe((pacienteCreado) => {
      if (pacienteCreado === undefined || pacienteCreado === false) {
        return;
      }

      this.srvPaciente.guardar(pacienteCreado, id).subscribe({
        complete: () => {
          this.resetearFiltro();
          this.alertar('check', id === undefined ? 'Datos creados' : 'Datos actualizados', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo guardar el paciente'), ' Aceptar ');
        },
      });
    });
  }

  onCreate() {
    this.buscarID.set(null);

    this.mostrarDialogo('Nuevo Paciente');
  }
  onEdit(id: number) {
    if (this.buscarID() === id) {
      this.srvPaciente.pacientePorId.reload();
    }
    this.buscarID.set(id);

    this.srvPaciente.buscarPorId(id);
  }
  onInfo(id: number) {
    const paciente = this.dataSource().find((fila) => fila.id === id);
    if (paciente !== undefined) {
      this.mostrarDialogo('Detalle del Paciente', paciente, true);
    }
  }
  onDelete(id: number) {
    this.confirmar('¿Desea eliminar el paciente y su usuario? Esta acción no se puede deshacer.', () => {
      this.srvPaciente.eliminar(id).subscribe({
        complete: () => {
          if (this.dataSource().length === 1 && this.pageIndex() > 0) {
            this.irAPagina(this.pageIndex() - 1);
          }
          this.filtrarPacientes();
          this.alertar('check', 'Paciente eliminado', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo eliminar el paciente'), ' Aceptar ');
        },
      });
    });
  }
  onResetPassw(paciente: PacienteModel) {
    const dialogRef = this.dialog.open<FrmResetPassword, unknown, string | false | undefined>(FrmResetPassword, {
      width: '30vw',
      maxWidth: '25rem',
      data: { nombre: paciente.nombre_completo },
      disableClose : true
    });
    dialogRef.afterClosed().subscribe((nueva) => {
      if (nueva === undefined || nueva === false) {
        return;
      }

      this.srvUsuario.resetearPassword(Number(paciente.usuario_id), nueva).subscribe({
        complete: () => {
          this.alertar('check', 'Contraseña reseteada', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo resetear la contraseña'), ' Aceptar ');
        },
      });
    });
  }
  onPrint(): void {
    const columnas = ['Id', 'Cédula', 'Nombre', 'Fecha de nacimiento', 'Teléfono'];
    const filas = this.dataSource().map((fila) => [
      fila.id?.toString() ?? '',
      fila.cedula,
      fila.nombre_completo,
      fila.fecha_nacimiento ?? '',
      fila.telefono ?? ''
    ]);
    this.srvPrint.print(columnas, filas, 'Catálogo de pacientes');
  }
  onFilterClose() {
    this.resetearFiltro();
    this.panelFilterState.set(false);
  }
  toggleFilterPanel(): void {
    this.panelFilterState.update((isOpen) => !isOpen);
  }

  onFilterChange() {
    this.filtro.nombre = this.objFilter().nombre;
    this.filtro.cedula = this.objFilter().cedula;
    this.irAPagina(0);
    this.filtrarPacientes();
  }
  onPage(event: PageEvent) {
    this.pageSize = event.pageSize;
    this.irAPagina(event.pageIndex);
  }

  ngOnInit(): void {
    this.resetearFiltro();
  }
}
