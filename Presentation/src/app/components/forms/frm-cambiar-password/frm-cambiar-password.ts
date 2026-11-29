import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { form, FormField, FormRoot, maxLength, minLength, required, validate } from '@angular/forms/signals';
import { CambioPasswordForm } from '../../../shared/models/interfaces';
import { UsuarioService } from '../../../shared/services/usuario-service';
import { DialogoGeneral } from '../dialogo-general/dialogo-general';

@Component({
  imports: [
    MatCardModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule,
    FormRoot, FormField
],
  selector: 'app-frm-cambiar-password',
  styleUrl: './frm-cambiar-password.css',
  templateUrl: './frm-cambiar-password.html',
})
export class FrmCambiarPassword {
  private readonly srvUsuario = inject(UsuarioService);
  private readonly router = inject(Router);
  dialog = inject(MatDialog);

  objCambio = signal<CambioPasswordForm>({
    actual: '',
    nueva: '',
    confirmacion: ''
  });

  frmCambio = form(this.objCambio, (s) => {
    required(s.actual, {message: 'La contraseña actual es requerida'});

    required(s.nueva, {message: 'La nueva contraseña es requerida'});
    minLength(s.nueva, 8, {message: 'La nueva contraseña debe tener al menos 8 caracteres'});
    maxLength(s.nueva, 64, {message: 'La nueva contraseña no puede tener más de 64 caracteres'});
    validate(s.nueva, ({ value, valueOf }) =>
      value() !== '' && value() === valueOf(s.actual)
        ? { kind: 'igual', message: 'La nueva contraseña debe ser distinta de la actual' }
        : null
    );

    required(s.confirmacion, {message: 'La confirmación es requerida'});
    validate(s.confirmacion, ({ value, valueOf }) =>
      value() !== valueOf(s.nueva)
        ? { kind: 'distinta', message: 'La confirmación no coincide con la nueva contraseña' }
        : null
    );
  }, {
    submission: {
      action: async () => {
        this.guardar();
      }
    }
  });

  private alertar(icono: string, mensaje: string, textoAceptar: string) {
    return this.dialog.open(DialogoGeneral, {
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

  guardar() {
    this.srvUsuario.cambiarPassword(this.objCambio()).subscribe({
      complete: () => {
        this.alertar('check', 'Contraseña actualizada', ' Aceptar ');
        this.router.navigate(['/home']);
      },
      error: (error) => {
        this.alertar('error', this.mensajeError(error, 'No se pudo cambiar la contraseña'), ' Aceptar ');
      },
    });
  }
  onCancel() {
    this.router.navigate(['/home']);
  }
}
