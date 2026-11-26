import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReservaService } from '../../../../core/services/reserva.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { LibroService } from '../../../../core/services/libro.service';
import { Reserva } from '../../../../core/models/reserva.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';
import { Libro } from '../../../../core/models/libro.model';

@Component({
  selector: 'app-reservas-list-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './reservas-list-page.html',
  styleUrls: ['./reservas-list-page.scss']
})
export class ReservasListPage implements OnInit {
  private readonly reservaService = inject(ReservaService);
  private readonly bibliotecaService = inject(BibliotecaService);
  private readonly libroService = inject(LibroService);

  reservas = signal<Reserva[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  libros = signal<Libro[]>([]);
  cargando = signal<boolean>(false);
  estadoFiltro = signal<string>('');
  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  reservasFiltradas = computed(() => {
    const estado = this.estadoFiltro().trim().toUpperCase();
    if (!estado) return this.reservas();
    return this.reservas().filter(r => this.obtenerEstado(r).toUpperCase() === estado);
  });

  ngOnInit(): void {
    this.cargarCatalogosAuxiliares();
    this.cargarReservas();
  }

  private cargarCatalogosAuxiliares(): void {
    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => this.bibliotecas.set(data ?? []),
      error: () => {}
    });

    this.libroService.listarLibros().subscribe({
      next: (data) => this.libros.set(data ?? []),
      error: () => {}
    });
  }

  cargarReservas(): void {
    this.cargando.set(true);
    this.limpiarMensajes();

    this.reservaService.listarReservas().subscribe({
      next: (data) => {
        this.reservas.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.mensajeError.set('No se pudieron cargar las reservas.');
        this.cargando.set(false);
      }
    });
  }

  private asRecord(obj: unknown): Record<string, unknown> {
    return (obj ?? {}) as Record<string, unknown>;
  }

  private limpiarTexto(valor: unknown): string | undefined {
    if (valor === undefined || valor === null) return undefined;
    const str = String(valor).trim();
    if (!str || str === 'undefined' || str === 'null') return undefined;
    return str;
  }

  obtenerId(reserva: Reserva): number | undefined {
    const raw = this.asRecord(reserva);
    const val = this.limpiarTexto(reserva.idReserva ?? raw['id_reserva'] ?? raw['id']);
    return val !== undefined ? Number(val) : undefined;
  }

  obtenerIdLibro(reserva: Reserva): number | undefined {
    const raw = this.asRecord(reserva);
    const val = this.limpiarTexto(
      reserva.idLibro ?? raw['id_libro'] ?? raw['libroId'] ?? raw['libro_id']
    );
    return val !== undefined ? Number(val) : undefined;
  }

  obtenerIdUsuario(reserva: Reserva): number | undefined {
    const raw = this.asRecord(reserva);
    const val = this.limpiarTexto(
      reserva.idUsuario ?? raw['id_usuario'] ?? raw['usuarioId'] ?? raw['usuario_id']
    );
    return val !== undefined ? Number(val) : undefined;
  }

  obtenerEstado(reserva: Reserva): string {
    return (this.limpiarTexto(reserva.estado) || 'ACTIVA').toUpperCase();
  }

  obtenerFechaExpiracion(reserva: Reserva): string {
    const raw = this.asRecord(reserva);
    const fecha =
      this.limpiarTexto(reserva.fechaExpiracion) ??
      this.limpiarTexto(raw['fecha_expiracion']) ??
      this.limpiarTexto(reserva.fechaDevolucion) ??
      this.limpiarTexto(raw['fecha_devolucion']);
    return fecha ?? '—';
  }

  obtenerLibroLabel(reserva: Reserva): string {
    const raw = this.asRecord(reserva);
    const tituloDirecto = this.limpiarTexto(reserva.tituloLibro);
    if (tituloDirecto) return tituloDirecto;

    const idLib = this.obtenerIdLibro(reserva);
    if (idLib !== undefined && !Number.isNaN(idLib)) {
      const encontrado = this.libros().find(l => {
        const lRaw = this.asRecord(l);
        const lid = this.limpiarTexto(l.idLibro ?? lRaw['id_libro'] ?? lRaw['id']);
        return lid !== undefined && Number(lid) === idLib;
      });
      const titulo = this.limpiarTexto(encontrado?.titulo);
      if (titulo) return titulo;
      return `Libro #${idLib}`;
    }

    const fallbackId = this.limpiarTexto(raw['id_libro'] ?? raw['idLibro']);
    return fallbackId !== undefined ? `Libro #${fallbackId}` : '—';
  }

  obtenerBibliotecaLabel(reserva: Reserva): string {
    const raw = this.asRecord(reserva);

    const nombreDirecto =
      this.limpiarTexto(reserva.nombreBiblioteca) ??
      this.limpiarTexto(raw['nombre_biblioteca']) ??
      this.limpiarTexto(this.asRecord(raw['biblioteca'])['nombre']);
    if (nombreDirecto) return nombreDirecto;

    const idLib = this.obtenerIdLibro(reserva);
    if (idLib !== undefined && !Number.isNaN(idLib)) {
      const libro = this.libros().find((l) => {
        const lRaw = this.asRecord(l);
        const lid = this.limpiarTexto(l.idLibro ?? lRaw['id_libro'] ?? lRaw['id']);
        return lid !== undefined && Number(lid) === idLib;
      });

      if (libro) {
        const lRaw = this.asRecord(libro);
        const bibObj = this.asRecord(lRaw['biblioteca']);

        const nombreEnLibro =
          this.limpiarTexto(libro.nombreBiblioteca) ??
          this.limpiarTexto(lRaw['nombre_biblioteca']) ??
          this.limpiarTexto(bibObj['nombre']);
        if (nombreEnLibro) return nombreEnLibro;

        const idBibStr = this.limpiarTexto(
          libro.idBiblioteca ??
            lRaw['id_biblioteca'] ??
            lRaw['bibliotecaId'] ??
            bibObj['idBiblioteca'] ??
            bibObj['id']
        );

        if (idBibStr !== undefined) {
          const bib = this.bibliotecas().find(
            (b) => b.idBiblioteca !== undefined && Number(b.idBiblioteca) === Number(idBibStr)
          );
          return this.limpiarTexto(bib?.nombre) ?? `Biblioteca #${idBibStr}`;
        }
      }
    }

    const directBibStr = this.limpiarTexto(
      raw['idBiblioteca'] ?? raw['id_biblioteca'] ?? raw['bibliotecaId']
    );
    if (directBibStr !== undefined) {
      const bib = this.bibliotecas().find(
        (b) => b.idBiblioteca !== undefined && Number(b.idBiblioteca) === Number(directBibStr)
      );
      return this.limpiarTexto(bib?.nombre) ?? `Biblioteca #${directBibStr}`;
    }

    return '—';
  }

  obtenerUsuarioLabel(reserva: Reserva): string {
    const raw = this.asRecord(reserva);
    const nombreDirecto = this.limpiarTexto(reserva.nombreUsuario);
    if (nombreDirecto) return nombreDirecto;

    const idUsr = this.obtenerIdUsuario(reserva);
    if (idUsr !== undefined && !Number.isNaN(idUsr)) {
      return `Usuario #${idUsr}`;
    }

    const fallbackUsr = this.limpiarTexto(raw['id_usuario'] ?? raw['idUsuario']);
    return fallbackUsr !== undefined ? `Usuario #${fallbackUsr}` : '—';
  }

  actualizarEstado(reserva: Reserva, nuevoEstado: string): void {
    const id = this.obtenerId(reserva);
    if (!id) return;
    this.limpiarMensajes();

    this.reservaService.cambiarEstado(id, nuevoEstado).subscribe({
      next: () => {
        this.mensajeExito.set(`Reserva #${id} actualizada a ${nuevoEstado}.`);
        this.cargarReservas();
      },
      error: (err) => {
        const detalle =
          err?.error?.message || err?.error || 'No se pudo cambiar el estado.';
        this.mensajeError.set(`Error al actualizar reserva: ${detalle}`);
      }
    });
  }

  cancelar(reserva: Reserva): void {
    const id = this.obtenerId(reserva);
    if (!id) return;
    const confirmado = window.confirm(`¿Deseas cancelar la reserva #${id}?`);
    if (!confirmado) return;

    this.limpiarMensajes();
    this.reservaService.cancelarReserva(id).subscribe({
      next: () => {
        this.mensajeExito.set(`Reserva #${id} cancelada.`);
        this.cargarReservas();
      },
      error: (err) => {
        const detalle =
          err?.error?.message || err?.error || 'No se pudo cancelar la reserva.';
        this.mensajeError.set(`Error al cancelar reserva: ${detalle}`);
      }
    });
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }

  readonly rolActual = computed(() => {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    const raw =
      localStorage.getItem('rol') ||
      localStorage.getItem('role') ||
      localStorage.getItem('userRole') ||
      '';
    if (raw) return raw.trim().toUpperCase().replace(/\s+/g, '_');

    for (const clave of ['usuario', 'user', 'auth', 'session', 'colibro_user']) {
      const item = localStorage.getItem(clave);
      if (!item) continue;
      try {
        const obj = JSON.parse(item) as Record<string, unknown>;
        const rol = obj['rol'] ?? obj['role'] ?? (obj['usuario'] as Record<string, unknown> | undefined)?.['rol'];
        if (typeof rol === 'string' && rol.trim()) {
          return rol.trim().toUpperCase().replace(/\s+/g, '_');
        }
      } catch {}
    }
    return '';
  });

  readonly idUsuarioActual = computed<number | undefined>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return undefined;
    for (const clave of ['usuario', 'user', 'auth', 'session', 'colibro_user']) {
      const item = localStorage.getItem(clave);
      if (!item) continue;
      try {
        const obj = JSON.parse(item) as Record<string, unknown>;
        const usr = (obj['usuario'] as Record<string, unknown> | undefined) ?? obj;
        const id = usr['idUsuario'] ?? usr['id_usuario'] ?? usr['id'];
        if (id != null && !Number.isNaN(Number(id))) return Number(id);
      } catch {}
    }
    return undefined;
  });

  readonly esOperadorReservas = computed(() => {
    const r = this.rolActual();
    return (
      r === 'FUNCIONARIO' ||
      r === 'ADMINISTRADOR_BIBLIOTECA' ||
      r === 'ADMIN_BIBLIOTECA' ||
      r === 'SUPER_ADMIN' ||
      r === 'SUPERADMIN' ||
      r === 'ADMIN_GENERAL'
    );
  });

  readonly reservasVisiblesPorRol = computed(() => {
    const lista = this.reservas();
    if (this.esOperadorReservas()) return lista;

    const miId = this.idUsuarioActual();
    if (miId === undefined) return lista;
    return lista.filter((r) => this.obtenerIdUsuario(r) === miId);
  });
}