import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { VentaService } from '../../../../core/services/venta.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { LibroService } from '../../../../core/services/libro.service';
import { Biblioteca } from '../../../../core/models/biblioteca.model';
import { Libro } from '../../../../core/models/libro.model';

export interface VentaItem {
  idVenta?: number;
  id_venta?: number;
  idUsuario?: number;
  id_usuario?: number;
  nombreUsuario?: string;
  idPersonal?: number;
  id_personal?: number;
  idLibro?: number;
  id_libro?: number;
  tituloLibro?: string;
  idBiblioteca?: number;
  id_biblioteca?: number;
  nombreBiblioteca?: string;
  cantidad?: number;
  total?: number;
  fechaVenta?: string;
  fecha_venta?: string;
}

@Component({
  selector: 'app-ventas-list-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './ventas-list-page.html',
  styleUrl: './ventas-list-page.scss'
})
export class VentasListPage implements OnInit {
  private readonly ventaService = inject(VentaService);
  private readonly bibliotecaService = inject(BibliotecaService);
  private readonly libroService = inject(LibroService);

  ventas = signal<VentaItem[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  libros = signal<Libro[]>([]);
  cargando = signal<boolean>(false);

  bibliotecaFiltro = signal<string>('');
  fechaFiltro = signal<string>('');

  readonly ventasFiltradas = computed(() => {
    const idBib = this.bibliotecaFiltro().trim();
    const fecha = this.fechaFiltro().trim();

    return this.ventas().filter((v) => {
      const bibId = this.obtenerIdBiblioteca(v);
      const coincideBib = !idBib || String(bibId ?? '') === idBib;

      const fechaVenta = (this.obtenerFecha(v) || '').slice(0, 10);
      const coincideFecha = !fecha || fechaVenta === fecha;

      return coincideBib && coincideFecha;
    });
  });

  ngOnInit(): void {
    this.cargarCatalogos();
    this.cargarVentas();
  }

  private cargarCatalogos(): void {
    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => this.bibliotecas.set(data ?? []),
      error: () => {}
    });

    this.libroService.listarLibros().subscribe({
      next: (data) => this.libros.set(data ?? []),
      error: () => {}
    });
  }

  cargarVentas(): void {
    this.cargando.set(true);
    this.ventaService.listarVentas().subscribe({
      next: (data) => {
        this.ventas.set((data ?? []) as unknown as VentaItem[]);
        this.cargando.set(false);
      },
      error: () => {
        this.ventas.set([]);
        this.cargando.set(false);
      }
    });
  }

  limpiarFiltros(): void {
    this.bibliotecaFiltro.set('');
    this.fechaFiltro.set('');
  }

  obtenerId(v: VentaItem): number | undefined {
    return v.idVenta ?? v.id_venta;
  }

  obtenerUsuarioLabel(v: VentaItem): string {
    if (v.nombreUsuario?.trim()) return v.nombreUsuario.trim();
    const idUsr = v.idUsuario ?? v.id_usuario;
    return idUsr != null ? `Usuario #${idUsr}` : '—';
  }

  obtenerPersonalLabel(v: VentaItem): string {
    const idEmp = v.idPersonal ?? v.id_personal;
    return idEmp != null ? `Personal #${idEmp}` : '—';
  }

  obtenerIdBiblioteca(v: VentaItem): number | undefined {
    if (v.idBiblioteca != null || v.id_biblioteca != null) {
      return Number(v.idBiblioteca ?? v.id_biblioteca);
    }
    const idLib = v.idLibro ?? v.id_libro;
    const libro = this.libros().find((l) => Number(l.idLibro) === Number(idLib));
    return libro?.idBiblioteca != null ? Number(libro.idBiblioteca) : undefined;
  }

  obtenerBibliotecaLabel(v: VentaItem): string {
    if (v.nombreBiblioteca?.trim()) return v.nombreBiblioteca.trim();
    const idBib = this.obtenerIdBiblioteca(v);
    if (idBib == null) return '—';
    const bib = this.bibliotecas().find((b) => Number(b.idBiblioteca) === idBib);
    return bib?.nombre ?? `Biblioteca #${idBib}`;
  }

  obtenerLibroLabel(v: VentaItem): string {
    if (v.tituloLibro?.trim()) return v.tituloLibro.trim();
    const idLib = v.idLibro ?? v.id_libro;
    if (idLib == null) return '—';
    const libro = this.libros().find((l) => Number(l.idLibro) === Number(idLib));
    return libro?.titulo ?? `Libro #${idLib}`;
  }

  obtenerFecha(v: VentaItem): string {
    return v.fechaVenta ?? v.fecha_venta ?? '—';
  }
}