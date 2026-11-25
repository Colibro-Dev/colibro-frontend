import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReservaService } from '../../../../core/services/reserva.service';
import { Reserva } from '../../../../core/models/reserva.model';

@Component({
  selector: 'app-reservas-list-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './reservas-list-page.html',
  styleUrl: './reservas-list-page.scss'
})
export class ReservasListPage implements OnInit {
  private readonly reservaService = inject(ReservaService);

  reservas = signal<Reserva[]>([]);
  cargando = signal<boolean>(false);
  estadoFiltro = signal<string>('');
  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  reservasFiltradas = computed(() => {
    const estado = this.estadoFiltro().trim().toUpperCase();
    if (!estado) return this.reservas();
    return this.reservas().filter(r => (r.estado || '').toUpperCase() === estado);
  });

  ngOnInit(): void {
    this.cargarReservas();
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

  actualizarEstado(reserva: Reserva, nuevoEstado: string): void {
    if (!reserva.idReserva) return;
    this.limpiarMensajes();

    this.reservaService.cambiarEstado(reserva.idReserva, nuevoEstado).subscribe({
      next: () => {
        this.mensajeExito.set(`Reserva #${reserva.idReserva} actualizada a ${nuevoEstado}.`);
        this.cargarReservas();
      },
      error: (err) => {
        const detalle = err?.error?.message || err?.error || 'No se pudo cambiar el estado.';
        this.mensajeError.set(`Error al actualizar reserva: ${detalle}`);
      }
    });
  }

  cancelar(reserva: Reserva): void {
    if (!reserva.idReserva) return;
    const confirmado = window.confirm(`¿Deseas cancelar la reserva #${reserva.idReserva}?`);
    if (!confirmado) return;

    this.limpiarMensajes();
    this.reservaService.cancelarReserva(reserva.idReserva).subscribe({
      next: () => {
        this.mensajeExito.set(`Reserva #${reserva.idReserva} cancelada.`);
        this.cargarReservas();
      },
      error: (err) => {
        const detalle = err?.error?.message || err?.error || 'No se pudo cancelar la reserva.';
        this.mensajeError.set(`Error al cancelar reserva: ${detalle}`);
      }
    });
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }
}