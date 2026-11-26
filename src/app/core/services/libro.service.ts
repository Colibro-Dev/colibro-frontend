import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CatalogoItem, Libro } from '../models/libro.model';

@Injectable({
  providedIn: 'root'
})
export class LibroService {
actualizarLibro(id: number, libro: Libro): Observable<Libro> {
  return this.http.put<Libro>(`${this.apiBase}/libros/${id}`, libro);
}
  private readonly http = inject(HttpClient);
  private readonly apiBase = 'http://localhost:8080/api';

  listarLibros(): Observable<Libro[]> {
    return this.http.get<Libro[]>(`${this.apiBase}/libros`);
  }

  obtenerLibroPorId(id: number): Observable<Libro> {
    return this.http.get<Libro>(`${this.apiBase}/libros/${id}`);
  }

  crearLibro(libro: Libro): Observable<Libro> {
    return this.http.post<Libro>(`${this.apiBase}/libros`, libro);
  }

  ajustarStock(id: number, stock: number): Observable<Libro> {
    const params = new HttpParams().set('stock', stock);
    return this.http.patch<Libro>(`${this.apiBase}/libros/${id}/stock`, null, { params });
  }

  agregarStock(id: number, cantidad: number): Observable<Libro> {
    const params = new HttpParams().set('cantidad', cantidad);
    return this.http.patch<Libro>(`${this.apiBase}/libros/${id}/agregar-stock`, null, { params });
  }

  eliminarLibro(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiBase}/libros/${id}`);
  }

  listarCategorias(): Observable<CatalogoItem[]> {
    return this.http.get<CatalogoItem[]>(`${this.apiBase}/categorias`);
  }

  listarClasificaciones(): Observable<CatalogoItem[]> {
    return this.http.get<CatalogoItem[]>(`${this.apiBase}/clasificaciones`);
  }

  crearCategoria(item: CatalogoItem): Observable<CatalogoItem> {
  return this.http.post<CatalogoItem>(`${this.apiBase}/categorias`, item);
}

eliminarCategoria(id: number): Observable<void> {
  return this.http.delete<void>(`${this.apiBase}/categorias/${id}`);
}

crearClasificacion(item: CatalogoItem): Observable<CatalogoItem> {
  return this.http.post<CatalogoItem>(`${this.apiBase}/clasificaciones`, item);
}

eliminarClasificacion(id: number): Observable<void> {
  return this.http.delete<void>(`${this.apiBase}/clasificaciones/${id}`);
}
}