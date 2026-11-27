import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ReservaService } from '../../../../core/services/reserva.service';
import { LibroService } from '../../../../core/services/libro.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { UsuarioService } from '../../../../core/services/usuario.service';
import { Libro } from '../../../../core/models/libro.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';
import { Usuario } from '../../../../core/models/usuario.model';
import { obtenerPermisosPorRol } from '../../../../core/auth/role-permissions';

@Component({
  selector: 'app-reserva-create-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './reserva-create-page.html',
  styleUrl: './reserva-create-page.scss'
})
export class ReservaCreatePage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly reservaService = inject(ReservaService);
  private readonly libroService = inject(LibroService);
  private readonly bibliotecaService = inject(BibliotecaService);
  private readonly usuarioService = inject(UsuarioService);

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
    fechaExpiracion: [{ value: this.calcularFechaExpiracion5Dias(), disabled: true }, [Validators.required]]
  });

  readonly libroSeleccionado = computed(() => {
    const idLib = Number(this.form.controls.idLibro.value);
    return this.libros().find((l) => Number(l.idLibro) === idLib);
  });

  readonly bibliotecaDeReserva = computed(() => {
    const libro = this.libroSeleccionado();
    if (!libro) return undefined;
    return this.bibliotecas().find((b) => Number(b.idBiblioteca) === Number(libro.idBiblioteca));
  });

  readonly bibliotecaInactiva = computed(() => {
    const bib = this.bibliotecaDeReserva();
    if (!bib) return false;
    const estado = (bib.estado || 'ACTIVO').trim().toUpperCase();
    return estado === 'INACTIVO' || estado === 'INACTIVA';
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
      error: () => this.mensajeError.set('No se pudieron cargar los libros disponibles.')
    });

    if (this.esFuncionario()) {
      this.usuarioService.listarUsuarios().subscribe({
        next: (data) => this.usuarios.set(data ?? []),
        error: () => {}
      });
    }
  }

  registrarReserva(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.bibliotecaInactiva()) {
      this.mensajeError.set('No es posible realizar reservas porque la biblioteca seleccionada está inactiva.');
      return;
    }

    this.guardando.set(true);
    this.mensajeExito.set(null);
    this.mensajeError.set(null);

    const raw = this.form.getRawValue();
    const payload = {
      idLibro: Number(raw.idLibro),
      idUsuario: Number(raw.idUsuario),
      fechaExpiracion: raw.fechaExpiracion,
      estado: 'PENDIENTE'
    };

    this.reservaService.crearReserva(payload as never).subscribe({
      next: () => {
        this.guardando.set(false);
        this.mensajeExito.set('Reserva registrada correctamente.');
      },
      error: (err) => {
        this.guardando.set(false);
        const detalle = err?.error?.message || err?.error || 'No se pudo registrar la reserva.';
        this.mensajeError.set(`Error al reservar: ${detalle}`);
      }
    });
  }

  private calcularFechaExpiracion5Dias(): string {
    const fecha = new Date();
    let agregados = 0;
    while (agregados < 5) {
      fecha.setDate(fecha.getDate() + 1);
      const dia = fecha.getDay();
      if (dia !== 0 && dia !== 6) {
        agregados++;
      }
    }
    return fecha.toISOString().slice(0, 10);
  }
}