import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { form, FormField } from '@angular/forms/signals';
import { AdministradorService } from '../../shared/services/administrador-service';
import { AdministradorCreateInput, AdministradorModel } from '../../shared/models/administrador-model';
import { AuthService } from '../../shared/services/auth.service';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { FrmAdministrador } from '../forms/frm-administrador/frm-administrador';
import { FrmResetPassword } from '../forms/frm-reset-password/frm-reset-password';
import { UsuarioService } from '../../shared/services/usuario-service';
type FilterForm = {
  nombre: string;
};
@Component({
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatTableModule,
    MatDialogModule, MatExpansionModule, MatFormFieldModule, MatInputModule,
    MatPaginatorModule, FormField],
  selector: 'app-admin-component',
  styleUrl: './admin-component.css',
  templateUrl: './admin-component.html',
})
export class AdminComponent implements OnInit {
  buscarID = signal<number | null>(null);
  filtro : { nombre: string } = { nombre: '' };
  displayedColumns: string[] = [
    'id',
    'nombre_completo',
    'username',
    'botonera'
  ];
  dataSource = signal<AdministradorModel[]>([]);
  srvAdministrador = inject(AdministradorService);
  private readonly authService = inject(AuthService);
  private readonly srvUsuario = inject(UsuarioService);
  dialog = inject(MatDialog);
  panelFilterState = signal(false);
  pageIndex = signal(0);
  pageSize = 5;
  readonly pageSizeOptions = [5, 10, 20];
  readonly total = computed(() => this.srvAdministrador.administradores.value()?.pagination?.total ?? 0);

  objFilter = signal<FilterForm>({
    nombre : ''
  });

  frmFilter = form(this.objFilter, (s) => {
    s.nombre;
  });

  constructor() {
    effect(() => {
      const respuesta = this.srvAdministrador.administradores.value();
      if (respuesta !== undefined) {
        this.dataSource.set(respuesta.data);
      }
    });

    effect(() => {
      const id = this.buscarID();
      const respuesta = this.srvAdministrador.administradorPorId;

      if (id === null) {
        return;
      }

      if (respuesta.status() === 'resolved') {
        const administrador = respuesta.value()?.data;

        this.mostrarDialogo('Editar Administrativo', administrador!, id);
      } else if (respuesta.status() === 'error') {
        this.alertar('error', 'No se pudo cargar el administrativo', ' Aceptar ');
      }
    });
  }
  private resetearFiltro() {
    this.filtro = { nombre: '' };
    this.irAPagina(0);
    this.filtrarAdministradores();
  }
  private filtrarAdministradores() {
    this.srvAdministrador.filtrar(this.filtro);
  }
  private irAPagina(pageIndex: number) {
    this.pageIndex.set(pageIndex);
    this.srvAdministrador.cambiarPagina(pageIndex * this.pageSize, this.pageSize);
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
  private mensajeError(error: any, mensaje: string): string {
    const cuerpo = error?.error;
    if (typeof cuerpo?.error === 'string') {
      return cuerpo.error;
    }
    const errores = cuerpo?.errors ? Object.values(cuerpo.errors) : [];
    return errores.length > 0 ? String(errores[0]) : mensaje;
  }

  esUsuarioActual(administrador: AdministradorModel): boolean {
    return String(administrador.usuario_id) === String(this.authService.userActualS().id);
  }

  public mostrarDialogo(titulo: string, datos?: AdministradorModel, id?: number) {
    const dialogRef = this.dialog.open<FrmAdministrador, unknown, AdministradorCreateInput | false | undefined>(FrmAdministrador, {
      width: '50vw',
      maxWidth: '35rem',
      data: {
        title: titulo,
        data: datos
      },
      disableClose : true
    });
    dialogRef.afterClosed().subscribe((administrador) => {
      if (administrador === undefined || administrador === false) {
        return;
      }

      this.srvAdministrador.guardar(administrador, id).subscribe({
        complete: () => {
          this.filtrarAdministradores();
          this.alertar('check', id === undefined ? 'Administrativo creado' : 'Administrativo actualizado', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo guardar el administrativo'), ' Aceptar ');
        },
      });
    });
  }

  onCreate() {
    this.buscarID.set(null);

    this.mostrarDialogo('Nuevo Administrativo');
  }
  onEdit(id: number) {
    if (this.buscarID() === id) {
      this.srvAdministrador.administradorPorId.reload();
    }
    this.buscarID.set(id);

    this.srvAdministrador.buscarPorId(id);
  }
  onDelete(id: number) {
    const dialogRef = this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '20rem',
      data: {
        icono: 'help',
        texto: '¿Desea eliminar el administrativo y su usuario? Esta acción no se puede deshacer.',
        textoAceptar: ' Sí ',
        textoCancelar: ' No '
      }
    });
    dialogRef.afterClosed().subscribe((aceptado) => {
      if (aceptado !== true) {
        return;
      }
      this.srvAdministrador.eliminar(id).subscribe({
        complete: () => {
          if (this.dataSource().length === 1 && this.pageIndex() > 0) {
            this.irAPagina(this.pageIndex() - 1);
          }
          this.filtrarAdministradores();
          this.alertar('check', 'Administrativo eliminado', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo eliminar el administrativo'), ' Aceptar ');
        },
      });
    });
  }
  onResetPassw(administrador: AdministradorModel) {
    const dialogRef = this.dialog.open<FrmResetPassword, unknown, string | false | undefined>(FrmResetPassword, {
      width: '30vw',
      maxWidth: '25rem',
      data: { nombre: administrador.nombre_completo },
      disableClose : true
    });
    dialogRef.afterClosed().subscribe((nueva) => {
      if (nueva === undefined || nueva === false) {
        return;
      }

      this.srvUsuario.resetearPassword(Number(administrador.usuario_id), nueva).subscribe({
        complete: () => {
          this.alertar('check', 'Contraseña reseteada', ' Aceptar ');
        },
        error: (error) => {
          this.alertar('error', this.mensajeError(error, 'No se pudo resetear la contraseña'), ' Aceptar ');
        },
      });
    });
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
    this.irAPagina(0);
    this.filtrarAdministradores();
  }
  onPage(event: PageEvent) {
    this.pageSize = event.pageSize;
    this.irAPagina(event.pageIndex);
  }

  ngOnInit(): void {
    this.resetearFiltro();
  }
}
