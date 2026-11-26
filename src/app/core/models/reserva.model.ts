export type EstadoReserva =
  | 'ACTIVA'
  | 'PENDIENTE'
  | 'CONFIRMADA'
  | 'CANCELADA'
  | 'DEVUELTA'
  | string;

export interface Reserva {
  idReserva?: number;
  id_reserva?: number;
  id?: number;

  estado?: EstadoReserva;

  fechaReserva?: string;
  fecha_reserva?: string;
  fechaExpiracion?: string;
  fecha_expiracion?: string;
  fechaDevolucion?: string;
  fecha_devolucion?: string;

  idLibro?: number;
  id_libro?: number;
  libroId?: number;
  libro_id?: number;
  tituloLibro?: string;
  libro?: {
    idLibro?: number;
    id_libro?: number;
    id?: number;
    titulo?: string;
    idBiblioteca?: number;
    id_biblioteca?: number;
    bibliotecaId?: number;
    biblioteca?: {
      idBiblioteca?: number;
      id_biblioteca?: number;
      id?: number;
      nombre?: string;
    };
  };

  idBiblioteca?: number;
  id_biblioteca?: number;
  bibliotecaId?: number;
  biblioteca_id?: number;
  nombreBiblioteca?: string;
  nombre_biblioteca?: string;
  biblioteca?: {
    idBiblioteca?: number;
    id_biblioteca?: number;
    id?: number;
    nombre?: string;
  };

  idUsuario?: number;
  id_usuario?: number;
  usuarioId?: number;
  usuario_id?: number;
  nombreUsuario?: string;
  usuario?: {
    idUsuario?: number;
    id_usuario?: number;
    id?: number;
    nombre?: string;
  };

  cantidad?: number;
  cantidadLibros?: number;
}

export interface CrearReservaRequest {
  idUsuario: number;
  idLibro: number;
  idBiblioteca?: number;
  cantidad?: number;
  fechaDevolucion?: string;
  fechaExpiracion?: string;
}