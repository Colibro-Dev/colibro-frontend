import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { obtenerPermisosPorRol } from '../../../../core/auth/role-permissions';


@Component({
  selector: 'app-site-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './site-header.html',
  styleUrl: './site-header.scss'
})
export class SiteHeader {

  private readonly tickSesion = signal(0);

readonly permisos = computed(() => {
  this.tickSesion();
  return obtenerPermisosPorRol();
});

refrescarPermisos(): void {
  this.tickSesion.update((n) => n + 1);
}

  readonly rol = signal<string>(this.leerRol());

  readonly esAdminGeneral = computed(() =>
    ['SUPER_ADMIN', 'SUPERADMIN', 'ROLE_SUPER_ADMIN', 'ADMIN_GENERAL'].includes(this.rol())
  );

  readonly esAdminBiblioteca = computed(() =>
    ['ADMINISTRADOR_BIBLIOTECA', 'ADMIN_BIBLIOTECA', 'ROLE_ADMINISTRADOR_BIBLIOTECA'].includes(this.rol())
  );

  readonly esFuncionario = computed(() =>
    ['FUNCIONARIO', 'ROLE_FUNCIONARIO'].includes(this.rol())
  );

  readonly puedeGestionarCatalogo = computed(
    () => this.esAdminGeneral() || this.esAdminBiblioteca() || this.esFuncionario()
  );

  readonly puedeOperarTransacciones = computed(
    () => this.esAdminGeneral() || this.esAdminBiblioteca() || this.esFuncionario()
  );

  readonly puedeAdministrarBibliotecas = computed(
    () => this.esAdminGeneral() || this.esAdminBiblioteca()
  );

  private leerRol(): string {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    const directo = localStorage.getItem('rol') || localStorage.getItem('role') || '';
    if (directo) return directo.trim().toUpperCase().replace(/\s+/g, '_');

    for (const clave of ['usuario', 'user', 'auth', 'session', 'colibro_user']) {
      const raw = localStorage.getItem(clave);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const r = parsed['rol'] ?? parsed['role'] ?? (parsed['usuario'] as Record<string, unknown> | undefined)?.['rol'];
        if (typeof r === 'string' && r.trim()) return r.trim().toUpperCase().replace(/\s+/g, '_');
      } catch {}
    }
    return '';
  }
}