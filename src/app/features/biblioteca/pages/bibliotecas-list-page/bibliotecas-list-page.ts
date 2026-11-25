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

  ciudadesDisponibles = computed(() => {
    const ciudades = this.bibliotecas()
      .map(b => b.ciudad?.trim())
      .filter((c): c is string => Boolean(c));
    return Array.from(new Set(ciudades)).sort();
  });

  bibliotecasFiltradas = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const ciudad = this.ciudadSeleccionada().trim().toLowerCase();

    return this.bibliotecas().filter(bib => {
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
        this.error.set('No se pudieron cargar las bibliotecas. Verifica que el backend esté activo en http://localhost:8080.');
        this.cargando.set(false);
      }
    });
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.ciudadSeleccionada.set('');
  }
}