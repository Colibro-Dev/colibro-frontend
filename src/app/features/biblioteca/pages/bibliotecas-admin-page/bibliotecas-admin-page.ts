import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-bibliotecas-admin-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './bibliotecas-admin-page.html',
  styleUrl: './bibliotecas-admin-page.scss'
})
export class BibliotecasAdminPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly bibliotecaService = inject(BibliotecaService);

  bibliotecas = signal<Biblioteca[]>([]);
  cargando = signal<boolean>(false);
  guardando = signal<boolean>(false);
  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);
  mostrarFormulario = signal<boolean>(false);
  bibliotecaEditandoId = signal<number | null>(null);

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    direccion: ['', [Validators.required]],
    ciudad: ['', [Validators.required]],
    telefono: ['', [Validators.required]],
    correo: ['', [Validators.required, Validators.email]],
    horario: ['', [Validators.required]]
  });

  ngOnInit(): void {
    this.cargarBibliotecas();
  }

  cargarBibliotecas(): void {
    this.cargando.set(true);
    this.limpiarMensajes();

    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => {
        this.bibliotecas.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.mensajeError.set('No se pudo cargar el listado de bibliotecas.');
        this.cargando.set(false);
      }
    });
  }

  abrirNueva(): void {
    this.limpiarMensajes();
    this.bibliotecaEditandoId.set(null);
    this.form.reset({
      nombre: '',
      direccion: '',
      ciudad: '',
      telefono: '',
      correo: '',
      horario: ''
    });
    this.mostrarFormulario.set(true);
  }

  abrirEdicion(bib: Biblioteca): void {
    if (!bib.idBiblioteca) return;
    this.limpiarMensajes();
    this.bibliotecaEditandoId.set(bib.idBiblioteca);
    this.form.patchValue({
      nombre: bib.nombre,
      direccion: bib.direccion,
      ciudad: bib.ciudad,
      telefono: bib.telefono,
      correo: bib.correo,
      horario: bib.horario
    });
    this.mostrarFormulario.set(true);
  }

  cancelarFormulario(): void {
    this.mostrarFormulario.set(false);
    this.bibliotecaEditandoId.set(null);
    this.form.reset();
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    const payload: Biblioteca = this.form.getRawValue();
    const idEditando = this.bibliotecaEditandoId();

    const peticion$ = idEditando
      ? this.bibliotecaService.actualizar(idEditando, payload)
      : this.bibliotecaService.crear(payload);

    peticion$.subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarFormulario.set(false);
        this.bibliotecaEditandoId.set(null);
        this.mensajeExito.set(
          idEditando
            ? 'Biblioteca actualizada correctamente.'
            : 'Biblioteca creada correctamente.'
        );
        this.cargarBibliotecas();
      },
      error: (err) => {
        this.guardando.set(false);
        const detalle = err?.error?.message || err?.error || 'Verifica que el correo no esté duplicado y los datos sean válidos.';
        this.mensajeError.set(`No se pudo guardar la biblioteca: ${detalle}`);
      }
    });
  }

  alternarEstado(bib: Biblioteca): void {
    if (!bib.idBiblioteca) return;
    const estadoActual = (bib.estado || 'ACTIVO').toUpperCase();
    const nuevoEstado: 'ACTIVO' | 'INACTIVO' = estadoActual === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';

    this.limpiarMensajes();

    this.bibliotecaService.cambiarEstado(bib.idBiblioteca, nuevoEstado).subscribe({
      next: () => {
        this.mensajeExito.set(`Estado actualizado a ${nuevoEstado}.`);
        this.cargarBibliotecas();
      },
      error: () => {
        this.mensajeError.set('No se pudo cambiar el estado de la biblioteca.');
      }
    });
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }
}