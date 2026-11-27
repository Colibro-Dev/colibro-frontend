import { Component, computed } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { obtenerPermisosPorRol } from './core/auth/role-permissions';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  readonly puedeGestionarCatalogos = computed(() => {
    const p = obtenerPermisosPorRol();
    return Boolean(p.esAdminGeneral) || String(p.rol ?? '').toUpperCase() === 'ADMINISTRADOR_GENERAL';
  });
}