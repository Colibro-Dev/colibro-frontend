export type EstadoReserva = 'PENDIENTE' | 'CONFIRMADA' | 'CANCELADA' | 'DEVUELTA' | string;

export interface Reserva {
  idReserva?: number;
  idUsuario: number;
  nombreUsuario?: string;
  idLibro: number;
  tituloLibro?: string;
  idBiblioteca: number;
  nombreBiblioteca?: string;
  cantidad: number;
  fechaReserva?: string;
  fechaDevolucion?: string;
  estado?: EstadoReserva;
}

export interface CrearReservaRequest {
  idUsuario: number;
  idLibro: number;
  idBiblioteca: number;
  cantidad: number;
  fechaDevolucion?: string;
}