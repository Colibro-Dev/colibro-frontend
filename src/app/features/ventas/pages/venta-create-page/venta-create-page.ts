import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LibroService } from '../../../../core/services/libro.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { UsuarioService } from '../../../../core/services/usuario.service';
import { VentaService } from '../../../../core/services/venta.service';
import { Libro } from '../../../../core/models/libro.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';
import { Usuario } from '../../../../core/models/usuario.model';
import { obtenerPermisosPorRol } from '../../../../core/auth/role-permissions';

@Component({
  selector: 'app-venta-create-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './venta-create-page.html',
  styleUrl: './venta-create-page.scss'
})
export class VentaCreatePage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly libroService = inject(LibroService);
  private readonly bibliotecaService = inject(BibliotecaService);
  private readonly usuarioService = inject(UsuarioService);
  private readonly ventaService = inject(VentaService);

  libros = signal<Libro[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  usuarios = signal<Usuario[]>([]);
  busquedaCedula = signal<string>('');
  guardando = signal<boolean>(false);
  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  readonly permisos = computed(() => obtenerPermisosPorRol());

  readonly esFuncionario = computed(() => {
    const p = this.permisos();
    return p.idRol === 3 || p.esFuncionario || String(p.rol).toUpperCase() === 'FUNCIONARIO';
  });

  // Filtra solo usuarios generales (id_rol = 4 / USUARIO) y por cédula/nombre/correo
  readonly usuariosGeneralesFiltrados = computed(() => {
    const consulta = this.busquedaCedula().trim().toLowerCase();

    return this.usuarios().filter((u) => {
      const raw = u as unknown as Record<string, unknown>;
      const idRol = Number(raw['idRol'] ?? raw['id_rol'] ?? raw['rolId'] ?? 0);
      const rolStr = String(u.rol ?? raw['role'] ?? raw['nombreRol'] ?? '')
        .trim()
        .toUpperCase();

      const esGeneral =
        idRol === 4 ||
        rolStr === 'USUARIO' ||
        rolStr === 'ROLE_USUARIO' ||
        (idRol === 0 && !rolStr.includes('ADMIN') && rolStr !== 'FUNCIONARIO');

      if (!esGeneral) return false;
      if (!consulta) return true;

      const cedula = String(
        raw['cedula'] ?? raw['documento'] ?? raw['numeroDocumento'] ?? raw['identificacion'] ?? ''
      ).toLowerCase();
      const nombre = String(u.nombre ?? '').toLowerCase();
      const correo = String(u.correo ?? '').toLowerCase();
      const idUsr = String(u.idUsuario ?? raw['id'] ?? '').toLowerCase();

      return (
        cedula.includes(consulta) ||
        nombre.includes(consulta) ||
        correo.includes(consulta) ||
        idUsr.includes(consulta)
      );
    });
  });

  form = this.fb.nonNullable.group({
    idLibro: [0, [Validators.required, Validators.min(1)]],
    idUsuario: [0, [Validators.required, Validators.min(1)]],
    idPersonal: [this.obtenerIdPersonalSesion(), [Validators.required, Validators.min(1)]],
    cantidad: [1, [Validators.required, Validators.min(1)]]
  });

  readonly libroSeleccionado = computed(() => {
    const idLib = Number(this.form.controls.idLibro.value);
    return this.libros().find((l) => Number(l.idLibro) === idLib);
  });

  readonly bibliotecaDeVenta = computed(() => {
    const libro = this.libroSeleccionado();
    if (!libro) return undefined;
    return this.bibliotecas().find((b) => Number(b.idBiblioteca) === Number(libro.idBiblioteca));
  });

  readonly bibliotecaInactiva = computed(() => {
    const bib = this.bibliotecaDeVenta();
    if (!bib) return false;
    const estado = (bib.estado || 'ACTIVO').trim().toUpperCase();
    return estado === 'INACTIVO' || estado === 'INACTIVA';
  });

  readonly totalEstimado = computed(() => {
    const libro = this.libroSeleccionado();
    const cant = Math.max(1, Number(this.form.controls.cantidad.value || 1));
    return Number(libro?.precioLibro ?? 0) * cant;
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  obtenerCedulaUsuario(u: Usuario): string {
    const raw = u as unknown as Record<string, unknown>;
    const doc = raw['cedula'] ?? raw['documento'] ?? raw['numeroDocumento'] ?? raw['identificacion'];
    return doc != null && String(doc).trim() !== '' ? String(doc).trim() : 'Sin cédula';
  }

  seleccionarUsuarioPorCedula(idUsuario?: number): void {
    if (!idUsuario) return;
    this.form.controls.idUsuario.setValue(Number(idUsuario));
    this.form.controls.idUsuario.markAsTouched();
  }

  private cargarDatos(): void {
    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => this.bibliotecas.set(data ?? []),
      error: () => {}
    });

    this.libroService.listarLibros().subscribe({
      next: (data) => this.libros.set(data ?? []),
      error: () => this.mensajeError.set('No se pudieron cargar los libros para venta.')
    });

    if (this.esFuncionario()) {
      this.usuarioService.listarUsuarios().subscribe({
        next: (data) => this.usuarios.set(data ?? []),
        error: () => {}
      });
    }
  }

  registrarVenta(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (this.form.controls.idPersonal.invalid) {
        this.mensajeError.set('El ID del personal (empleado) es obligatorio.');
      }
      return;
    }

    if (this.bibliotecaInactiva()) {
      this.mensajeError.set('No se puede registrar la venta porque la biblioteca está inactiva.');
      return;
    }

    const raw = this.form.getRawValue();
    const libro = this.libroSeleccionado();
    if (libro && Number(raw.cantidad) > Number(libro.stock ?? 0)) {
      this.mensajeError.set(`Stock insuficiente. Disponibles: ${libro.stock}.`);
      return;
    }

    this.guardando.set(true);
    this.mensajeExito.set(null);
    this.mensajeError.set(null);

    const payload = {
      idLibro: Number(raw.idLibro),
      idUsuario: Number(raw.idUsuario),
      idPersonal: Number(raw.idPersonal),
      idEmpleado: Number(raw.idPersonal),
      cantidad: Number(raw.cantidad),
      total: this.totalEstimado()
    };

    this.ventaService.crearVenta(payload as never).subscribe({
      next: () => {
        this.guardando.set(false);
        this.mensajeExito.set('Venta registrada correctamente.');
      },
      error: (err) => {
        this.guardando.set(false);
        const detalle = err?.error?.message || err?.error || 'No se pudo registrar la venta.';
        this.mensajeError.set(`Error al registrar venta: ${detalle}`);
      }
    });
  }

  private obtenerIdPersonalSesion(): number {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    const raw = localStorage.getItem('usuario') || localStorage.getItem('user');
    if (!raw) return 0;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const id = parsed['idPersonal'] ?? parsed['idEmpleado'] ?? parsed['id'];
      return id != null && !Number.isNaN(Number(id)) ? Number(id) : 0;
    } catch {
      return 0;
    }
  }
}