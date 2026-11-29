import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../shared/services/auth.service';
import { CitaService } from '../../shared/services/cita-service';
import { Roles } from '../../shared/models/roles';

@Component({
  imports: [RouterLink, MatCardModule, MatIconModule],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly srvCita = inject(CitaService);

  readonly usuario = this.authService.userActualS;
  readonly rol = computed(() => Number(this.usuario().rol_id));
  readonly nombreRol = computed(() =>
    this.rol() === Roles.Admin ? 'Administrador' : this.rol() === Roles.Medico ? 'Médico' : 'Paciente'
  );

  readonly resumen = [
    { clave: 'hoy', titulo: 'Citas de hoy', icono: 'today', color: 'bg-blue-800' },
    { clave: 'Programada', titulo: 'Programadas', icono: 'event', color: 'bg-green-700' },
    { clave: 'Completada', titulo: 'Atendidas', icono: 'task_alt', color: 'bg-yellow-700' },
    { clave: 'Cancelada', titulo: 'Canceladas', icono: 'event_busy', color: 'bg-cyan-700' },
  ];
  totales = signal<Record<string, number>>({});

  readonly accesos = computed(() => [
    { titulo: 'Citas', descripcion: 'Ver, agendar y cancelar citas', icono: 'calendar_month', color: 'bg-blue-800', ruta: '/cita', roles: [Roles.Admin, Roles.Medico, Roles.Paciente] },
    { titulo: 'Pacientes', descripcion: 'Gestionar el catálogo de pacientes', icono: 'person', color: 'bg-green-700', ruta: '/paciente', roles: [Roles.Admin] },
    { titulo: 'Médicos', descripcion: 'Consultar el catálogo de médicos', icono: 'group', color: 'bg-cyan-700', ruta: '/medico', roles: [Roles.Admin, Roles.Medico] },
  ].filter((acceso) => acceso.roles.includes(this.rol())));

  ngOnInit(): void {
    const hoy = new Date().toLocaleDateString('en-CA');
    for (const item of this.resumen) {
      const parametros: Record<string, string> = item.clave === 'hoy' ? { fecha_desde: hoy, fecha_hasta: hoy } : { estado: item.clave };
      this.srvCita.contar(parametros).subscribe((total) => {
        this.totales.update((totales) => ({ ...totales, [item.clave]: total }));
      });
    }
  }
}
