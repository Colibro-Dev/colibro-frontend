import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-bibliotecas-admin-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './bibliotecas-admin-page.html',
  styleUrl: './bibliotecas-admin-page.scss'
})
export class BibliotecasAdminPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly bibliotecaService = inject(BibliotecaService);

  bibliotecas = signal<Biblioteca[]>([]);
  cargando = signal<boolean>(false);
  guardando = signal<boolean>(false);
  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);
  mostrarFormulario = signal<boolean>(false);
  bibliotecaEditandoId = signal<number | null>(null);

  readonly rolActual = computed(() => this.obtenerRolActual());

  readonly esAdminGeneral = computed(() => {
    const rol = this.rolActual();
    return rol === 'SUPER_ADMIN' || rol === 'SUPERADMIN' || rol === 'ROLE_SUPER_ADMIN' || rol === 'ADMIN_GENERAL';
  });

  readonly esAdminBiblioteca = computed(() => {
    const rol = this.rolActual();
    return rol === 'ADMINISTRADOR_BIBLIOTECA' || rol === 'ADMIN_BIBLIOTECA' || rol === 'ROLE_ADMINISTRADOR_BIBLIOTECA';
  });

  readonly puedeCrearBiblioteca = computed(() => this.esAdminGeneral());

  readonly puedeAdministrarPagina = computed(() => this.esAdminGeneral() || this.esAdminBiblioteca());

  private readonly idsBibliotecasAsignadas = computed<number[]>(() => {
    return this.obtenerIdsBibliotecasAsignadas();
  });

  readonly bibliotecasVisibles = computed(() => {
    const lista = this.bibliotecas();
    if (this.esAdminGeneral()) {
      return lista;
    }
    if (this.esAdminBiblioteca()) {
      const asignadas = this.idsBibliotecasAsignadas();
      if (asignadas.length === 0) return [];
      return lista.filter((b) => b.idBiblioteca != null && asignadas.includes(Number(b.idBiblioteca)));
    }
    return [];
  });

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    direccion: ['', [Validators.required]],
    ciudad: ['', [Validators.required]],
    telefono: ['', [Validators.required]],
    correo: ['', [Validators.required, Validators.email]],
    horario: ['', [Validators.required]]
  });

  ngOnInit(): void {
    if (!this.puedeAdministrarPagina()) {
      this.mensajeError.set('No tienes permisos para administrar bibliotecas.');
      return;
    }
    this.cargarBibliotecas();
  }

  puedeGestionarBiblioteca(bib: Biblioteca): boolean {
    if (this.esAdminGeneral()) return true;
    if (this.esAdminBiblioteca() && bib.idBiblioteca != null) {
      return this.idsBibliotecasAsignadas().includes(Number(bib.idBiblioteca));
    }
    return false;
  }

  cargarBibliotecas(): void {
    if (!this.puedeAdministrarPagina()) return;
    this.cargando.set(true);
    this.limpiarMensajes();

    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => {
        this.bibliotecas.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.mensajeError.set('No se pudo cargar el listado de bibliotecas.');
        this.cargando.set(false);
      }
    });
  }

  abrirNueva(): void {
    if (!this.puedeCrearBiblioteca()) {
      this.mensajeError.set('Solo el Administrador General puede crear nuevas bibliotecas.');
      return;
    }
    this.limpiarMensajes();
    this.bibliotecaEditandoId.set(null);
    this.form.reset({
      nombre: '',
      direccion: '',
      ciudad: '',
      telefono: '',
      correo: '',
      horario: ''
    });
    this.mostrarFormulario.set(true);
  }

  abrirEdicion(bib: Biblioteca): void {
    if (!bib.idBiblioteca || !this.puedeGestionarBiblioteca(bib)) {
      this.mensajeError.set('No tienes permisos para editar esta biblioteca.');
      return;
    }
    this.limpiarMensajes();
    this.bibliotecaEditandoId.set(bib.idBiblioteca);
    this.form.patchValue({
      nombre: bib.nombre,
      direccion: bib.direccion,
      ciudad: bib.ciudad,
      telefono: bib.telefono,
      correo: bib.correo,
      horario: bib.horario
    });
    this.mostrarFormulario.set(true);
  }

  cancelarFormulario(): void {
    this.mostrarFormulario.set(false);
    this.bibliotecaEditandoId.set(null);
    this.form.reset();
  }

  guardar(): void {
    const idEditando = this.bibliotecaEditandoId();
    if (!idEditando && !this.puedeCrearBiblioteca()) {
      this.mensajeError.set('Solo el Administrador General puede crear nuevas bibliotecas.');
      return;
    }
    if (idEditando) {
      const bibObjetivo = this.bibliotecas().find((b) => Number(b.idBiblioteca) === Number(idEditando));
      if (bibObjetivo && !this.puedeGestionarBiblioteca(bibObjetivo)) {
        this.mensajeError.set('No tienes permisos para editar esta biblioteca.');
        return;
      }
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    const payload: Biblioteca = this.form.getRawValue();

    const peticion$ = idEditando
      ? this.bibliotecaService.actualizar(idEditando, payload)
      : this.bibliotecaService.crear(payload);

    peticion$.subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarFormulario.set(false);
        this.bibliotecaEditandoId.set(null);
        this.mensajeExito.set(
          idEditando
            ? 'Biblioteca actualizada correctamente.'
            : 'Biblioteca creada correctamente.'
        );
        this.cargarBibliotecas();
      },
      error: (err) => {
        this.guardando.set(false);
        const detalle =
          err?.error?.message ||
          err?.error ||
          'Verifica que el correo no esté duplicado y los datos sean válidos.';
        this.mensajeError.set(`No se pudo guardar la biblioteca: ${detalle}`);
      }
    });
  }

  alternarEstado(bib: Biblioteca): void {
    if (!bib.idBiblioteca || !this.puedeGestionarBiblioteca(bib)) {
      this.mensajeError.set('No tienes permisos para cambiar el estado de esta biblioteca.');
      return;
    }
    const estadoActual = (bib.estado || 'ACTIVO').toUpperCase();
    const nuevoEstado: 'ACTIVO' | 'INACTIVO' = estadoActual === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';

    this.limpiarMensajes();

    this.bibliotecaService.cambiarEstado(bib.idBiblioteca, nuevoEstado).subscribe({
      next: () => {
        this.mensajeExito.set(`Estado actualizado a ${nuevoEstado}.`);
        this.cargarBibliotecas();
      },
      error: () => {
        this.mensajeError.set('No se pudo cambiar el estado de la biblioteca.');
      }
    });
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }

  private obtenerRolActual(): string {
    if (typeof window === 'undefined' || !window.localStorage) {
      return '';
    }

    const rolDirecto =
      localStorage.getItem('rol') ||
      localStorage.getItem('role') ||
      localStorage.getItem('userRole');
    if (rolDirecto) {
      return rolDirecto.trim().toUpperCase().replace(/\s+/g, '_');
    }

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
      } catch {
        // Ignorar si no es JSON válido
      }
    }

    return '';
  }

  private obtenerIdsBibliotecasAsignadas(): number[] {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [];
    }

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
      } catch {
        // Ignorar si no es JSON válido
      }
    }

    return [];
  }
}