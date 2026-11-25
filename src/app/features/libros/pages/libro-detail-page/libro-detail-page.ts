import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LibroService } from '../../../../core/services/libro.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { CatalogoItem, Libro } from '../../../../core/models/libro.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-libro-detail-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './libro-detail-page.html',
  styleUrl: './libro-detail-page.scss'
})
export class LibroDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly libroService = inject(LibroService);
  private readonly bibliotecaService = inject(BibliotecaService);

  libro = signal<Libro | null>(null);
  bibliotecas = signal<Biblioteca[]>([]);
  categorias = signal<CatalogoItem[]>([]);
  clasificaciones = signal<CatalogoItem[]>([]);

  cargando = signal<boolean>(false);
  error = signal<string | null>(null);

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = Number(idParam);

    if (!idParam || Number.isNaN(id)) {
      this.error.set('El identificador del libro no es válido.');
      return;
    }

    this.cargarDatosComplementarios();
    this.cargarLibro(id);
  }

  cargarLibro(id: number): void {
    this.cargando.set(true);
    this.error.set(null);

    this.libroService.obtenerLibroPorId(id).subscribe({
      next: (data) => {
        this.libro.set(data);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se encontró el libro solicitado o ocurrió un error al consultarlo.');
        this.cargando.set(false);
      }
    });
  }

  private cargarDatosComplementarios(): void {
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

  estaDisponible(libro: Libro): boolean {
    return (libro.stock ?? 0) > 0 && (libro.estado || 'DISPONIBLE').toUpperCase() !== 'AGOTADO';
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
}