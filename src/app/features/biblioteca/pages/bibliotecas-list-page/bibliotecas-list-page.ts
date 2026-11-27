import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Biblioteca } from '../../../../core/models/biblioteca.model';
import { obtenerPermisosPorRol } from '../../../../core/auth/role-permissions';
import { ModalDialogComponent } from '../../../../shared/ui/molecules/modal-dialog/modal-dialog';

type TipoAlerta = 'success' | 'error' | 'deleted';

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
  cambiandoEstadoId = signal<number | null>(null);
  mostrarModal = signal<boolean>(false);
  idEditando = signal<number | null>(null);

  bibliotecaAInactivar = signal<Biblioteca | null>(null);

  busqueda = signal<string>('');
  ciudadFiltro = signal<string>('');

  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);
  tipoAlerta = signal<TipoAlerta>('success');

  readonly permisos = computed(() => obtenerPermisosPorRol());

  readonly rolActual = computed(() => {
    const p = this.permisos();
    if (p.idRol === 1) return 'ADMINISTRADOR_GENERAL';
    if (p.idRol === 4) return 'USUARIO';
    return p.rol || this.obtenerRolActual();
  });

  // Solo ADMINISTRADOR_GENERAL (id_rol = 1) puede crear, editar o cambiar estado de bibliotecas
  readonly esAdminGeneral = computed(() => {
    const p = this.permisos();
    if (p.esUsuario || p.idRol === 4) return false;
    if (p.idRol === 1 || p.esAdminGeneral) return true;

    const rol = this.rolActual();
    return (
      rol === 'SUPER_ADMIN' ||
      rol === 'SUPERADMIN' ||
      rol === 'ROLE_SUPER_ADMIN' ||
      rol === 'ADMIN_GENERAL' ||
      rol === 'ROLE_ADMIN_GENERAL' ||
      rol === 'ADMINISTRADOR_GENERAL'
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
        this.tipoAlerta.set('error');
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
    const peticion$ =
      id != null
        ? this.bibliotecaService.actualizar(id, payload)
        : this.bibliotecaService.crear(payload);

    peticion$.subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarModal.set(false);
        this.idEditando.set(null);
        this.tipoAlerta.set(payload.estado === 'INACTIVO' ? 'deleted' : 'success');
        this.mensajeExito.set(
          id != null ? 'Biblioteca actualizada correctamente.' : 'Biblioteca agregada correctamente.'
        );
        this.cargarBibliotecas();
      },
      error: (err) => {
        this.guardando.set(false);
        this.tipoAlerta.set('error');
        const detalle = err?.error?.message || err?.error || 'Verifica los datos ingresados.';
        this.mensajeError.set(`No se pudo guardar la biblioteca: ${detalle}`);
      }
    });
  }

  alternarEstado(bib: Biblioteca): void {
    if (!this.esAdminGeneral()) return;

    const rawId =
      bib.idBiblioteca ??
      (bib as unknown as Record<string, unknown>)['id'] ??
      (bib as unknown as Record<string, unknown>)['id_biblioteca'];
    const id = Number(rawId);

    if (!rawId || Number.isNaN(id)) {
      this.tipoAlerta.set('error');
      this.mensajeError.set('No se encontró un ID válido para cambiar el estado de la biblioteca.');
      return;
    }

    if (this.cambiandoEstadoId() === id) return;

    this.limpiarMensajes();
    this.cambiandoEstadoId.set(id);

    const estadoActual = (bib.estado || 'ACTIVO').trim().toUpperCase();
    const nuevoEstado: 'ACTIVO' | 'INACTIVO' = estadoActual === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';

    this.bibliotecaService.cambiarEstado(id, nuevoEstado).subscribe({
      next: (resp) => {
        this.cambiandoEstadoId.set(null);
        const estadoFinal = ((resp?.estado ?? nuevoEstado) || nuevoEstado)
          .toString()
          .trim()
          .toUpperCase();

        this.bibliotecas.update((lista) =>
          lista.map((item) => {
            const itemId = Number(
              item.idBiblioteca ??
                (item as unknown as Record<string, unknown>)['id'] ??
                (item as unknown as Record<string, unknown>)['id_biblioteca']
            );
            return itemId === id ? { ...item, ...(resp ?? {}), estado: estadoFinal } : item;
          })
        );

        this.tipoAlerta.set(estadoFinal === 'INACTIVO' ? 'deleted' : 'success');
        this.mensajeExito.set(`Estado de "${bib.nombre}" cambiado a ${estadoFinal}.`);
      },
      error: (err) => {
        this.cambiandoEstadoId.set(null);
        this.tipoAlerta.set('error');
        const detalle =
          err?.error?.message ||
          (typeof err?.error === 'string' ? err.error : '') ||
          err?.message ||
          'No se pudo actualizar el estado.';
        this.mensajeError.set(`Error al cambiar estado (${err?.status ?? 'sin estado'}): ${detalle}`);
      }
    });
  }

  cancelarInactivar(): void {
    this.bibliotecaAInactivar.set(null);
  }

  confirmarInactivar(): void {
    const bib = this.bibliotecaAInactivar();
    if (!bib) return;
    this.bibliotecaAInactivar.set(null);
    this.alternarEstado(bib);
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
          parsed['roleName'] ??
          (parsed['usuario'] as Record<string, unknown> | undefined)?.['rol'] ??
          (parsed['usuario'] as Record<string, unknown> | undefined)?.['roleName'];
        if (typeof rolObj === 'string' && rolObj.trim()) {
          return rolObj.trim().toUpperCase().replace(/\s+/g, '_');
        }
      } catch {}
    }
    return '';
  }
}