import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { VentaService } from '../../../../core/services/venta.service';
import { LibroService } from '../../../../core/services/libro.service';
import { BibliotecaService } from '../../../../core/services/biblioteca.service';
import { Libro } from '../../../../core/models/libro.model';
import { Biblioteca } from '../../../../core/models/biblioteca.model';

@Component({
  selector: 'app-venta-create-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './venta-create-page.html',
  styleUrl: './venta-create-page.scss'
})
export class VentaCreatePage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly ventaService = inject(VentaService);
  private readonly libroService = inject(LibroService);
  private readonly bibliotecaService = inject(BibliotecaService);

  libros = signal<Libro[]>([]);
  bibliotecas = signal<Biblioteca[]>([]);
  guardando = signal<boolean>(false);
  mensajeError = signal<string | null>(null);
  mensajeExito = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    idUsuario: [1, [Validators.required, Validators.min(1)]],
    idBiblioteca: [0, [Validators.required, Validators.min(1)]],
    idLibro: [0, [Validators.required, Validators.min(1)]],
    cantidad: [1, [Validators.required, Validators.min(1)]]
  });

  libroSeleccionado = computed(() => {
    const id = Number(this.form.controls.idLibro.value);
    return this.libros().find(l => l.idLibro === id) ?? null;
  });

  totalEstimado = computed(() => {
    const libro = this.libroSeleccionado();
    const cant = Math.max(1, Number(this.form.controls.cantidad.value || 1));
    if (!libro) return 0;
    return (libro.precioLibro ?? 0) * cant;
  });

  ngOnInit(): void {
    this.cargarDatosIniciales();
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
        this.mensajeError.set('No se pudieron cargar los libros para venta.');
      }
    });
  }

  registrarVenta(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const libro = this.libroSeleccionado();

    if (libro && raw.cantidad > (libro.stock ?? 0)) {
      this.mensajeError.set(`Solo hay ${libro.stock} ejemplares disponibles en stock para "${libro.titulo}".`);
      return;
    }

    this.guardando.set(true);
    this.mensajeError.set(null);
    this.mensajeExito.set(null);

    this.ventaService
      .crearVenta({
        idUsuario: Number(raw.idUsuario),
        idBiblioteca: Number(raw.idBiblioteca),
        idLibro: Number(raw.idLibro),
        cantidad: Number(raw.cantidad)
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.mensajeExito.set('Venta registrada y stock descontado correctamente.');
          this.router.navigate(['/ventas']);
        },
        error: (err) => {
          this.guardando.set(false);
          const detalle = err?.error?.message || err?.error || 'Revisa el stock disponible y los datos de la venta.';
          this.mensajeError.set(`No se pudo registrar la venta: ${detalle}`);
        }
      });
  }
}