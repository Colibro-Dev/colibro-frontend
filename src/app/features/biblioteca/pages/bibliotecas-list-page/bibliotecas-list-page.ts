import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Biblioteca } from '../../../../core/models/biblioteca.model';
import { ModalDialogComponent } from '../../../../shared/ui/molecules/modal-dialog/modal-dialog';

@Component({
  selector: 'app-bibliotecas-list-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ModalDialogComponent],
  templateUrl: './bibliotecas-list-page.html',
  styleUrl: './bibliotecas-list-page.scss'
})
export class BibliotecasListPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly bibliotecaService = inject(BibliotecaService);

  bibliotecas = signal<Biblioteca[]>([]);
  cargando = signal<boolean>(false);
  guardando = signal<boolean>(false);
  mostrarModal = signal<boolean>(false);
  idEditando = signal<number | null>(null);

  busqueda = signal<string>('');
  ciudadFiltro = signal<string>('');

  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  readonly rolActual = computed(() => this.obtenerRolActual());

  readonly esAdminGeneral = computed(() => {
    const rol = this.rolActual();
    return (
      rol === 'SUPER_ADMIN' ||
      rol === 'SUPERADMIN' ||
      rol === 'ROLE_SUPER_ADMIN' ||
      rol === 'ADMIN_GENERAL' ||
      rol === 'ROLE_ADMIN_GENERAL'
    );
  });

  readonly ciudadesDisponibles = computed(() => {
    const setCiudades = new Set<string>();
    for (const bib of this.bibliotecas()) {
      const ciudad = (bib.ciudad || '').trim();
      if (ciudad) setCiudades.add(ciudad);
    }
    return Array.from(setCiudades).sort((a, b) => a.localeCompare(b));
  });

  readonly bibliotecasFiltradas = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const ciudad = this.ciudadFiltro().trim().toLowerCase();

    return this.bibliotecas().filter((bib) => {
      const nombre = (bib.nombre || '').toLowerCase();
      const direccion = (bib.direccion || '').toLowerCase();
      const ciudadBib = (bib.ciudad || '').toLowerCase();

      const coincideTexto = !texto || nombre.includes(texto) || direccion.includes(texto);
      const coincideCiudad = !ciudad || ciudadBib === ciudad;

      return coincideTexto && coincideCiudad;
    });
  });

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    ciudad: ['', [Validators.required]],
    direccion: ['', [Validators.required]],
    horario: ['', [Validators.required]],
    telefono: ['', [Validators.required]],
    correo: ['', [Validators.required, Validators.email]],
    estado: ['ACTIVO', [Validators.required]]
  });

  ngOnInit(): void {
    this.cargarBibliotecas();
  }

  cargarBibliotecas(): void {
    this.cargando.set(true);
    this.limpiarMensajes();

    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => {
        this.bibliotecas.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.mensajeError.set('No se pudieron cargar las bibliotecas.');
        this.cargando.set(false);
      }
    });
  }

  abrirAgregar(): void {
    if (!this.esAdminGeneral()) return;
    this.limpiarMensajes();
    this.idEditando.set(null);
    this.form.reset({
      nombre: '',
      ciudad: '',
      direccion: '',
      horario: '',
      telefono: '',
      correo: '',
      estado: 'ACTIVO'
    });
    this.mostrarModal.set(true);
  }

  abrirEditar(bib: Biblioteca): void {
    if (!this.esAdminGeneral() || bib.idBiblioteca == null) return;
    this.limpiarMensajes();
    this.idEditando.set(Number(bib.idBiblioteca));
    this.form.patchValue({
      nombre: bib.nombre ?? '',
      ciudad: bib.ciudad ?? '',
      direccion: bib.direccion ?? '',
      horario: bib.horario ?? '',
      telefono: bib.telefono ?? '',
      correo: bib.correo ?? '',
      estado: (bib.estado || 'ACTIVO').toUpperCase()
    });
    this.mostrarModal.set(true);
  }

  cerrarModal(): void {
    this.mostrarModal.set(false);
    this.idEditando.set(null);
    this.form.reset();
  }

  guardarBiblioteca(): void {
    if (!this.esAdminGeneral()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    const raw = this.form.getRawValue();
    const payload: Biblioteca = {
      nombre: raw.nombre.trim(),
      ciudad: raw.ciudad.trim(),
      direccion: raw.direccion.trim(),
      horario: raw.horario.trim(),
      telefono: raw.telefono.trim(),
      correo: raw.correo.trim(),
      estado: raw.estado
    };

    const id = this.idEditando();
    const peticion$ = id != null
      ? this.bibliotecaService.actualizar(id, payload)
      : this.bibliotecaService.crear(payload);

    peticion$.subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarModal.set(false);
        this.idEditando.set(null);
        this.mensajeExito.set(
          id != null ? 'Biblioteca actualizada correctamente.' : 'Biblioteca agregada correctamente.'
        );
        this.cargarBibliotecas();
      },
      error: (err) => {
        this.guardando.set(false);
        const detalle = err?.error?.message || err?.error || 'Verifica los datos ingresados.';
        this.mensajeError.set(`No se pudo guardar la biblioteca: ${detalle}`);
      }
    });
  }

  alternarEstado(bib: Biblioteca): void {
    if (!this.esAdminGeneral() || bib.idBiblioteca == null) return;
    this.limpiarMensajes();

    const estadoActual = (bib.estado || 'ACTIVO').toUpperCase();
    const nuevoEstado = estadoActual === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    const actualizada: Biblioteca = { ...bib, estado: nuevoEstado };

    this.bibliotecaService.actualizar(Number(bib.idBiblioteca), actualizada).subscribe({
      next: () => {
        this.mensajeExito.set(`Estado de "${bib.nombre}" cambiado a ${nuevoEstado}.`);
        this.cargarBibliotecas();
      },
      error: (err) => {
        const detalle = err?.error?.message || err?.error || 'No se pudo actualizar el estado.';
        this.mensajeError.set(`Error al actualizar estado: ${detalle}`);
      }
    });
  }

  eliminarBiblioteca(bib: Biblioteca): void {
    if (!this.esAdminGeneral() || bib.idBiblioteca == null) return;
    const confirmado = window.confirm(`¿Eliminar la biblioteca "${bib.nombre}"?`);
    if (!confirmado) return;

    this.limpiarMensajes();
    this.bibliotecaService.eliminar(Number(bib.idBiblioteca)).subscribe({
      next: () => {
        this.mensajeExito.set(`Biblioteca "${bib.nombre}" eliminada.`);
        this.cargarBibliotecas();
      },
      error: (err) => {
        const detalle =
          err?.error?.message ||
          err?.error ||
          'No se puede eliminar si tiene libros, reservas o ventas asociadas.';
        this.mensajeError.set(`No se pudo eliminar: ${detalle}`);
      }
    });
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
}