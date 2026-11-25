import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CrearUsuarioRequest, Usuario } from '../models/usuario.model';

@Injectable({
  providedIn: 'root'
})
export class UsuarioService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = 'http://localhost:8080/api/usuarios';

  listarUsuarios(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(this.apiBase);
  }

  crearUsuario(payload: CrearUsuarioRequest): Observable<Usuario> {
    return this.http.post<Usuario>(this.apiBase, payload);
  }
}