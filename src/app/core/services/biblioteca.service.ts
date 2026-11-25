import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Biblioteca } from '../models/biblioteca.model';

@Injectable({
  providedIn: 'root'
})
export class BibliotecaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/bibliotecas';

  listarTodas(): Observable<Biblioteca[]> {
    return this.http.get<Biblioteca[]>(this.apiUrl);
  }

  obtenerPorId(id: number): Observable<Biblioteca> {
    return this.http.get<Biblioteca>(`${this.apiUrl}/${id}`);
  }

  crear(biblioteca: Biblioteca): Observable<Biblioteca> {
    return this.http.post<Biblioteca>(this.apiUrl, biblioteca);
  }

  actualizar(id: number, biblioteca: Biblioteca): Observable<Biblioteca> {
    return this.http.put<Biblioteca>(`${this.apiUrl}/${id}`, biblioteca);
  }

  cambiarEstado(id: number, estado: 'ACTIVO' | 'INACTIVO'): Observable<Biblioteca> {
    const params = new HttpParams().set('estado', estado);
    return this.http.patch<Biblioteca>(`${this.apiUrl}/${id}/estado`, null, { params });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}