import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { VentaService } from '../../../../core/services/venta.service';
import { Venta } from '../../../../core/models/venta.model';

@Component({
  selector: 'app-ventas-list-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './ventas-list-page.html',
  styleUrl: './ventas-list-page.scss'
})
export class VentasListPage implements OnInit {
  private readonly ventaService = inject(VentaService);

  ventas = signal<Venta[]>([]);
  cargando = signal<boolean>(false);
  busqueda = signal<string>('');
  error = signal<string | null>(null);

  ventasFiltradas = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    if (!texto) return this.ventas();

    return this.ventas().filter(v =>
      (v.tituloLibro || '').toLowerCase().includes(texto) ||
      (v.nombreBiblioteca || '').toLowerCase().includes(texto) ||
      (v.nombreUsuario || '').toLowerCase().includes(texto) ||
      String(v.idVenta || '').includes(texto)
    );
  });

  recaudacionTotal = computed(() =>
    this.ventasFiltradas().reduce((acc, v) => acc + (v.total ?? (v.precioUnitario ?? 0) * v.cantidad), 0)
  );

  ngOnInit(): void {
    this.cargarVentas();
  }

  cargarVentas(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.ventaService.listarVentas().subscribe({
      next: (data) => {
        this.ventas.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar el historial de ventas.');
        this.cargando.set(false);
      }
    });
  }
}