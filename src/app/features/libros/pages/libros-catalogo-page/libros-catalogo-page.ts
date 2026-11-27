import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LibroService } from '../../../../core/services/libro.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { CatalogoService } from '../../../../core/services/catalogo.service';
import { Libro, CatalogoItem } from '../../../../core/models/libro.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';
import { obtenerPermisosPorRol } from '../../../../core/auth/role-permissions';
import { ModalDialogComponent } from '../../../../shared/ui/molecules/modal-dialog/modal-dialog';

@Component({
  selector: 'app-libros-catalogo-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ModalDialogComponent],
  templateUrl: './libros-catalogo-page.html',
  styleUrl: './libros-catalogo-page.scss'
})
export class LibrosCatalogoPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly libroService = inject(LibroService);
  private readonly bibliotecaService = inject(BibliotecaService);
  private readonly catalogoService = inject(CatalogoService);

  readonly permisos = computed(() => obtenerPermisosPorRol());
  readonly puedeGestionarLibros = computed(() => {
    const p = this.permisos();
    return p.esAdminGeneral || p.puedeGestionarLibros;
  });

  libros = signal<Libro[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  categorias = signal<CatalogoItem[]>([]);
  clasificaciones = signal<CatalogoItem[]>([]);

  cargando = signal<boolean>(false);
  guardando = signal<boolean>(false);
  mostrarModal = signal<boolean>(false);
  idEditando = signal<number | null>(null);

  busqueda = signal<string>('');
  filtroBiblioteca = signal<string>('');
  filtroCategoria = signal<string>('');
  filtroClasificacion = signal<string>('');

  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  readonly librosFiltrados = computed(() => {
    const texto = this.normalizarTexto(this.busqueda());
    const bibId = String(this.filtroBiblioteca() ?? '').trim();
    const catId = String(this.filtroCategoria() ?? '').trim();
    const clasId = String(this.filtroClasificacion() ?? '').trim();

    return this.libros().filter((libro) => {
      const titulo = this.normalizarTexto(libro.titulo);
      const autor = this.normalizarTexto(libro.autor);
      const isbn = this.normalizarTexto(libro.isbn);
      const bibliotecaNombre = this.normalizarTexto(this.obtenerNombreBiblioteca(libro));
      const categoriaNombre = this.normalizarTexto(this.obtenerNombreCategoria(libro));
      const clasificacionNombre = this.normalizarTexto(this.obtenerNombreClasificacion(libro));

      const coincideTexto =
        !texto ||
        titulo.includes(texto) ||
        autor.includes(texto) ||
        isbn.includes(texto) ||
        bibliotecaNombre.includes(texto) ||
        categoriaNombre.includes(texto) ||
        clasificacionNombre.includes(texto);

      const coincideBib = !bibId || String(libro.idBiblioteca ?? '') === bibId;
      const coincideCat = !catId || String(libro.idCategoria ?? '') === catId;
      const coincideClas = !clasId || String(libro.idClasificacion ?? '') === clasId;

      return coincideTexto && coincideBib && coincideCat && coincideClas;
    });
  });

  form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(2)]],
    autor: [''],
    isbn: ['', [Validators.required]],
    anioPublicacion: [new Date().getFullYear(), [Validators.required, Validators.min(1000)]],
    precioLibro: [0, [Validators.required, Validators.min(0)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    estado: ['DISPONIBLE', [Validators.required]],
    idBiblioteca: [0, [Validators.required, Validators.min(1)]],
    idCategoria: [0, [Validators.required, Validators.min(1)]],
    idClasificacion: [0, [Validators.required, Validators.min(1)]],
    descripcion: ['']
  });

  ngOnInit(): void {
    this.cargarDatosIniciales();
  }

  cargarDatosIniciales(): void {
    this.cargando.set(true);
    this.limpiarMensajes();

    this.libroService.listarLibros().subscribe({
      next: (data) => {
        this.libros.set(data ?? []);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.mostrarError('No se pudieron cargar los libros.', err);
      }
    });

    this.bibliotecaService.listarTodas().subscribe({
      next: (bibs) => this.bibliotecas.set(bibs ?? []),
      error: () => {}
    });

    this.catalogoService.listarCategorias().subscribe({
      next: (cats) => this.categorias.set(cats ?? []),
      error: () => {}
    });

    this.catalogoService.listarClasificaciones().subscribe({
      next: (clas) => this.clasificaciones.set(clas ?? []),
      error: () => {}
    });
  }

  corregirMinimoCero(controlName: 'precioLibro' | 'stock'): void {
    const control = this.form.controls[controlName];
    const valor = Number(control.value);
    if (!Number.isNaN(valor) && valor < 0) {
      control.setValue(0);
    }
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroBiblioteca.set('');
    this.filtroCategoria.set('');
    this.filtroClasificacion.set('');
  }

  abrirAgregar(): void {
    if (!this.puedeGestionarLibros()) return;
    this.limpiarMensajes();
    this.idEditando.set(null);

    const primeraBib = this.bibliotecas()[0]?.idBiblioteca ?? 0;
    const primeraCat = this.idDeCategoria(this.categorias()[0]) ?? 0;
    const primeraClas = this.idDeClasificacion(this.clasificaciones()[0]) ?? 0;

    this.form.reset({
      titulo: '',
      autor: '',
      isbn: '',
      anioPublicacion: new Date().getFullYear(),
      precioLibro: 0,
      stock: 1,
      estado: 'DISPONIBLE',
      idBiblioteca: Number(primeraBib),
      idCategoria: Number(primeraCat),
      idClasificacion: Number(primeraClas),
      descripcion: ''
    });

    this.mostrarModal.set(true);
  }

  obtenerNombreBiblioteca(libro: Libro): string {
    if (libro.nombreBiblioteca?.trim()) {
      return libro.nombreBiblioteca.trim();
    }
    const id = Number(libro.idBiblioteca);
    const encontrada = this.bibliotecas().find((b) => Number(b.idBiblioteca) === id);
    return encontrada?.nombre || (id ? `Biblioteca #${id}` : 'Sin biblioteca');
  }

  obtenerNombreCategoria(libro: Libro): string {
    if (libro.nombreCategoria?.trim()) {
      return libro.nombreCategoria.trim();
    }
    const id = Number(libro.idCategoria);
    const encontrada = this.categorias().find((c) => Number(this.idDeCategoria(c)) === id);
    return encontrada?.nombre || (id ? `Categoría #${id}` : 'Sin categoría');
  }

  obtenerNombreClasificacion(libro: Libro): string {
    if (libro.nombreClasificacion?.trim()) {
      return libro.nombreClasificacion.trim();
    }
    const id = Number(libro.idClasificacion);
    const encontrada = this.clasificaciones().find((cl) => Number(this.idDeClasificacion(cl)) === id);
    return encontrada?.nombre || (id ? `Clasificación #${id}` : 'Sin clasificación');
  }

  abrirEditar(libro: Libro): void {
    if (!this.puedeGestionarLibros() || libro.idLibro == null) return;
    this.limpiarMensajes();
    this.idEditando.set(Number(libro.idLibro));

    this.form.patchValue({
      titulo: libro.titulo ?? '',
      autor: libro.autor ?? '',
      isbn: libro.isbn ?? '',
      anioPublicacion: Number(libro.anioPublicacion ?? new Date().getFullYear()),
      precioLibro: Math.max(0, Number(libro.precioLibro ?? 0)),
      stock: Math.max(0, Number(libro.stock ?? 0)),
      estado: (libro.estado || 'DISPONIBLE').toUpperCase(),
      idBiblioteca: Number(libro.idBiblioteca ?? 0),
      idCategoria: Number(libro.idCategoria ?? 0),
      idClasificacion: Number(libro.idClasificacion ?? 0),
      descripcion: libro.descripcion ?? ''
    });

    this.mostrarModal.set(true);
  }

  cerrarModal(): void {
    this.mostrarModal.set(false);
    this.idEditando.set(null);
    this.form.reset();
  }

  guardarLibro(): void {
    if (!this.puedeGestionarLibros()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    const raw = this.form.getRawValue();
    const payload: Libro = {
      titulo: raw.titulo.trim(),
      autor: raw.autor.trim() || undefined,
      isbn: raw.isbn.trim(),
      anioPublicacion: Number(raw.anioPublicacion),
      precioLibro: Math.max(0, Number(raw.precioLibro ?? 0)),
      stock: Math.max(0, Number(raw.stock ?? 0)),
      estado: raw.estado,
      idBiblioteca: Number(raw.idBiblioteca),
      idCategoria: Number(raw.idCategoria),
      idClasificacion: Number(raw.idClasificacion),
      descripcion: raw.descripcion.trim() || undefined
    };

    const id = this.idEditando();
    const peticion$ =
      id != null
        ? this.libroService.actualizarLibro(id, payload)
        : this.libroService.crearLibro(payload);

    peticion$.subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarModal.set(false);
        this.idEditando.set(null);
        this.mostrarExito(
          id != null ? 'Libro actualizado correctamente.' : 'Libro agregado al catálogo.'
        );
        this.cargarDatosIniciales();
      },
      error: (err) => {
        this.guardando.set(false);
        this.mostrarError('No se pudo guardar el libro.', err);
      }
    });
  }

  sumarStock(libro: Libro): void {
    if (!this.puedeGestionarLibros() || libro.idLibro == null) return;
    const id = Number(libro.idLibro);
    this.limpiarMensajes();

    this.libroService.agregarStock(id, 1).subscribe({
      next: (actualizado) => {
        const nuevoStock = actualizado?.stock ?? Number(libro.stock) + 1;
        this.libros.update((lista) =>
          lista.map((item) =>
            Number(item.idLibro) === id ? { ...item, ...(actualizado ?? {}), stock: nuevoStock } : item
          )
        );
        this.mostrarExito(`Stock de "${libro.titulo}" actualizado a ${nuevoStock}.`);
      },
      error: (err) => {
        this.mostrarError(`No se pudo sumar stock a "${libro.titulo}".`, err);
      }
    });
  }

libroAEliminar = signal<Libro | null>(null);
  eliminandoLibro = signal<boolean>(false);
  tipoAlerta = signal<'success' | 'error' | 'deleted'>('success');

  solicitarEliminarLibro(libro: Libro): void {
    if (!this.puedeGestionarLibros() || libro.idLibro == null) return;
    this.libroAEliminar.set(libro);
  }

  cancelarEliminarLibro(): void {
    this.libroAEliminar.set(null);
  }

  confirmarEliminarLibro(): void {
    const libro = this.libroAEliminar();
    if (!this.puedeGestionarLibros() || !libro || libro.idLibro == null) return;

    const id = Number(libro.idLibro);
    this.eliminandoLibro.set(true);
    this.limpiarMensajes();

    this.libroService.eliminarLibro(id).subscribe({
      next: () => {
        this.eliminandoLibro.set(false);
        this.libroAEliminar.set(null);
        this.libros.update((lista) => lista.filter((item) => Number(item.idLibro) !== id));
        this.tipoAlerta.set('deleted');
        this.mostrarExito(`Estado eliminado: libro "${libro.titulo}" eliminado.`);
      },
      error: (err) => {
        this.eliminandoLibro.set(false);
        this.libroAEliminar.set(null);
        this.tipoAlerta.set('error');
        this.mostrarError(`No se pudo eliminar "${libro.titulo}".`, err);
      }
    });
  }

  idDeCategoria(item?: CatalogoItem): number | undefined {
    return item?.id ?? item?.idCategoria;
  }

  idDeClasificacion(item?: CatalogoItem): number | undefined {
    return item?.id ?? item?.idClasificacion;
  }

  private normalizarTexto(valor?: string | number | null): string {
    return String(valor ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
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