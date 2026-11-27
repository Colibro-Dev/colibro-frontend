import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CatalogoService } from '../../../../core/services/catalogo.service';
import { CatalogoItem } from '../../../../core/models/catalogo.model';
import { obtenerPermisosPorRol } from '../../../../core/auth/role-permissions';

@Component({
  selector: 'app-catalogos-admin-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './catalogos-admin-page.html',
  styleUrl: './catalogos-admin-page.scss'
})
export class CatalogosAdminPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly catalogoService = inject(CatalogoService);

  readonly permisos = computed(() => obtenerPermisosPorRol());
  readonly puedeGestionarCatalogos = computed(() => {
    const p = this.permisos();
    return p.esAdminGeneral || p.puedeGestionarLibros;
  });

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

    this.catalogoService.listarCategorias().subscribe({
      next: (cats) => {
        this.categorias.set(cats ?? []);
        this.catalogoService.listarClasificaciones().subscribe({
          next: (clas) => {
            this.clasificaciones.set(clas ?? []);
            this.cargando.set(false);
          },
          error: (err) => {
            this.cargando.set(false);
            this.mostrarError('No se pudieron cargar las clasificaciones.', err);
          }
        });
      },
      error: (err) => {
        this.cargando.set(false);
        this.mostrarError('No se pudieron cargar las categorías.', err);
      }
    });
  }

  crearCategoria(): void {
    if (!this.puedeGestionarCatalogos()) return;
    if (this.categoriaForm.invalid) {
      this.categoriaForm.markAllAsTouched();
      return;
    }

    this.guardandoCategoria.set(true);
    this.limpiarMensajes();

    const raw = this.categoriaForm.getRawValue();
    const payload: CatalogoItem = {
      nombre: raw.nombre.trim(),
      descripcion: raw.descripcion.trim() || undefined
    };

    this.catalogoService.crearCategoria(payload).subscribe({
      next: (creada) => {
        this.guardandoCategoria.set(false);
        this.categoriaForm.reset({ nombre: '', descripcion: '' });
        this.categorias.update((lista) => [...lista, creada ?? payload]);
        this.mostrarExito(`Categoría "${payload.nombre}" creada correctamente.`);
      },
      error: (err) => {
        this.guardandoCategoria.set(false);
        this.mostrarError(`No se pudo crear la categoría "${payload.nombre}".`, err);
      }
    });
  }

  eliminarCategoria(item: CatalogoItem): void {
    if (!this.puedeGestionarCatalogos()) return;
    const id = Number(item.id ?? item.idCategoria);
    if (!id) {
      this.mostrarError('No se encontró un ID válido para la categoría.');
      return;
    }

    this.limpiarMensajes();
    this.catalogoService.eliminarCategoria(id).subscribe({
      next: () => {
        this.categorias.update((lista) =>
          lista.filter((c) => Number(c.id ?? c.idCategoria) !== id)
        );
        this.mostrarExito(`Categoría "${item.nombre}" eliminada.`);
      },
      error: (err) => {
        this.mostrarError(`No se pudo eliminar la categoría "${item.nombre}".`, err);
      }
    });
  }

  crearClasificacion(): void {
    if (!this.puedeGestionarCatalogos()) return;
    if (this.clasificacionForm.invalid) {
      this.clasificacionForm.markAllAsTouched();
      return;
    }

    this.guardandoClasificacion.set(true);
    this.limpiarMensajes();

    const raw = this.clasificacionForm.getRawValue();
    const payload: CatalogoItem = {
      nombre: raw.nombre.trim(),
      descripcion: raw.descripcion.trim() || undefined
    };

    this.catalogoService.crearClasificacion(payload).subscribe({
      next: (creada) => {
        this.guardandoClasificacion.set(false);
        this.clasificacionForm.reset({ nombre: '', descripcion: '' });
        this.clasificaciones.update((lista) => [...lista, creada ?? payload]);
        this.mostrarExito(`Clasificación "${payload.nombre}" creada correctamente.`);
      },
      error: (err) => {
        this.guardandoClasificacion.set(false);
        this.mostrarError(`No se pudo crear la clasificación "${payload.nombre}".`, err);
      }
    });
  }

  eliminarClasificacion(item: CatalogoItem): void {
    if (!this.puedeGestionarCatalogos()) return;
    const id = Number(item.id ?? item.idClasificacion);
    if (!id) {
      this.mostrarError('No se encontró un ID válido para la clasificación.');
      return;
    }

    this.limpiarMensajes();
    this.catalogoService.eliminarClasificacion(id).subscribe({
      next: () => {
        this.clasificaciones.update((lista) =>
          lista.filter((c) => Number(c.id ?? c.idClasificacion) !== id)
        );
        this.mostrarExito(`Clasificación "${item.nombre}" eliminada.`);
      },
      error: (err) => {
        this.mostrarError(`No se pudo eliminar la clasificación "${item.nombre}".`, err);
      }
    });
  }

  idCategoria(item: CatalogoItem): number | undefined {
    return item.id ?? item.idCategoria;
  }

  idClasificacion(item: CatalogoItem): number | undefined {
    return item.id ?? item.idClasificacion;
  }

  private mostrarExito(msg: string): void {
    this.mensajeError.set(null);
    this.mensajeExito.set(msg);
    this.scrollAlerta();
  }

  private mostrarError(prefijo: string, err?: unknown): void {
    this.mensajeExito.set(null);
    const e = err as { status?: number; message?: string; error?: { message?: string } | string };
    const detalle =
      (typeof e?.error === 'object' && e?.error?.message) ||
      (typeof e?.error === 'string' && e.error) ||
      e?.message ||
      '';
    this.mensajeError.set(
      detalle ? `${prefijo} (${e?.status ?? 'error'}): ${detalle}` : prefijo
    );
    this.scrollAlerta();
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }

  private scrollAlerta(): void {
    if (typeof window === 'undefined') return;
    requestAnimationFrame(() => {
      document.querySelector('.alert')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }
}