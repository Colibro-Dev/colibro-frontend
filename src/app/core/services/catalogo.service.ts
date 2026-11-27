import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CatalogoItem } from '../models/catalogo.model';

@Injectable({
  providedIn: 'root'
})
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = 'http://localhost:8080/api';

  listarCategorias(): Observable<CatalogoItem[]> {
    return this.http.get<CatalogoItem[]>(`${this.apiBase}/categorias`);
  }

  crearCategoria(item: CatalogoItem): Observable<CatalogoItem> {
    return this.http.post<CatalogoItem>(`${this.apiBase}/categorias`, item);
  }

  eliminarCategoria(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiBase}/categorias/${id}`);
  }

  actualizarCategoria(id: number, item: CatalogoItem): Observable<CatalogoItem> {
    return this.http.put<CatalogoItem>(`${this.apiBase}/categorias/${id}`, item);
  }

  actualizarClasificacion(id: number, item: CatalogoItem): Observable<CatalogoItem> {
    return this.http.put<CatalogoItem>(`${this.apiBase}/clasificaciones/${id}`, item);
  }
  
  listarClasificaciones(): Observable<CatalogoItem[]> {
    return this.http.get<CatalogoItem[]>(`${this.apiBase}/clasificaciones`);
  }

  crearClasificacion(item: CatalogoItem): Observable<CatalogoItem> {
    return this.http.post<CatalogoItem>(`${this.apiBase}/clasificaciones`, item);
  }

  eliminarClasificacion(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiBase}/clasificaciones/${id}`);
  }
}