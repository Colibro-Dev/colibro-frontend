export type RolColibro =
  | 'ADMINISTRADOR_GENERAL'
  | 'SUPER_ADMIN'
  | 'ADMINISTRADOR_BIBLIOTECA'
  | 'FUNCIONARIO'
  | 'USUARIO'
  | '';

export interface PermisosSistema {
  rol: RolColibro;
  esAdminGeneral: boolean;
  esAdminBiblioteca: boolean;
  esFuncionario: boolean;
  esUsuario: boolean;

  // Bibliotecas
  puedeVerBibliotecasInactivas: boolean;
  puedeCrearBiblioteca: boolean;
  puedeEditarBiblioteca: boolean;
  puedeCambiarEstadoBiblioteca: boolean;
  puedeEliminarBiblioteca: boolean;

  // Libros / Catálogo / Inventario
  puedeGestionarLibros: boolean;
  puedeAjustarInventario: boolean;
  puedeEliminarLibroDefinitivamente: boolean;

  // Reservas y Ventas
  puedeGestionarTodasLasReservas: boolean;
  puedeGestionarVentas: boolean;
  puedeVerHistorialVentas: boolean;

  // Navegación / Administración global
  puedeVerPanelAdministracion: boolean;
  puedeGestionarUsuariosYRoles: boolean;
}

export function normalizarRolColibro(rawRol?: string | null): RolColibro {
  if (!rawRol) return '';
  const limpio = rawRol.trim().toUpperCase().replace(/\s+/g, '_').replace(/^ROLE_/, '');

  if (limpio === 'SUPERADMIN') return 'SUPER_ADMIN';
  if (
    limpio === 'ADMINISTRADOR_GENERAL' ||
    limpio === 'ADMIN_GENERAL' ||
    limpio === 'SUPER_ADMIN' ||
    limpio === 'ADMINISTRADOR_BIBLIOTECA' ||
    limpio === 'FUNCIONARIO' ||
    limpio === 'USUARIO'
  ) {
    return limpio === 'ADMIN_GENERAL' ? 'ADMINISTRADOR_GENERAL' : limpio;
  }
  return '';
}

export function leerRolDesdeStorage(): RolColibro {
  if (typeof window === 'undefined' || !window.localStorage) return '';

  const directo =
    localStorage.getItem('rol') ||
    localStorage.getItem('role') ||
    localStorage.getItem('roleName');
  const rolDirecto = normalizarRolColibro(directo);
  if (rolDirecto) return rolDirecto;

  const clavesObjeto = ['usuario', 'user', 'auth', 'session', 'colibro_user'];
  for (const clave of clavesObjeto) {
    const raw = localStorage.getItem(clave);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const candidato =
        parsed['rol'] ??
        parsed['role'] ??
        parsed['roleName'] ??
        (parsed['usuario'] as Record<string, unknown> | undefined)?.['rol'] ??
        (parsed['usuario'] as Record<string, unknown> | undefined)?.['roleName'];
      if (typeof candidato === 'string') {
        const rolParsed = normalizarRolColibro(candidato);
        if (rolParsed) return rolParsed;
      }
    } catch {
      // Ignorar JSON inválido
    }
  }

  return '';
}

export function obtenerPermisosPorRol(rawRol?: string | null): PermisosSistema {
  const rol = rawRol !== undefined ? normalizarRolColibro(rawRol) : leerRolDesdeStorage();

  const esAdminGeneral = rol === 'ADMINISTRADOR_GENERAL' || rol === 'SUPER_ADMIN';
  const esAdminBiblioteca = rol === 'ADMINISTRADOR_BIBLIOTECA';
  const esFuncionario = rol === 'FUNCIONARIO';
  const esUsuario = rol === 'USUARIO';

  if (esAdminGeneral) {
    return {
      rol,
      esAdminGeneral: true,
      esAdminBiblioteca: false,
      esFuncionario: false,
      esUsuario: false,
      puedeVerBibliotecasInactivas: true,
      puedeCrearBiblioteca: true,
      puedeEditarBiblioteca: true,
      puedeCambiarEstadoBiblioteca: true,
      puedeEliminarBiblioteca: true,
      puedeGestionarLibros: true,
      puedeAjustarInventario: true,
      puedeEliminarLibroDefinitivamente: true,
      puedeGestionarTodasLasReservas: true,
      puedeGestionarVentas: true,
      puedeVerHistorialVentas: true,
      puedeVerPanelAdministracion: true,
      puedeGestionarUsuariosYRoles: true
    };
  }

  return {
    rol,
    esAdminGeneral: false,
    esAdminBiblioteca,
    esFuncionario,
    esUsuario,
    puedeVerBibliotecasInactivas: esAdminBiblioteca || esFuncionario,
    puedeCrearBiblioteca: false,
    puedeEditarBiblioteca: esAdminBiblioteca,
    puedeCambiarEstadoBiblioteca: esAdminBiblioteca,
    puedeEliminarBiblioteca: false,
    puedeGestionarLibros: esAdminBiblioteca || esFuncionario,
    puedeAjustarInventario: esAdminBiblioteca || esFuncionario,
    puedeEliminarLibroDefinitivamente: esAdminBiblioteca,
    puedeGestionarTodasLasReservas: esAdminBiblioteca || esFuncionario,
    puedeGestionarVentas: esAdminBiblioteca || esFuncionario,
    puedeVerHistorialVentas: esAdminBiblioteca || esFuncionario,
    puedeVerPanelAdministracion: esAdminBiblioteca || esFuncionario,
    puedeGestionarUsuariosYRoles: false
  };
}