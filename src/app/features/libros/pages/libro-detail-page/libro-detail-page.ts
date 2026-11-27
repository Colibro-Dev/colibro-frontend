import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LibroService } from '../../../../core/services/libro.service';
import { ReservaService } from '../../../../core/services/reserva.service';
import { VentaService } from '../../../../core/services/venta.service';
import { Libro } from '../../../../core/models/libro.model';
import { obtenerPermisosPorRol } from '../../../../core/auth/role-permissions';
import { ModalDialogComponent } from '../../../../shared/ui/molecules/modal-dialog/modal-dialog';

export interface RegistroUsuarioMovimiento {
  id: string;
  titulo: string;
  usuarioInfo?: string;
  estado?: string;
  fecha?: string;
  cantidad: number;
  total?: number;
  raw: Record<string, unknown>;
}

@Component({
  selector: 'app-libro-detail-page',
  standalone: true,
  imports: [CommonModule, RouterLink, ModalDialogComponent],
  templateUrl: './libro-detail-page.html',
  styleUrl: './libro-detail-page.scss'
})
export class LibroDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly libroService = inject(LibroService);
  private readonly reservaService = inject(ReservaService);
  private readonly ventaService = inject(VentaService);

  libro = signal<Libro | null>(null);
  cargando = signal<boolean>(false);
  error = signal<string | null>(null);

  cantidadReservasLibro = signal<number | null>(null);
  cantidadComprasLibro = signal<number | null>(null);
  consultandoReservas = signal<boolean>(false);
  consultandoCompras = signal<boolean>(false);

  listaReservasLibro = signal<RegistroUsuarioMovimiento[]>([]);
  listaComprasLibro = signal<RegistroUsuarioMovimiento[]>([]);
  modalTipo = signal<'reservas' | 'compras' | null>(null);

  readonly permisos = computed(() => obtenerPermisosPorRol());

  // Solo id_rol = 1 (ADMINISTRADOR_GENERAL) consulta reservas y compras en modal
  readonly esSuperAdmin = computed(() => {
    const p = this.permisos() as unknown as Record<string, unknown>;
    const idRol = Number(p['idRol'] ?? p['id_rol'] ?? p['rolId'] ?? 0);
    if (idRol === 1) return true;
    if (idRol === 4) return false;

    const rol = String(p['rol'] ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    return (
      rol === 'ADMINISTRADOR_GENERAL' ||
      rol === 'ADMIN_GENERAL' ||
      rol === 'SUPER_ADMIN' ||
      rol === 'SUPERADMIN' ||
      rol === 'ROLE_SUPER_ADMIN'
    );
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = Number(idParam);

    if (!idParam || Number.isNaN(id)) {
      this.error.set('El identificador del libro no es válido.');
      return;
    }

    this.cargarLibro(id);
  }

  cargarLibro(id: number): void {
    this.cargando.set(true);
    this.error.set(null);

    const svc = this.libroService as unknown as Record<string, ((...args: any[]) => any) | undefined>;
    const fnPorId =
      svc['obtenerPorId'] ??
      svc['obtenerLibro'] ??
      svc['obtener'] ??
      svc['buscarPorId'] ??
      svc['consultarPorId'] ??
      svc['porId'] ??
      svc['getById'] ??
      svc['getLibro'];

    if (typeof fnPorId === 'function') {
      fnPorId.call(this.libroService, id).subscribe({
        next: (data: Libro) => {
          this.libro.set(data);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se encontró el libro solicitado o ocurrió un error al consultarlo.');
          this.cargando.set(false);
        }
      });
      return;
    }

    const fnListar = svc['listarLibros'] ?? svc['listarTodas'] ?? svc['listar'];
    if (typeof fnListar === 'function') {
      fnListar.call(this.libroService).subscribe({
        next: (lista: Libro[]) => {
          const encontrado = (lista ?? []).find((l) => {
            const raw = l as unknown as Record<string, unknown>;
            const lId = Number(l.idLibro ?? raw['id'] ?? raw['id_libro'] ?? 0);
            return lId === id;
          });
          if (encontrado) {
            this.libro.set(encontrado);
          } else {
            this.error.set('No se encontró el libro solicitado.');
          }
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se encontró el libro solicitado o ocurrió un error al consultarlo.');
          this.cargando.set(false);
        }
      });
      return;
    }

    this.error.set('No se encontró el método de consulta en LibroService.');
    this.cargando.set(false);
  }

  solicitarReserva(): void {
    const id = this.libro()?.idLibro ?? this.route.snapshot.paramMap.get('id');
    this.router.navigate(['/reservas/nueva'], { queryParams: id ? { libro: id } : {} });
  }

  registrarCompra(): void {
    const id = this.libro()?.idLibro ?? this.route.snapshot.paramMap.get('id');
    this.router.navigate(['/ventas/nueva'], { queryParams: id ? { libro: id } : {} });
  }

  consultarReservasLibro(): void {
    if (!this.esSuperAdmin()) return;
    const idLibro = this.obtenerIdLibroActual();
    if (!idLibro) return;

    const fuente$ = this.obtenerObservableLista(this.reservaService, [
      'listarTodas',
      'listarReservas',
      'listar',
      'obtenerTodas',
      'obtenerTodos'
    ]);
    if (!fuente$) return;

    this.consultandoReservas.set(true);
    fuente$.subscribe({
      next: (lista: unknown[]) => {
        const registros = this.mapearRegistrosUsuario(lista, idLibro, 'Reserva');
        this.listaReservasLibro.set(registros);
        this.cantidadReservasLibro.set(this.sumarUnidades(registros));
        this.consultandoReservas.set(false);
        this.modalTipo.set('reservas');
      },
      error: () => {
        this.consultandoReservas.set(false);
        this.listaReservasLibro.set([]);
        this.modalTipo.set('reservas');
      }
    });
  }

  consultarComprasLibro(): void {
    if (!this.esSuperAdmin()) return;
    const idLibro = this.obtenerIdLibroActual();
    if (!idLibro) return;

    const fuente$ = this.obtenerObservableLista(this.ventaService, [
      'listarTodas',
      'listarVentas',
      'listarCompras',
      'listar',
      'obtenerTodas',
      'obtenerTodos'
    ]);
    if (!fuente$) return;

    this.consultandoCompras.set(true);
    fuente$.subscribe({
      next: (lista: unknown[]) => {
        const registros = this.mapearRegistrosUsuario(lista, idLibro, 'Compra');
        this.listaComprasLibro.set(registros);
        this.cantidadComprasLibro.set(this.sumarUnidades(registros));
        this.consultandoCompras.set(false);
        this.modalTipo.set('compras');
      },
      error: () => {
        this.consultandoCompras.set(false);
        this.listaComprasLibro.set([]);
        this.modalTipo.set('compras');
      }
    });
  }

  cerrarModalMovimientos(): void {
    this.modalTipo.set(null);
  }

  entradasDetalle(item: Record<string, unknown>): { clave: string; valor: string }[] {
    return Object.entries(item)
      .filter(([, val]) => val !== null && val !== undefined && val !== '')
      .map(([clave, val]) => ({
        clave,
        valor: typeof val === 'object' ? JSON.stringify(val) : String(val)
      }));
  }

  private obtenerIdLibroActual(): number {
    return Number(this.libro()?.idLibro ?? this.route.snapshot.paramMap.get('id') ?? 0);
  }

  private obtenerObservableLista(servicio: unknown, nombresMetodos: string[]) {
    const obj = servicio as Record<string, (() => any) | undefined>;
    for (const nombre of nombresMetodos) {
      const fn = obj[nombre];
      if (typeof fn === 'function') {
        return fn.call(servicio);
      }
    }
    return null;
  }

  private extraerInfoUsuario(item: Record<string, unknown>): string | undefined {
    const usrObj =
      (item['usuario'] as Record<string, unknown> | undefined) ??
      (item['cliente'] as Record<string, unknown> | undefined) ??
      (item['user'] as Record<string, unknown> | undefined);

    const nombre =
      (typeof item['nombreUsuario'] === 'string' && item['nombreUsuario'].trim()) ||
      (typeof item['usuarioNombre'] === 'string' && item['usuarioNombre'].trim()) ||
      (typeof item['clienteNombre'] === 'string' && item['clienteNombre'].trim()) ||
      (typeof item['nombreCliente'] === 'string' && item['nombreCliente'].trim()) ||
      (typeof usrObj?.['nombre'] === 'string' && usrObj['nombre'].trim()) ||
      (typeof usrObj?.['nombreCompleto'] === 'string' && usrObj['nombreCompleto'].trim()) ||
      (typeof usrObj?.['username'] === 'string' && usrObj['username'].trim()) ||
      '';

    const correo =
      (typeof item['correo'] === 'string' && item['correo'].trim()) ||
      (typeof item['email'] === 'string' && item['email'].trim()) ||
      (typeof item['correoUsuario'] === 'string' && item['correoUsuario'].trim()) ||
      (typeof usrObj?.['correo'] === 'string' && usrObj['correo'].trim()) ||
      (typeof usrObj?.['email'] === 'string' && usrObj['email'].trim()) ||
      '';

    const idUsr =
      item['idUsuario'] ??
      item['usuarioId'] ??
      item['idCliente'] ??
      usrObj?.['idUsuario'] ??
      usrObj?.['id'] ??
      '';

    const partes: string[] = [];
    if (nombre) partes.push(nombre);
    if (correo) partes.push(`(${correo})`);
    if (!nombre && idUsr !== '') partes.push(`Usuario #${idUsr}`);
    else if (idUsr !== '') partes.push(`ID: ${idUsr}`);

    return partes.length > 0 ? partes.join(' ') : undefined;
  }

  private mapearRegistrosUsuario(
    lista: unknown[] | null | undefined,
    idLibro: number,
    prefijo: string
  ): RegistroUsuarioMovimiento[] {
    return (lista ?? [])
      .filter((entry: unknown) => {
        const item = entry as Record<string, unknown>;
        const libroObj = item['libro'] as Record<string, unknown> | undefined;
        const entryId = Number(
          item['idLibro'] ?? item['libroId'] ?? libroObj?.['idLibro'] ?? libroObj?.['id'] ?? 0
        );
        return entryId === idLibro;
      })
      .map((entry: unknown, idx: number) => {
        const item = entry as Record<string, unknown>;
        const idRaw = item['idReserva'] ?? item['idVenta'] ?? item['id'] ?? idx + 1;
        const cantRaw = Number(item['cantidad'] ?? item['unidades'] ?? 1);
        const cantidad = Number.isNaN(cantRaw) || cantRaw <= 0 ? 1 : cantRaw;
        const totalRaw = Number(item['total'] ?? item['valorTotal'] ?? item['precioTotal']);
        const total = Number.isNaN(totalRaw) ? undefined : totalRaw;
        const estado =
          typeof item['estado'] === 'string' && item['estado'].trim()
            ? item['estado'].trim()
            : undefined;
        const fechaRaw =
          item['fechaReserva'] ?? item['fechaVenta'] ?? item['fecha'] ?? item['createdAt'];
        const fecha = fechaRaw != null ? String(fechaRaw) : undefined;
        const usuarioInfo = this.extraerInfoUsuario(item);

        return {
          id: `${prefijo}-${idRaw}-${idx}`,
          titulo: `${prefijo} #${idRaw}`,
          usuarioInfo,
          estado,
          fecha,
          cantidad,
          total,
          raw: item
        };
      });
  }

  private sumarUnidades(registros: RegistroUsuarioMovimiento[]): number {
    return registros.reduce((acc, reg) => acc + reg.cantidad, 0);
  }
}