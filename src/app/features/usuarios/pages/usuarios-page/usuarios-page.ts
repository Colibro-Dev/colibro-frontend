import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { UsuarioService } from '../../../../core/services/usuario.service';
import { Usuario } from '../../../../core/models/usuario.model';

@Component({
  selector: 'app-usuarios-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './usuarios-page.html',
  styleUrl: './usuarios-page.scss'
})
export class UsuariosPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly usuarioService = inject(UsuarioService);

  usuarios = signal<Usuario[]>([]);
  cargando = signal<boolean>(false);
  guardando = signal<boolean>(false);
  mostrarFormulario = signal<boolean>(false);
  busqueda = signal<string>('');
  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    correo: ['', [Validators.required, Validators.email]],
    telefono: [''],
    rol: ['LECTOR']
  });

  usuariosFiltrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    if (!texto) return this.usuarios();

    return this.usuarios().filter(u =>
      (u.nombre || '').toLowerCase().includes(texto) ||
      (u.correo || '').toLowerCase().includes(texto) ||
      (u.rol || '').toLowerCase().includes(texto)
    );
  });

  ngOnInit(): void {
    this.cargarUsuarios();
  }

  cargarUsuarios(): void {
    this.cargando.set(true);
    this.limpiarMensajes();

    this.usuarioService.listarUsuarios().subscribe({
      next: (data) => {
        this.usuarios.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.mensajeError.set('No se pudieron cargar los usuarios.');
        this.cargando.set(false);
      }
    });
  }

  abrirFormulario(): void {
    this.limpiarMensajes();
    this.form.reset({
      nombre: '',
      correo: '',
      telefono: '',
      rol: 'LECTOR'
    });
    this.mostrarFormulario.set(true);
  }

  cancelarFormulario(): void {
    this.mostrarFormulario.set(false);
    this.form.reset();
  }

  registrarUsuario(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    const raw = this.form.getRawValue();
    this.usuarioService
      .crearUsuario({
        nombre: raw.nombre.trim(),
        correo: raw.correo.trim(),
        telefono: raw.telefono?.trim() || undefined,
        rol: raw.rol || 'LECTOR'
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.mostrarFormulario.set(false);
          this.mensajeExito.set('Usuario registrado correctamente.');
          this.cargarUsuarios();
        },
        error: (err) => {
          this.guardando.set(false);
          const detalle = err?.error?.message || err?.error || 'Verifica que el correo no esté duplicado.';
          this.mensajeError.set(`No se pudo registrar el usuario: ${detalle}`);
        }
      });
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }
}