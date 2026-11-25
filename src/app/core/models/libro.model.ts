export interface CatalogoItem {
  id?: number;
  idCategoria?: number;
  idClasificacion?: number;
  nombre: string;
  descripcion?: string;
}

export interface Libro {
  idLibro?: number;
  titulo: string;
  autor?: string;
  isbn: string;
  anioPublicacion: number;
  descripcion?: string;
  precioLibro: number;
  stock: number;
  estado?: string;
  idBiblioteca: number;
  nombreBiblioteca?: string;
  idCategoria: number;
  nombreCategoria?: string;
  idClasificacion: number;
  nombreClasificacion?: string;
}