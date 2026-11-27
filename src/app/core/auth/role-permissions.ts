export type RolColibro =
  | 'ADMINISTRADOR_GENERAL'
  | 'SUPER_ADMIN'
  | 'ADMINISTRADOR_BIBLIOTECA'
  | 'FUNCIONARIO'
  | 'USUARIO'
  | '';

export type IdRolColibro = 1 | 2 | 3 | 4 | 0;

export interface PermisosSistema {
  idRol: IdRolColibro;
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

export function rolDesdeId(idRol?: number | string | null): RolColibro {
  const num = Number(idRol);
  if (num === 1) return 'ADMINISTRADOR_GENERAL';
  if (num === 2) return 'ADMINISTRADOR_BIBLIOTECA';
  if (num === 3) return 'FUNCIONARIO';
  if (num === 4) return 'USUARIO';
  return '';
}

export function idDesdeRol(rol?: string | null): IdRolColibro {
  const normalizado = normalizarRolColibro(rol);
  if (normalizado === 'ADMINISTRADOR_GENERAL' || normalizado === 'SUPER_ADMIN') return 1;
  if (normalizado === 'ADMINISTRADOR_BIBLIOTECA') return 2;
  if (normalizado === 'FUNCIONARIO') return 3;
  if (normalizado === 'USUARIO') return 4;
  return 0;
}

export function normalizarRolColibro(rawRol?: string | number | null): RolColibro {
  if (rawRol === null || rawRol === undefined || rawRol === '') return '';
  if (typeof rawRol === 'number' || /^\d+$/.test(String(rawRol).trim())) {
    return rolDesdeId(Number(rawRol));
  }

  const limpio = String(rawRol).trim().toUpperCase().replace(/\s+/g, '_').replace(/^ROLE_/, '');

  if (limpio === 'SUPERADMIN') return 'SUPER_ADMIN';
  if (
    limpio === 'ADMINISTRADOR_GENERAL' ||
    limpio === 'ADMIN_GENERAL' ||
    limpio === 'SUPER_ADMIN' ||
    limpio === 'ADMINISTRADOR_BIBLIOTECA' ||
    limpio === 'FUNCIONARIO' ||
    limpio === 'USUARIO'
  ) {
    return limpio as RolColibro;
  }
  return '';
}

export function leerRolDesdeStorage(): RolColibro {
  if (typeof window === 'undefined' || !window.localStorage) return '';

  const idDirecto =
    localStorage.getItem('id_rol') ||
    localStorage.getItem('idRol') ||
    localStorage.getItem('rolId');
  const rolPorIdDirecto = rolDesdeId(idDirecto);
  if (rolPorIdDirecto) return rolPorIdDirecto;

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
      const usrObj = parsed['usuario'] as Record<string, unknown> | undefined;

      const idCandidato =
        parsed['id_rol'] ??
        parsed['idRol'] ??
        parsed['rolId'] ??
        usrObj?.['id_rol'] ??
        usrObj?.['idRol'] ??
        usrObj?.['rolId'];
      const rolPorId = rolDesdeId(idCandidato as string | number | null | undefined);
      if (rolPorId) return rolPorId;

      const candidato =
        parsed['rol'] ??
        parsed['role'] ??
        parsed['roleName'] ??
        usrObj?.['rol'] ??
        usrObj?.['roleName'];
      if (typeof candidato === 'string' || typeof candidato === 'number') {
        const rolParsed = normalizarRolColibro(candidato);
        if (rolParsed) return rolParsed;
      }
    } catch {
      // Ignorar JSON inválido
    }
  }

  return '';
}

export function obtenerPermisosPorRol(rawRol?: string | number | null): PermisosSistema {
  const rol = rawRol !== undefined ? normalizarRolColibro(rawRol) : leerRolDesdeStorage();
  const idRol = idDesdeRol(rol);

  const esAdminGeneral = idRol === 1 || rol === 'ADMINISTRADOR_GENERAL' || rol === 'SUPER_ADMIN';
  const esAdminBiblioteca = idRol === 2 || rol === 'ADMINISTRADOR_BIBLIOTECA';
  const esFuncionario = idRol === 3 || rol === 'FUNCIONARIO';
  const esUsuario = idRol === 4 || rol === 'USUARIO' || (!esAdminGeneral && !esAdminBiblioteca && !esFuncionario);

  if (esAdminGeneral) {
    return {
      idRol: 1,
      rol: rol || 'ADMINISTRADOR_GENERAL',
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

  if (esUsuario) {
    return {
      idRol: 4,
      rol: rol || 'USUARIO',
      esAdminGeneral: false,
      esAdminBiblioteca: false,
      esFuncionario: false,
      esUsuario: true,
      puedeVerBibliotecasInactivas: false,
      puedeCrearBiblioteca: false,
      puedeEditarBiblioteca: false,
      puedeCambiarEstadoBiblioteca: false,
      puedeEliminarBiblioteca: false,
      puedeGestionarLibros: false,
      puedeAjustarInventario: false,
      puedeEliminarLibroDefinitivamente: false,
      puedeGestionarTodasLasReservas: false,
      puedeGestionarVentas: false,
      puedeVerHistorialVentas: false,
      puedeVerPanelAdministracion: false,
      puedeGestionarUsuariosYRoles: false
    };
  }

  return {
    idRol: esAdminBiblioteca ? 2 : 3,
    rol,
    esAdminGeneral: false,
    esAdminBiblioteca,
    esFuncionario,
    esUsuario: false,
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