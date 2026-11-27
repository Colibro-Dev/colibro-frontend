import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface LoginRequest {
  correo: string;
  contrasena: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType?: string;
  expiresIn?: number;
  userId: number;
  roleId?: number;
  roleName: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:8080';

  login(credenciales: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/api/auth/login`, credenciales)
      .pipe(tap((res) => this.guardarSesion(res)));
  }

  guardarSesion(res: LoginResponse): void {
    if (typeof window === 'undefined' || !window.localStorage) return;

    const tokenLimpio = (res.accessToken ?? '').trim().replace(/^Bearer\s+/i, '');
    const rolNormalizado = (res.roleName ?? '').trim().toUpperCase().replace(/\s+/g, '_');

    if (tokenLimpio) {
      localStorage.setItem('token', tokenLimpio);
      localStorage.setItem('accessToken', tokenLimpio);
    }

    if (rolNormalizado) {
      localStorage.setItem('rol', rolNormalizado);
    }

    localStorage.setItem(
      'usuario',
      JSON.stringify({
        idUsuario: res.userId,
        userId: res.userId,
        roleId: res.roleId ?? null,
        rol: rolNormalizado,
        roleName: rolNormalizado,
        token: tokenLimpio || undefined
      })
    );
  }

  cerrarSesion(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    localStorage.removeItem('token');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('rol');
    localStorage.removeItem('usuario');
  }

  obtenerToken(): string | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
    return token && token.trim() ? token.trim().replace(/^Bearer\s+/i, '') : null;
  }
}