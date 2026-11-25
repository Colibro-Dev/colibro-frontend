export interface Venta {
  idVenta?: number;
  idUsuario: number;
  nombreUsuario?: string;
  idLibro: number;
  tituloLibro?: string;
  idBiblioteca: number;
  nombreBiblioteca?: string;
  cantidad: number;
  precioUnitario?: number;
  total?: number;
  fechaVenta?: string;
  estado?: string;
}

export interface CrearVentaRequest {
  idUsuario: number;
  idLibro: number;
  idBiblioteca: number;
  cantidad: number;
}