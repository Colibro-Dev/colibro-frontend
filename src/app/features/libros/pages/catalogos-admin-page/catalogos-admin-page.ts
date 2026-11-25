import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LibroService } from '../../../../core/services/libro.service';
import { CatalogoItem } from '../../../../core/models/libro.model';

@Component({
  selector: 'app-catalogos-admin-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './catalogos-admin-page.html',
  styleUrl: './catalogos-admin-page.scss'
})
export class CatalogosAdminPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly libroService = inject(LibroService);

  categorias = signal<CatalogoItem[]>([]);
  clasificaciones = signal<CatalogoItem[]>([]);

  cargando = signal<boolean>(false);
  guardandoCategoria = signal<boolean>(false);
  guardandoClasificacion = signal<boolean>(false);

  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  categoriaForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    descripcion: ['']
  });

  clasificacionForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    descripcion: ['']
  });

  ngOnInit(): void {
    this.cargarCatalogos();
  }

  cargarCatalogos(): void {
    this.cargando.set(true);
    this.limpiarMensajes();

    this.libroService.listarCategorias().subscribe({
      next: (data) => {
        this.categorias.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.mensajeError.set('No se pudieron cargar las categorías.');
        this.cargando.set(false);
      }
    });

    this.libroService.listarClasificaciones().subscribe({
      next: (data) => this.clasificaciones.set(data ?? []),
      error: () => {
        this.mensajeError.set('No se pudieron cargar las clasificaciones.');
      }
    });
  }

  crearCategoria(): void {
    if (this.categoriaForm.invalid) {
      this.categoriaForm.markAllAsTouched();
      return;
    }

    this.guardandoCategoria.set(true);
    this.limpiarMensajes();

    const payload: CatalogoItem = this.categoriaForm.getRawValue();
    this.libroService.crearCategoria(payload).subscribe({
      next: () => {
        this.guardandoCategoria.set(false);
        this.categoriaForm.reset({ nombre: '', descripcion: '' });
        this.mensajeExito.set('Categoría creada correctamente.');
        this.cargarCatalogos();
      },
      error: (err) => {
        this.guardandoCategoria.set(false);
        const detalle = err?.error?.message || err?.error || 'Revisa si ya existe una categoría con ese nombre.';
        this.mensajeError.set(`No se pudo crear la categoría: ${detalle}`);
      }
    });
  }

  eliminarCategoria(item: CatalogoItem): void {
    const id = item.id ?? item.idCategoria;
    if (!id) return;

    const confirmado = window.confirm(`¿Deseas eliminar la categoría "${item.nombre}"?`);
    if (!confirmado) return;

    this.limpiarMensajes();
    this.libroService.eliminarCategoria(id).subscribe({
      next: () => {
        this.mensajeExito.set(`Categoría "${item.nombre}" eliminada.`);
        this.cargarCatalogos();
      },
      error: (err) => {
        const detalle =
          err?.error?.message ||
          err?.error ||
          'No puede eliminarse si tiene libros asociados.';
        this.mensajeError.set(`No se pudo eliminar la categoría: ${detalle}`);
      }
    });
  }

  crearClasificacion(): void {
    if (this.clasificacionForm.invalid) {
      this.clasificacionForm.markAllAsTouched();
      return;
    }

    this.guardandoClasificacion.set(true);
    this.limpiarMensajes();

    const payload: CatalogoItem = this.clasificacionForm.getRawValue();
    this.libroService.crearClasificacion(payload).subscribe({
      next: () => {
        this.guardandoClasificacion.set(false);
        this.clasificacionForm.reset({ nombre: '', descripcion: '' });
        this.mensajeExito.set('Clasificación creada correctamente.');
        this.cargarCatalogos();
      },
      error: (err) => {
        this.guardandoClasificacion.set(false);
        const detalle = err?.error?.message || err?.error || 'Revisa si ya existe una clasificación con ese nombre.';
        this.mensajeError.set(`No se pudo crear la clasificación: ${detalle}`);
      }
    });
  }

  eliminarClasificacion(item: CatalogoItem): void {
    const id = item.id ?? item.idClasificacion;
    if (!id) return;

    const confirmado = window.confirm(`¿Deseas eliminar la clasificación "${item.nombre}"?`);
    if (!confirmado) return;

    this.limpiarMensajes();
    this.libroService.eliminarClasificacion(id).subscribe({
      next: () => {
        this.mensajeExito.set(`Clasificación "${item.nombre}" eliminada.`);
        this.cargarCatalogos();
      },
      error: (err) => {
        const detalle =
          err?.error?.message ||
          err?.error ||
          'No puede eliminarse si tiene libros asociados.';
        this.mensajeError.set(`No se pudo eliminar la clasificación: ${detalle}`);
      }
    });
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }
}