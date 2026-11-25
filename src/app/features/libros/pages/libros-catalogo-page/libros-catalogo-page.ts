import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LibroService } from '../../../../core/services/libro.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { CatalogoItem, Libro } from '../../../../core/models/libro.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-libros-catalogo-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './libros-catalogo-page.html',
  styleUrl: './libros-catalogo-page.scss'
})
export class LibrosCatalogoPage implements OnInit {
  private readonly libroService = inject(LibroService);
  private readonly bibliotecaService = inject(BibliotecaService);
  private readonly route = inject(ActivatedRoute);

  libros = signal<Libro[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  categorias = signal<CatalogoItem[]>([]);
  clasificaciones = signal<CatalogoItem[]>([]);

  cargando = signal<boolean>(false);
  error = signal<string | null>(null);

  busqueda = signal<string>('');
  bibliotecaIdFiltro = signal<string>('');
  categoriaIdFiltro = signal<string>('');
  clasificacionIdFiltro = signal<string>('');

  librosFiltrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const bibId = this.bibliotecaIdFiltro();
    const catId = this.categoriaIdFiltro();
    const claId = this.clasificacionIdFiltro();

    return this.libros().filter(libro => {
      const matchBib = !bibId || String(libro.idBiblioteca) === bibId;
      const matchCat = !catId || String(libro.idCategoria) === catId;
      const matchCla = !claId || String(libro.idClasificacion) === claId;
      const matchTexto =
        !texto ||
        (libro.titulo || '').toLowerCase().includes(texto) ||
        (libro.autor || '').toLowerCase().includes(texto) ||
        (libro.isbn || '').toLowerCase().includes(texto);

      return matchBib && matchCat && matchCla && matchTexto;
    });
  });

  ngOnInit(): void {
    const queryBibId = this.route.snapshot.queryParamMap.get('bibliotecaId');
    if (queryBibId) {
      this.bibliotecaIdFiltro.set(queryBibId);
    }

    this.cargarCatalogo();
  }

  cargarCatalogo(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.libroService.listarLibros().subscribe({
      next: (data) => {
        this.libros.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar el catálogo de libros. Verifica que el backend esté activo en http://localhost:8080.');
        this.cargando.set(false);
      }
    });

    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => this.bibliotecas.set(data ?? []),
      error: () => {}
    });

    this.libroService.listarCategorias().subscribe({
      next: (data) => this.categorias.set(data ?? []),
      error: () => {}
    });

    this.libroService.listarClasificaciones().subscribe({
      next: (data) => this.clasificaciones.set(data ?? []),
      error: () => {}
    });
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.bibliotecaIdFiltro.set('');
    this.categoriaIdFiltro.set('');
    this.clasificacionIdFiltro.set('');
  }

  obtenerNombreBiblioteca(libro: Libro): string {
    if (libro.nombreBiblioteca) return libro.nombreBiblioteca;
    const encontrada = this.bibliotecas().find(b => b.idBiblioteca === libro.idBiblioteca);
    return encontrada?.nombre || `Biblioteca #${libro.idBiblioteca}`;
  }

  obtenerNombreCategoria(libro: Libro): string {
    if (libro.nombreCategoria) return libro.nombreCategoria;
    const encontrada = this.categorias().find(c => (c.id ?? c.idCategoria) === libro.idCategoria);
    return encontrada?.nombre || `Categoría #${libro.idCategoria}`;
  }

  obtenerNombreClasificacion(libro: Libro): string {
    if (libro.nombreClasificacion) return libro.nombreClasificacion;
    const encontrada = this.clasificaciones().find(c => (c.id ?? c.idClasificacion) === libro.idClasificacion);
    return encontrada?.nombre || `Clasificación #${libro.idClasificacion}`;
  }

  estaDisponible(libro: Libro): boolean {
    return (libro.stock ?? 0) > 0 && (libro.estado || 'DISPONIBLE').toUpperCase() !== 'AGOTADO';
  }
}