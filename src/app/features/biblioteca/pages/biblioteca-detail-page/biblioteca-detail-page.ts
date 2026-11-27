import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-biblioteca-detail-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './biblioteca-detail-page.html',
  styleUrl: './biblioteca-detail-page.scss'
})
export class BibliotecaDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly bibliotecaService = inject(BibliotecaService);

  biblioteca = signal<Biblioteca | null>(null);
  cargando = signal<boolean>(false);
  error = signal<string | null>(null);

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = Number(idParam);

    if (!idParam || Number.isNaN(id)) {
      this.error.set('El identificador de la biblioteca no es válido.');
      return;
    }

    this.cargarBiblioteca(id);
  }

  cargarBiblioteca(id: number): void {
    this.cargando.set(true);
    this.error.set(null);

    this.bibliotecaService.obtenerPorId(id).subscribe({
      next: (data) => {
        this.biblioteca.set(data);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se encontró la biblioteca solicitada o ocurrió un error al consultarla.');
        this.cargando.set(false);
      }
    });
  }

  verCatalogoBiblioteca(): void {
    const bib = this.biblioteca();
    if (!bib) {
      this.router.navigate(['/libros']);
      return;
    }

    const raw = bib as unknown as Record<string, unknown>;
    const id = bib.idBiblioteca ?? raw['id'] ?? raw['id_biblioteca'];

    if (id != null && !Number.isNaN(Number(id)) && Number(id) > 0) {
      this.router.navigate(['/libros'], {
        queryParams: { biblioteca: String(Number(id)) }
      });
    } else if (bib.nombre?.trim()) {
      this.router.navigate(['/libros'], {
        queryParams: { nombreBiblioteca: bib.nombre.trim() }
      });
    } else {
      this.router.navigate(['/libros']);
    }
  }
}