import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-bibliotecas-list-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './bibliotecas-list-page.html',
  styleUrl: './bibliotecas-list-page.scss'
})
export class BibliotecasListPage implements OnInit {
  private readonly bibliotecaService = inject(BibliotecaService);

  bibliotecas = signal<Biblioteca[]>([]);
  cargando = signal<boolean>(false);
  error = signal<string | null>(null);
  busqueda = signal<string>('');
  ciudadSeleccionada = signal<string>('');

  readonly esSuperAdmin = computed(() => {
    const rol = this.obtenerRolActual();
    return rol === 'SUPER_ADMIN' || rol === 'SUPERADMIN' || rol === 'ROLE_SUPER_ADMIN';
  });

  // Base visible según rol: solo SUPER_ADMIN ve bibliotecas INACTIVO/INACTIVA
  bibliotecasVisibles = computed(() => {
    const lista = this.bibliotecas();
    if (this.esSuperAdmin()) {
      return lista;
    }
    return lista.filter((bib) => {
      const estado = (bib.estado || 'ACTIVO').trim().toUpperCase();
      return estado !== 'INACTIVO' && estado !== 'INACTIVA';
    });
  });

  ciudadesDisponibles = computed(() => {
    const ciudades = this.bibliotecasVisibles()
      .map((b) => b.ciudad?.trim())
      .filter((c): c is string => Boolean(c));
    return Array.from(new Set(ciudades)).sort();
  });

  bibliotecasFiltradas = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const ciudad = this.ciudadSeleccionada().trim().toLowerCase();

    return this.bibliotecasVisibles().filter((bib) => {
      const coincideCiudad = !ciudad || (bib.ciudad || '').toLowerCase() === ciudad;
      const coincideTexto =
        !texto ||
        (bib.nombre || '').toLowerCase().includes(texto) ||
        (bib.direccion || '').toLowerCase().includes(texto);
      return coincideCiudad && coincideTexto;
    });
  });

  ngOnInit(): void {
    this.cargarBibliotecas();
  }

  cargarBibliotecas(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => {
        this.bibliotecas.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(
          'No se pudieron cargar las bibliotecas. Verifica que el backend esté activo en http://localhost:8080.'
        );
        this.cargando.set(false);
      }
    });
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.ciudadSeleccionada.set('');
  }

  private obtenerRolActual(): string {
    if (typeof window === 'undefined' || !window.localStorage) {
      return '';
    }

    const rolDirecto =
      localStorage.getItem('rol') ||
      localStorage.getItem('role') ||
      localStorage.getItem('userRole');
    if (rolDirecto) {
      return rolDirecto.trim().toUpperCase();
    }

    const clavesSesion = ['usuario', 'user', 'auth', 'session', 'colibro_user'];
    for (const clave of clavesSesion) {
      const raw = localStorage.getItem(clave);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const rolObj =
          parsed['rol'] ??
          parsed['role'] ??
          (parsed['usuario'] as Record<string, unknown> | undefined)?.['rol'];
        if (typeof rolObj === 'string' && rolObj.trim()) {
          return rolObj.trim().toUpperCase();
        }
      } catch {
        // Ignorar si no es JSON válido
      }
    }

    return '';
  }
}