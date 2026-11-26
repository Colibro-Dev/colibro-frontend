import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LibroService } from '../../../../core/services/libro.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { CatalogoItem, Libro } from '../../../../core/models/libro.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-libros-admin-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './libros-admin-page.html',
  styleUrl: './libros-admin-page.scss'
})
export class LibrosAdminPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly libroService = inject(LibroService);
  private readonly bibliotecaService = inject(BibliotecaService);

  libros = signal<Libro[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  categorias = signal<CatalogoItem[]>([]);
  clasificaciones = signal<CatalogoItem[]>([]);

  cargando = signal<boolean>(false);
  guardando = signal<boolean>(false);
  mostrarFormulario = signal<boolean>(false);
  libroEditandoId = signal<number | null>(null);

  busqueda = signal<string>('');
  bibliotecaFiltro = signal<string>('');
  estadoFiltro = signal<string>('');

  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  readonly rolActual = computed(() => this.obtenerRolActual());

  readonly esAdminGeneral = computed(() => {
    const rol = this.rolActual();
    return (
      rol === 'SUPER_ADMIN' ||
      rol === 'SUPERADMIN' ||
      rol === 'ROLE_SUPER_ADMIN' ||
      rol === 'ADMIN_GENERAL'
    );
  });

  readonly esAdminBiblioteca = computed(() => {
    const rol = this.rolActual();
    return (
      rol === 'ADMINISTRADOR_BIBLIOTECA' ||
      rol === 'ADMIN_BIBLIOTECA' ||
      rol === 'ROLE_ADMINISTRADOR_BIBLIOTECA'
    );
  });

  readonly esFuncionario = computed(() => {
    const rol = this.rolActual();
    return rol === 'FUNCIONARIO' || rol === 'ROLE_FUNCIONARIO';
  });

  // Según matriz: FUNCIONARIO, ADMINISTRADOR_BIBLIOTECA y SUPER_ADMIN gestionan catálogo e inventario
  readonly puedeGestionarLibros = computed(
    () => this.esAdminGeneral() || this.esAdminBiblioteca() || this.esFuncionario()
  );

  // Eliminar definitivamente: solo ADMINISTRADOR_BIBLIOTECA y SUPER_ADMIN (no FUNCIONARIO)
  readonly puedeEliminarDefinitivamente = computed(
    () => this.esAdminGeneral() || this.esAdminBiblioteca()
  );

  private readonly idsBibliotecasAsignadas = computed<number[]>(() =>
    this.obtenerIdsBibliotecasAsignadas()
  );

  // Bibliotecas disponibles según rol (Admin General ve todas; Admin Biblioteca / Funcionario solo asignadas)
  readonly bibliotecasDisponibles = computed(() => {
    const todas = this.bibliotecas();
    if (this.esAdminGeneral()) {
      return todas;
    }
    const asignadas = this.idsBibliotecasAsignadas();
    if (asignadas.length === 0) return todas;
    return todas.filter(
      (b) => b.idBiblioteca != null && asignadas.includes(Number(b.idBiblioteca))
    );
  });

  // Libros visibles en inventario según ámbito de biblioteca del rol
  readonly librosVisibles = computed(() => {
    const lista = this.libros();
    if (this.esAdminGeneral()) return lista;

    const asignadas = this.idsBibliotecasAsignadas();
    if (asignadas.length === 0) return lista;

    return lista.filter((l) => asignadas.includes(Number(l.idBiblioteca)));
  });

  readonly librosFiltrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const idBib = this.bibliotecaFiltro().trim();
    const estado = this.estadoFiltro().trim().toUpperCase();

    return this.librosVisibles().filter((libro) => {
      const coincideTexto =
        !texto ||
        (libro.titulo || '').toLowerCase().includes(texto) ||
        (libro.autor || '').toLowerCase().includes(texto) ||
        (libro.isbn || '').toLowerCase().includes(texto);

      const coincideBib = !idBib || String(libro.idBiblioteca) === idBib;
      const estadoLibro = (libro.estado || 'ACTIVO').toUpperCase();
      const coincideEstado = !estado || estadoLibro === estado;

      return coincideTexto && coincideBib && coincideEstado;
    });
  });

  form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(2)]],
    autor: ['', [Validators.required]],
    isbn: ['', [Validators.required, Validators.minLength(4)]],
    anioPublicacion: [new Date().getFullYear(), [Validators.required, Validators.min(1000), Validators.max(2100)]],
    descripcion: [''],
    precioLibro: [0, [Validators.required, Validators.min(0)]],
    stock: [1, [Validators.required, Validators.min(0)]],
    estado: ['ACTIVO', [Validators.required]],
    idBiblioteca: [0, [Validators.required, Validators.min(1)]],
    idCategoria: [0, [Validators.required, Validators.min(1)]],
    idClasificacion: [0, [Validators.required, Validators.min(1)]]
  });

  ngOnInit(): void {
    if (!this.puedeGestionarLibros()) {
      this.mensajeError.set('No tienes permisos para acceder a la gestión de libros e inventario.');
      return;
    }
    this.cargarCatalogosYLibros();
  }

  cargarCatalogosYLibros(): void {
    this.cargando.set(true);
    this.limpiarMensajes();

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

    this.libroService.listarLibros().subscribe({
      next: (data) => {
        this.libros.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.mensajeError.set('No se pudo cargar el inventario de libros.');
        this.cargando.set(false);
      }
    });
  }

  puedeGestionarEsteLibro(libro: Libro): boolean {
    if (!this.puedeGestionarLibros()) return false;
    if (this.esAdminGeneral()) return true;

    const asignadas = this.idsBibliotecasAsignadas();
    if (asignadas.length === 0) return true;
    return asignadas.includes(Number(libro.idBiblioteca));
  }

  abrirNuevo(): void {
    if (!this.puedeGestionarLibros()) return;
    this.limpiarMensajes();
    this.libroEditandoId.set(null);

    const bibDefault =
      this.bibliotecasDisponibles().length === 1
        ? Number(this.bibliotecasDisponibles()[0].idBiblioteca ?? 0)
        : 0;

    this.form.reset({
      titulo: '',
      autor: '',
      isbn: '',
      anioPublicacion: new Date().getFullYear(),
      descripcion: '',
      precioLibro: 0,
      stock: 1,
      estado: 'ACTIVO',
      idBiblioteca: bibDefault,
      idCategoria: 0,
      idClasificacion: 0
    });
    this.mostrarFormulario.set(true);
  }

  abrirEdicion(libro: Libro): void {
    if (!libro.idLibro || !this.puedeGestionarEsteLibro(libro)) {
      this.mensajeError.set('No tienes permisos para editar libros de otra biblioteca.');
      return;
    }

    this.limpiarMensajes();
    this.libroEditandoId.set(libro.idLibro);
    this.form.patchValue({
      titulo: libro.titulo,
      autor: libro.autor ?? '',
      isbn: libro.isbn,
      anioPublicacion: libro.anioPublicacion,
      descripcion: libro.descripcion ?? '',
      precioLibro: libro.precioLibro,
      stock: libro.stock,
      estado: (libro.estado || 'ACTIVO').toUpperCase(),
      idBiblioteca: Number(libro.idBiblioteca),
      idCategoria: Number(libro.idCategoria),
      idClasificacion: Number(libro.idClasificacion)
    });
    this.mostrarFormulario.set(true);
  }

  cancelarFormulario(): void {
    this.mostrarFormulario.set(false);
    this.libroEditandoId.set(null);
    this.form.reset();
  }

  guardar(): void {
    if (!this.puedeGestionarLibros()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const bibliotecaSeleccionada = this.bibliotecas().find(
      (b) => Number(b.idBiblioteca) === Number(raw.idBiblioteca)
    );

    if (
      bibliotecaSeleccionada &&
      (bibliotecaSeleccionada.estado || 'ACTIVO').toUpperCase() === 'INACTIVO'
    ) {
      this.mensajeError.set('No puedes registrar o asignar libros a una biblioteca inactiva.');
      return;
    }

    if (!this.esAdminGeneral()) {
      const asignadas = this.idsBibliotecasAsignadas();
      if (asignadas.length > 0 && !asignadas.includes(Number(raw.idBiblioteca))) {
        this.mensajeError.set('Solo puedes gestionar inventario en tus bibliotecas asignadas.');
        return;
      }
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    const payload: Libro = {
      titulo: raw.titulo.trim(),
      autor: raw.autor.trim(),
      isbn: raw.isbn.trim(),
      anioPublicacion: Number(raw.anioPublicacion),
      descripcion: raw.descripcion.trim(),
      precioLibro: Number(raw.precioLibro),
      stock: Number(raw.stock),
      estado: raw.estado,
      idBiblioteca: Number(raw.idBiblioteca),
      idCategoria: Number(raw.idCategoria),
      idClasificacion: Number(raw.idClasificacion)
    };

    const idEditando = this.libroEditandoId();
    const peticion$ = idEditando
      ? this.libroService.actualizarLibro(idEditando, payload)
      : this.libroService.crearLibro(payload);

    peticion$.subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarFormulario.set(false);
        this.libroEditandoId.set(null);
        this.mensajeExito.set(
          idEditando
            ? 'Libro e inventario actualizados correctamente.'
            : 'Libro registrado correctamente en el inventario.'
        );
        this.cargarCatalogosYLibros();
      },
      error: (err) => {
        this.guardando.set(false);
        const detalle =
          err?.error?.message ||
          err?.error ||
          'Verifica que el ISBN no esté repetido y los datos sean válidos.';
        this.mensajeError.set(`No se pudo guardar el libro: ${detalle}`);
      }
    });
  }

  ajustarStock(libro: Libro, delta: number): void {
    if (!libro.idLibro || !this.puedeGestionarEsteLibro(libro)) {
      this.mensajeError.set('No tienes permisos para actualizar existencias de este libro.');
      return;
    }

    const nuevoStock = Math.max(0, Number(libro.stock ?? 0) + delta);
    if (nuevoStock === Number(libro.stock ?? 0)) return;

    const actualizado: Libro = { ...libro, stock: nuevoStock };
    this.limpiarMensajes();

    this.libroService.actualizarLibro(libro.idLibro, actualizado).subscribe({
      next: () => {
        this.mensajeExito.set(`Existencias de "${libro.titulo}" actualizadas a ${nuevoStock}.`);
        this.cargarCatalogosYLibros();
      },
      error: () => {
        this.mensajeError.set('No se pudieron actualizar las existencias.');
      }
    });
  }

  alternarEstadoLibro(libro: Libro): void {
    if (!libro.idLibro || !this.puedeGestionarEsteLibro(libro)) {
      this.mensajeError.set('No tienes permisos para cambiar el estado de este libro.');
      return;
    }

    const estadoActual = (libro.estado || 'ACTIVO').toUpperCase();
    const nuevoEstado = estadoActual === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    const actualizado: Libro = { ...libro, estado: nuevoEstado };

    this.limpiarMensajes();
    this.libroService.actualizarLibro(libro.idLibro, actualizado).subscribe({
      next: () => {
        this.mensajeExito.set(
          `Libro "${libro.titulo}" marcado como ${nuevoEstado} (trazabilidad conservada).`
        );
        this.cargarCatalogosYLibros();
      },
      error: () => {
        this.mensajeError.set('No se pudo cambiar el estado del libro.');
      }
    });
  }

  eliminarDefinitivo(libro: Libro): void {
    if (!libro.idLibro) return;
    if (!this.puedeEliminarDefinitivamente() || !this.puedeGestionarEsteLibro(libro)) {
      this.mensajeError.set(
        'Solo el Administrador de Biblioteca o Administrador General puede eliminar libros definitivamente.'
      );
      return;
    }

    const confirmado = window.confirm(
      `¿Eliminar definitivamente "${libro.titulo}"? Si tiene préstamos, reservas o ventas asociadas, se bloqueará para proteger el historial.`
    );
    if (!confirmado) return;

    this.limpiarMensajes();
    this.libroService.eliminarLibro(libro.idLibro).subscribe({
      next: () => {
        this.mensajeExito.set(`Libro "${libro.titulo}" eliminado definitivamente.`);
        this.cargarCatalogosYLibros();
      },
      error: (err) => {
        const detalle =
          err?.error?.message ||
          err?.error ||
          'Tiene préstamos, reservas o ventas relacionadas. Márcalo como INACTIVO para conservar la trazabilidad.';
        this.mensajeError.set(`No se pudo eliminar el libro: ${detalle}`);
      }
    });
  }

  obtenerNombreBiblioteca(libro: Libro): string {
    if (libro.nombreBiblioteca) return libro.nombreBiblioteca;
    const bib = this.bibliotecas().find(
      (b) => Number(b.idBiblioteca) === Number(libro.idBiblioteca)
    );
    return bib?.nombre ?? `Biblioteca #${libro.idBiblioteca}`;
  }

  obtenerNombreCategoria(libro: Libro): string {
    if (libro.nombreCategoria) return libro.nombreCategoria;
    const cat = this.categorias().find(
      (c) => Number(c.id ?? c.idCategoria) === Number(libro.idCategoria)
    );
    return cat?.nombre ?? `Cat. #${libro.idCategoria}`;
  }

  obtenerNombreClasificacion(libro: Libro): string {
    if (libro.nombreClasificacion) return libro.nombreClasificacion;
    const clas = this.clasificaciones().find(
      (c) => Number(c.id ?? c.idClasificacion) === Number(libro.idClasificacion)
    );
    return clas?.nombre ?? `Clas. #${libro.idClasificacion}`;
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.bibliotecaFiltro.set('');
    this.estadoFiltro.set('');
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }

  private obtenerRolActual(): string {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    const rolDirecto =
      localStorage.getItem('rol') ||
      localStorage.getItem('role') ||
      localStorage.getItem('userRole');
    if (rolDirecto) return rolDirecto.trim().toUpperCase().replace(/\s+/g, '_');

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
          return rolObj.trim().toUpperCase().replace(/\s+/g, '_');
        }
      } catch {}
    }
    return '';
  }

  private obtenerIdsBibliotecasAsignadas(): number[] {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const clavesSesion = ['usuario', 'user', 'auth', 'session', 'colibro_user'];
    for (const clave of clavesSesion) {
      const raw = localStorage.getItem(clave);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const usr = (parsed['usuario'] as Record<string, unknown> | undefined) ?? parsed;

        const listaIds = usr['bibliotecasIds'] ?? usr['idBibliotecas'] ?? parsed['bibliotecasIds'];
        if (Array.isArray(listaIds)) {
          return listaIds.map(Number).filter((n) => !Number.isNaN(n));
        }

        const idUnico = usr['idBiblioteca'] ?? usr['bibliotecaId'] ?? parsed['idBiblioteca'];
        if (idUnico != null && !Number.isNaN(Number(idUnico))) {
          return [Number(idUnico)];
        }
      } catch {}
    }
    return [];
  }
}