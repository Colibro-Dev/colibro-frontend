import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { UsuarioService } from '../../../../core/services/usuario.service';
import { ReservaService } from '../../../../core/services/reserva.service';
import { VentaService } from '../../../../core/services/venta.service';
import { LibroService } from '../../../../core/services/libro.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Usuario } from '../../../../core/models/usuario.model';
import { Libro } from '../../../../core/models/libro.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';
import { obtenerPermisosPorRol } from '../../../../core/auth/role-permissions';
import { ModalDialogComponent } from '../../../../shared/ui/molecules/modal-dialog/modal-dialog';

interface MovimientoBibliotecaUsuario {
  id: string;
  tipo: 'Reserva' | 'Compra';
  libro: string;
  biblioteca: string;
  estado?: string;
  fecha?: string;
  cantidad: number;
  total?: number;
}

@Component({
  selector: 'app-usuarios-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ModalDialogComponent],
  templateUrl: './usuarios-page.html',
  styleUrl: './usuarios-page.scss'
})
export class UsuariosPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly usuarioService = inject(UsuarioService);
  private readonly reservaService = inject(ReservaService);
  private readonly ventaService = inject(VentaService);
  private readonly libroService = inject(LibroService);
  private readonly bibliotecaService = inject(BibliotecaService);

  usuarios = signal<Usuario[]>([]);
  libros = signal<Libro[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  reservasRaw = signal<Record<string, unknown>[]>([]);
  ventasRaw = signal<Record<string, unknown>[]>([]);

  cargando = signal<boolean>(false);
  guardando = signal<boolean>(false);
  mostrarFormulario = signal<boolean>(false);
  busqueda = signal<string>('');
  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  usuarioSeleccionado = signal<Usuario | null>(null);
  reservasUsuarioBiblioteca = signal<MovimientoBibliotecaUsuario[]>([]);
  comprasUsuarioBiblioteca = signal<MovimientoBibliotecaUsuario[]>([]);
  cargandoMovimientos = signal<boolean>(false);

  readonly permisos = computed(() => obtenerPermisosPorRol());

  readonly esFuncionario = computed(() => {
    const p = this.permisos();
    return p.idRol === 3 || p.esFuncionario || String(p.rol).toUpperCase() === 'FUNCIONARIO';
  });

  readonly idBibliotecaFuncionario = computed<number | undefined>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return undefined;

    const directo =
      localStorage.getItem('idBiblioteca') ??
      localStorage.getItem('id_biblioteca') ??
      localStorage.getItem('bibliotecaId');
    if (directo && !Number.isNaN(Number(directo)) && Number(directo) > 0) {
      return Number(directo);
    }

    const claves = ['usuario', 'user', 'auth', 'session', 'colibro_user'];
    for (const clave of claves) {
      const raw = localStorage.getItem(clave);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const usr = (parsed['usuario'] as Record<string, unknown> | undefined) ?? parsed;
        const bibObj = usr['biblioteca'] as Record<string, unknown> | undefined;

        const candidato =
          usr['idBiblioteca'] ??
          usr['id_biblioteca'] ??
          usr['bibliotecaId'] ??
          usr['idBibliotecaAsignada'] ??
          usr['id_biblioteca_asignada'] ??
          bibObj?.['idBiblioteca'] ??
          bibObj?.['id'] ??
          parsed['idBiblioteca'] ??
          parsed['id_biblioteca'];

        if (candidato != null && !Number.isNaN(Number(candidato)) && Number(candidato) > 0) {
          return Number(candidato);
        }

        const lista = this.usuarios();
        const coincidencia = lista.find((u) => {
          const r = u as unknown as Record<string, unknown>;
          const mismoId =
            usr['idUsuario'] != null &&
            u.idUsuario != null &&
            Number(u.idUsuario) === Number(usr['idUsuario']);
          const mismoCorreo =
            typeof usr['correo'] === 'string' &&
            u.correo?.toLowerCase() === usr['correo'].toLowerCase();
          return mismoId || mismoCorreo || Boolean(r['idBiblioteca'] ?? r['id_biblioteca']);
        });
        if (coincidencia) {
          const cRaw = coincidencia as unknown as Record<string, unknown>;
          const idBib = cRaw['idBiblioteca'] ?? cRaw['id_biblioteca'] ?? cRaw['bibliotecaId'];
          if (idBib != null && !Number.isNaN(Number(idBib)) && Number(idBib) > 0) {
            return Number(idBib);
          }
        }
      } catch {}
    }

    return undefined;
  });

  readonly nombreBibliotecaFuncionario = computed(() => {
    const idBib = this.idBibliotecaFuncionario();
    if (!idBib) return 'No asignada';
    const bib = this.bibliotecas().find((b) => Number(b.idBiblioteca) === idBib);
    return bib?.nombre || `Biblioteca #${idBib}`;
  });

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    correo: ['', [Validators.required, Validators.email]],
    telefono: [''],
    rol: ['LECTOR']
  });

  usuariosFiltrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    if (!texto) return this.usuarios();

    return this.usuarios().filter((u) => {
      const raw = u as unknown as Record<string, unknown>;
      const cedula = String(
        raw['cedula'] ?? raw['documento'] ?? raw['numeroDocumento'] ?? raw['identificacion'] ?? ''
      ).toLowerCase();
      return (
        (u.nombre || '').toLowerCase().includes(texto) ||
        (u.correo || '').toLowerCase().includes(texto) ||
        (u.rol || '').toLowerCase().includes(texto) ||
        cedula.includes(texto)
      );
    });
  });

  ngOnInit(): void {
    this.cargarUsuarios();
    this.cargarContextoBibliotecaYMovimientos();
  }

  obtenerCedulaUsuario(u: Usuario): string {
    const raw = u as unknown as Record<string, unknown>;
    const doc = raw['cedula'] ?? raw['documento'] ?? raw['numeroDocumento'] ?? raw['identificacion'];
    return doc != null && String(doc).trim() !== '' ? String(doc).trim() : '—';
  }

  cargarUsuarios(): void {
    this.cargando.set(true);
    this.limpiarMensajes();

    this.usuarioService.listarUsuarios().subscribe({
      next: (data) => {
        this.usuarios.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.mensajeError.set('No se pudieron cargar los usuarios.');
        this.cargando.set(false);
      }
    });
  }

  private cargarContextoBibliotecaYMovimientos(): void {
    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => this.bibliotecas.set(data ?? []),
      error: () => {}
    });

    this.libroService.listarLibros().subscribe({
      next: (data) => this.libros.set(data ?? []),
      error: () => {}
    });

    const resSvc = this.reservaService as unknown as Record<string, (() => any) | undefined>;
    const fnReservas = resSvc['listarReservas'] ?? resSvc['listarTodas'] ?? resSvc['listar'];
    if (typeof fnReservas === 'function') {
      fnReservas.call(this.reservaService).subscribe({
        next: (lista: unknown[]) => this.reservasRaw.set((lista ?? []) as Record<string, unknown>[]),
        error: () => {}
      });
    }

    const vtaSvc = this.ventaService as unknown as Record<string, (() => any) | undefined>;
    const fnVentas = vtaSvc['listarVentas'] ?? vtaSvc['listarTodas'] ?? vtaSvc['listar'];
    if (typeof fnVentas === 'function') {
      fnVentas.call(this.ventaService).subscribe({
        next: (lista: unknown[]) => this.ventasRaw.set((lista ?? []) as Record<string, unknown>[]),
        error: () => {}
      });
    }
  }

  abrirMovimientosUsuario(usuario: Usuario): void {
    if (!this.esFuncionario()) return;
    this.usuarioSeleccionado.set(usuario);
    this.cargandoMovimientos.set(true);

    const idUsuario = Number(
      usuario.idUsuario ?? (usuario as unknown as Record<string, unknown>)['id'] ?? 0
    );
    const idBibAsignada = this.idBibliotecaFuncionario();

    const reservas = this.filtrarMovimientosPorUsuarioYBiblioteca(
      this.reservasRaw(),
      idUsuario,
      idBibAsignada,
      'Reserva'
    );
    const compras = this.filtrarMovimientosPorUsuarioYBiblioteca(
      this.ventasRaw(),
      idUsuario,
      idBibAsignada,
      'Compra'
    );

    this.reservasUsuarioBiblioteca.set(reservas);
    this.comprasUsuarioBiblioteca.set(compras);
    this.cargandoMovimientos.set(false);
  }

  cerrarMovimientosUsuario(): void {
    this.usuarioSeleccionado.set(null);
  }

  private filtrarMovimientosPorUsuarioYBiblioteca(
    registros: Record<string, unknown>[],
    idUsuario: number,
    idBibAsignada: number | undefined,
    tipo: 'Reserva' | 'Compra'
  ): MovimientoBibliotecaUsuario[] {
    return registros
      .filter((item) => {
        const usrObj = item['usuario'] as Record<string, unknown> | undefined;
        const regIdUsuario = Number(
          item['idUsuario'] ??
            item['id_usuario'] ??
            item['usuarioId'] ??
            usrObj?.['idUsuario'] ??
            usrObj?.['id'] ??
            0
        );
        if (regIdUsuario !== idUsuario) return false;

        if (idBibAsignada != null && idBibAsignada > 0) {
          const regIdBib = this.obtenerIdBibliotecaMovimiento(item);
          return regIdBib === idBibAsignada;
        }

        return true;
      })
      .map((item, idx) => {
        const idLib = this.obtenerIdLibroMovimiento(item);
        const libroObj = this.libros().find((l) => Number(l.idLibro) === idLib);
        const idBib = this.obtenerIdBibliotecaMovimiento(item);
        const bibObj = this.bibliotecas().find((b) => Number(b.idBiblioteca) === idBib);

        const cantRaw = Number(item['cantidad'] ?? item['unidades'] ?? 1);
        const cantidad = Number.isNaN(cantRaw) || cantRaw <= 0 ? 1 : cantRaw;
        const totalRaw = Number(item['total'] ?? item['valorTotal'] ?? item['precioTotal']);
        const total = Number.isNaN(totalRaw) ? undefined : totalRaw;
        const fechaRaw =
          item['fechaReserva'] ?? item['fechaVenta'] ?? item['fecha'] ?? item['createdAt'];

        return {
          id: `${tipo}-${idx}-${item['id'] ?? item['idReserva'] ?? item['idVenta'] ?? idx}`,
          tipo,
          libro:
            String(item['tituloLibro'] ?? item['nombreLibro'] ?? libroObj?.titulo ?? '') ||
            (idLib ? `Libro #${idLib}` : '—'),
          biblioteca:
            String(item['nombreBiblioteca'] ?? bibObj?.nombre ?? '') ||
            (idBib ? `Biblioteca #${idBib}` : '—'),
          estado: typeof item['estado'] === 'string' ? item['estado'] : undefined,
          fecha: fechaRaw != null ? String(fechaRaw) : undefined,
          cantidad,
          total
        };
      });
  }

  private obtenerIdLibroMovimiento(item: Record<string, unknown>): number {
    const libroObj = item['libro'] as Record<string, unknown> | undefined;
    return Number(
      item['idLibro'] ?? item['id_libro'] ?? item['libroId'] ?? libroObj?.['idLibro'] ?? libroObj?.['id'] ?? 0
    );
  }

  private obtenerIdBibliotecaMovimiento(item: Record<string, unknown>): number {
    const bibObj = item['biblioteca'] as Record<string, unknown> | undefined;
    const directa = Number(
      item['idBiblioteca'] ??
        item['id_biblioteca'] ??
        item['bibliotecaId'] ??
        bibObj?.['idBiblioteca'] ??
        bibObj?.['id'] ??
        0
    );
    if (directa > 0) return directa;

    const idLib = this.obtenerIdLibroMovimiento(item);
    const libro = this.libros().find((l) => Number(l.idLibro) === idLib);
    return Number(libro?.idBiblioteca ?? 0);
  }

  abrirFormulario(): void {
    this.limpiarMensajes();
    this.form.reset({
      nombre: '',
      correo: '',
      telefono: '',
      rol: 'LECTOR'
    });
    this.mostrarFormulario.set(true);
  }

  cancelarFormulario(): void {
    this.mostrarFormulario.set(false);
    this.form.reset();
  }

  registrarUsuario(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    const raw = this.form.getRawValue();
    this.usuarioService
      .crearUsuario({
        nombre: raw.nombre.trim(),
        correo: raw.correo.trim(),
        telefono: raw.telefono?.trim() || undefined,
        rol: raw.rol || 'LECTOR'
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.mostrarFormulario.set(false);
          this.mensajeExito.set('Usuario registrado correctamente.');
          this.cargarUsuarios();
        },
        error: (err) => {
          this.guardando.set(false);
          const detalle = err?.error?.message || err?.error || 'Verifica que el correo no esté duplicado.';
          this.mensajeError.set(`No se pudo registrar el usuario: ${detalle}`);
        }
      });
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }
}