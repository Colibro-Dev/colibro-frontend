import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Personal } from '../models/personal.model';

@Injectable({
  providedIn: 'root'
})
export class PersonalService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = 'http://localhost:8080/api/personal';

  listarPersonal(): Observable<Personal[]> {
    return this.http.get<Personal[]>(this.apiBase);
  }

  crearPersonal(payload: Personal): Observable<Personal> {
    return this.http.post<Personal>(this.apiBase, payload);
  }

  actualizarPersonal(id: number, payload: Personal): Observable<Personal> {
    return this.http.put<Personal>(`${this.apiBase}/${id}`, payload);
  }

  cambiarEstado(id: number, estado: string): Observable<Personal> {
    const params = new HttpParams().set('estado', estado);
    return this.http.patch<Personal>(`${this.apiBase}/${id}/estado`, null, { params });
  }
}