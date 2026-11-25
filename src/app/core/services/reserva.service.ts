import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CrearReservaRequest, Reserva } from '../models/reserva.model';

@Injectable({
  providedIn: 'root'
})
export class ReservaService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = 'http://localhost:8080/api/reservas';

  listarReservas(): Observable<Reserva[]> {
    return this.http.get<Reserva[]>(this.apiBase);
  }

  crearReserva(payload: CrearReservaRequest): Observable<Reserva> {
    return this.http.post<Reserva>(this.apiBase, payload);
  }

  cambiarEstado(id: number, estado: string): Observable<Reserva> {
    const params = new HttpParams().set('estado', estado);
    return this.http.patch<Reserva>(`${this.apiBase}/${id}/estado`, null, { params });
  }

  cancelarReserva(id: number): Observable<Reserva> {
    return this.http.patch<Reserva>(`${this.apiBase}/${id}/cancelar`, null);
  }
}