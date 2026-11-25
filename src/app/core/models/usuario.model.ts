export interface Usuario {
  idUsuario?: number;
  nombre: string;
  correo: string;
  telefono?: string;
  rol?: string;
  estado?: string;
  fechaRegistro?: string;
}

export interface CrearUsuarioRequest {
  nombre: string;
  correo: string;
  telefono?: string;
  rol?: string;
}