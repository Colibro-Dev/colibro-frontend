import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PersonalService } from '../../../../core/services/personal.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Personal } from '../../../../core/models/personal.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-personal-admin-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './personal-admin-page.html',
  styleUrl: './personal-admin-page.scss'
})
export class PersonalAdminPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly personalService = inject(PersonalService);
  private readonly bibliotecaService = inject(BibliotecaService);

  personalList = signal<Personal[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  cargando = signal<boolean>(false);
  guardando = signal<boolean>(false);
  mostrarFormulario = signal<boolean>(false);
  editandoId = signal<number | null>(null);
  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    correo: ['', [Validators.required, Validators.email]],
    telefono: [''],
    cargo: ['', [Validators.required]],
    idBiblioteca: [0, [Validators.required, Validators.min(1)]]
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando.set(true);
    this.limpiarMensajes();

    this.personalService.listarPersonal().subscribe({
      next: (data) => {
        this.personalList.set(data ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.mensajeError.set('No se pudo cargar el listado de personal.');
        this.cargando.set(false);
      }
    });

    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => this.bibliotecas.set(data ?? []),
      error: () => {}
    });
  }

  abrirNuevo(): void {
    this.limpiarMensajes();
    this.editandoId.set(null);
    this.form.reset({
      nombre: '',
      correo: '',
      telefono: '',
      cargo: '',
      idBiblioteca: 0
    });
    this.mostrarFormulario.set(true);
  }

  abrirEdicion(persona: Personal): void {
    if (!persona.idPersonal) return;
    this.limpiarMensajes();
    this.editandoId.set(persona.idPersonal);
    this.form.patchValue({
      nombre: persona.nombre,
      correo: persona.correo,
      telefono: persona.telefono || '',
      cargo: persona.cargo,
      idBiblioteca: persona.idBiblioteca
    });
    this.mostrarFormulario.set(true);
  }

  cancelarFormulario(): void {
    this.mostrarFormulario.set(false);
    this.editandoId.set(null);
    this.form.reset();
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    const raw = this.form.getRawValue();
    const payload: Personal = {
      nombre: raw.nombre.trim(),
      correo: raw.correo.trim(),
      telefono: raw.telefono?.trim() || undefined,
      cargo: raw.cargo.trim(),
      idBiblioteca: Number(raw.idBiblioteca)
    };

    const idEditando = this.editandoId();
    const peticion$ = idEditando
      ? this.personalService.actualizarPersonal(idEditando, payload)
      : this.personalService.crearPersonal(payload);

    peticion$.subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarFormulario.set(false);
        this.editandoId.set(null);
        this.mensajeExito.set(
          idEditando ? 'Datos del personal actualizados.' : 'Miembro del personal registrado.'
        );
        this.cargarDatos();
      },
      error: (err) => {
        this.guardando.set(false);
        const detalle = err?.error?.message || err?.error || 'Verifica el correo y la biblioteca asignada.';
        this.mensajeError.set(`No se pudo guardar el registro: ${detalle}`);
      }
    });
  }

  alternarEstado(persona: Personal): void {
    if (!persona.idPersonal) return;
    const actual = (persona.estado || 'ACTIVO').toUpperCase();
    const nuevoEstado = actual === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';

    this.limpiarMensajes();
    this.personalService.cambiarEstado(persona.idPersonal, nuevoEstado).subscribe({
      next: () => {
        this.mensajeExito.set(`Estado de ${persona.nombre} actualizado a ${nuevoEstado}.`);
        this.cargarDatos();
      },
      error: () => {
        this.mensajeError.set('No se pudo actualizar el estado del colaborador.');
      }
    });
  }

  obtenerNombreBiblioteca(persona: Personal): string {
    if (persona.nombreBiblioteca) return persona.nombreBiblioteca;
    const encontrada = this.bibliotecas().find(b => b.idBiblioteca === persona.idBiblioteca);
    return encontrada?.nombre || `Biblioteca #${persona.idBiblioteca}`;
  }

  private limpiarMensajes(): void {
    this.mensajeExito.set(null);
    this.mensajeError.set(null);
  }
}