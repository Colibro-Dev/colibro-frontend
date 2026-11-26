import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ReservaService } from '../../../../core/services/reserva.service';
import { LibroService } from '../../../../core/services/libro.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Libro } from '../../../../core/models/libro.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-reserva-create-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './reserva-create-page.html',
  styleUrls: ['./reserva-create-page.scss']
})
export class ReservaCreatePage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly reservaService = inject(ReservaService);
  private readonly libroService = inject(LibroService);
  private readonly bibliotecaService = inject(BibliotecaService);

  libros = signal<Libro[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  guardando = signal<boolean>(false);
  mensajeError = signal<string | null>(null);
  mensajeExito = signal<string | null>(null);

  readonly fechaDevolucionCalculada = this.calcularFechaHabiles(new Date(), 5);

  form = this.fb.nonNullable.group({
    idUsuario: [1, [Validators.required, Validators.min(1)]],
    idBiblioteca: [0, [Validators.required, Validators.min(1)]],
    idLibro: [0, [Validators.required, Validators.min(1)]],
    cantidad: [1, [Validators.required, Validators.min(1)]],
    fechaDevolucion: [
      { value: this.fechaDevolucionCalculada, disabled: true },
      [Validators.required]
    ]
  });

  libroSeleccionado = computed(() => {
    const id = Number(this.form.controls.idLibro.value);
    return this.libros().find(l => l.idLibro === id) ?? null;
  });

  ngOnInit(): void {
    this.form.controls.fechaDevolucion.setValue(this.fechaDevolucionCalculada);
    this.cargarDatosIniciales();
  }

  private calcularFechaHabiles(fechaInicio: Date, diasHabiles: number): string {
    const cursor = new Date(
      fechaInicio.getFullYear(),
      fechaInicio.getMonth(),
      fechaInicio.getDate()
    );
    let sumados = 0;

    while (sumados < diasHabiles) {
      cursor.setDate(cursor.getDate() + 1);
      const diaSemana = cursor.getDay();
      if (diaSemana !== 0 && diaSemana !== 6) {
        sumados++;
      }
    }

    const yyyy = cursor.getFullYear();
    const mm = String(cursor.getMonth() + 1).padStart(2, '0');
    const dd = String(cursor.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private cargarDatosIniciales(): void {
    const qLibroId = Number(this.route.snapshot.queryParamMap.get('libroId') || 0);
    const qBibId = Number(this.route.snapshot.queryParamMap.get('bibliotecaId') || 0);

    this.bibliotecaService.listarTodas().subscribe({
      next: (data) => {
        this.bibliotecas.set(data ?? []);
        if (qBibId > 0) {
          this.form.controls.idBiblioteca.setValue(qBibId);
        }
      },
      error: () => {}
    });

    this.libroService.listarLibros().subscribe({
      next: (data) => {
        this.libros.set(data ?? []);
        if (qLibroId > 0) {
          this.form.controls.idLibro.setValue(qLibroId);
          const encontrado = (data ?? []).find(l => l.idLibro === qLibroId);
          if (encontrado && !qBibId) {
            this.form.controls.idBiblioteca.setValue(encontrado.idBiblioteca);
          }
        }
      },
      error: () => {
        this.mensajeError.set('No se pudieron cargar los libros disponibles.');
      }
    });
  }

  enviarReserva(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.mensajeError.set(
        'Completa todos los campos obligatorios antes de confirmar la reserva.'
      );
      return;
    }

    const raw = this.form.getRawValue();
    const libro = this.libroSeleccionado();

    if (libro && raw.cantidad > (libro.stock ?? 0)) {
      this.mensajeError.set(
        `Solo hay ${libro.stock} ejemplares disponibles para "${libro.titulo}".`
      );
      return;
    }

    this.guardando.set(true);
    this.mensajeError.set(null);
    this.mensajeExito.set(null);

    this.reservaService
      .crearReserva({
        idUsuario: Number(raw.idUsuario),
        idBiblioteca: Number(raw.idBiblioteca),
        idLibro: Number(raw.idLibro),
        cantidad: Number(raw.cantidad),
        fechaDevolucion: raw.fechaDevolucion
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.mensajeExito.set('Reserva registrada correctamente.');
          this.router.navigate(['/reservas']);
        },
        error: (err) => {
          this.guardando.set(false);
          const detalle =
            err?.error?.message ||
            err?.error ||
            'Revisa la disponibilidad del libro y los datos ingresados.';
          this.mensajeError.set(`No se pudo crear la reserva: ${detalle}`);
        }
      });
  }
}