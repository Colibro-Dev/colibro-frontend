import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CrearVentaRequest, Venta } from '../models/venta.model';

@Injectable({
  providedIn: 'root'
})
export class VentaService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = 'http://localhost:8080/api/ventas';

  listarVentas(): Observable<Venta[]> {
    return this.http.get<Venta[]>(this.apiBase);
  }

  crearVenta(payload: CrearVentaRequest): Observable<Venta> {
    return this.http.post<Venta>(this.apiBase, payload);
  }
}