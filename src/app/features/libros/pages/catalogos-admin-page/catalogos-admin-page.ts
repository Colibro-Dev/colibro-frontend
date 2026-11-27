import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CatalogoService } from '../../../../core/services/catalogo.service';
import { CatalogoItem } from '../../../../core/models/catalogo.model';
import { obtenerPermisosPorRol } from '../../../../core/auth/role-permissions';
import { ModalDialogComponent } from '../../../../shared/ui/molecules/modal-dialog/modal-dialog';

type TipoCatalogo = 'categoria' | 'clasificacion';
type TipoAlerta = 'success' | 'error' | 'deleted';

interface ConfirmacionCatalogo {
  tipo: TipoCatalogo;
  item: CatalogoItem;
}

@Component({
  selector: 'app-catalogos-admin-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ModalDialogComponent],
  templateUrl: './catalogos-admin-page.html',
  styleUrl: './catalogos-admin-page.scss'
})
export class CatalogosAdminPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly catalogoService = inject(CatalogoService);

  readonly permisos = computed(() => obtenerPermisosPorRol());

  // Solo ADMINISTRADOR_GENERAL (id_rol = 1) puede gestionar categorías y clasificaciones; USUARIO (4) solo consulta
  readonly puedeGestionarCatalogos = computed(() => {
    const p = this.permisos();
    if (p.esUsuario || p.idRol === 4) return false;
    if (p.idRol === 1 || p.esAdminGeneral) return true;

    const rolNormalizado = String(p.rol ?? '').trim().toUpperCase().replace(/\s+/g, '_');
    return rolNormalizado === 'ADMINISTRADOR_GENERAL' || rolNormalizado === 'SUPER_ADMIN';
  });

  categorias = signal<CatalogoItem[]>([]);
  clasificaciones = signal<CatalogoItem[]>([]);
  cargando = signal<boolean>(false);
  guardandoModal = signal<boolean>(false);

  // Estado del modal de crear/editar
  mostrarModalForm = signal<boolean>(false);
  tipoModalForm = signal<TipoCatalogo>('categoria');
  idEditando = signal<number | null>(null);

  // Estado del modal de confirmación para eliminar
  confirmacionPendiente = signal<ConfirmacionCatalogo | null>(null);
  eliminando = signal<boolean>(false);

  mensajeAlerta = signal<string | null>(null);
  tipoAlerta = signal<TipoAlerta>('success');

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    descripcion: ['']
  });

  readonly tituloModalForm = computed(() => {
    const esEdicion = this.idEditando() != null;
    const etiqueta = this.tipoModalForm() === 'categoria' ? 'categoría' : 'clasificación';
    return esEdicion ? `Editar ${etiqueta}` : `Agregar ${etiqueta}`;
  });

  ngOnInit(): void {
    this.cargarCatalogos();
  }

  cargarCatalogos(): void {
    this.cargando.set(true);
    this.limpiarAlerta();

    this.catalogoService.listarCategorias().subscribe({
      next: (cats) => {
        this.categorias.set(cats ?? []);
        this.catalogoService.listarClasificaciones().subscribe({
          next: (clas) => {
            this.clasificaciones.set(clas ?? []);
            this.cargando.set(false);
          },
          error: (err) => {
            this.cargando.set(false);
            this.mostrarAlerta('No se pudieron cargar las clasificaciones.', 'error', err);
          }
        });
      },
      error: (err) => {
        this.cargando.set(false);
        this.mostrarAlerta('No se pudieron cargar las categorías.', 'error', err);
      }
    });
  }

  abrirModalCrear(tipo: TipoCatalogo): void {
    if (!this.puedeGestionarCatalogos()) return;
    this.limpiarAlerta();
    this.tipoModalForm.set(tipo);
    this.idEditando.set(null);
    this.form.reset({ nombre: '', descripcion: '' });
    this.mostrarModalForm.set(true);
  }

  abrirModalEditar(tipo: TipoCatalogo, item: CatalogoItem): void {
    if (!this.puedeGestionarCatalogos()) return;
    const id = tipo === 'categoria' ? Number(this.idCategoria(item)) : Number(this.idClasificacion(item));
    if (!id) return;

    this.limpiarAlerta();
    this.tipoModalForm.set(tipo);
    this.idEditando.set(id);
    this.form.setValue({
      nombre: item.nombre ?? '',
      descripcion: item.descripcion ?? ''
    });
    this.mostrarModalForm.set(true);
  }

  cerrarModalForm(): void {
    this.mostrarModalForm.set(false);
    this.idEditando.set(null);
    this.form.reset({ nombre: '', descripcion: '' });
  }

  guardarModal(): void {
    if (!this.puedeGestionarCatalogos()) {
      this.mostrarAlerta('Solo el rol ADMINISTRADOR_GENERAL puede realizar esta acción.', 'error');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardandoModal.set(true);
    this.limpiarAlerta();

    const raw = this.form.getRawValue();
    const tipo = this.tipoModalForm();
    const idEdit = this.idEditando();

    const payload: CatalogoItem = {
      ...(idEdit != null
        ? tipo === 'categoria'
          ? { id: idEdit, idCategoria: idEdit }
          : { id: idEdit, idClasificacion: idEdit }
        : {}),
      nombre: raw.nombre.trim(),
      descripcion: raw.descripcion.trim() || undefined
    };

    const peticion$ =
      tipo === 'categoria'
        ? idEdit != null
          ? this.catalogoService.actualizarCategoria(idEdit, payload)
          : this.catalogoService.crearCategoria(payload)
        : idEdit != null
          ? this.catalogoService.actualizarClasificacion(idEdit, payload)
          : this.catalogoService.crearClasificacion(payload);

    peticion$.subscribe({
      next: (res) => {
        this.guardandoModal.set(false);
        this.cerrarModalForm();

        if (tipo === 'categoria') {
          if (idEdit != null) {
            this.categorias.update((lista) =>
              lista.map((c) =>
                Number(this.idCategoria(c)) === idEdit ? { ...c, ...payload, ...(res ?? {}) } : c
              )
            );
            this.mostrarAlerta(`Categoría "${payload.nombre}" actualizada correctamente.`, 'success');
          } else {
            this.categorias.update((lista) => [...lista, res ?? payload]);
            this.mostrarAlerta(`Categoría "${payload.nombre}" creada correctamente.`, 'success');
          }
        } else {
          if (idEdit != null) {
            this.clasificaciones.update((lista) =>
              lista.map((c) =>
                Number(this.idClasificacion(c)) === idEdit
                  ? { ...c, ...payload, ...(res ?? {}) }
                  : c
              )
            );
            this.mostrarAlerta(`Clasificación "${payload.nombre}" actualizada correctamente.`, 'success');
          } else {
            this.clasificaciones.update((lista) => [...lista, res ?? payload]);
            this.mostrarAlerta(`Clasificación "${payload.nombre}" creada correctamente.`, 'success');
          }
        }
      },
      error: (err) => {
        this.guardandoModal.set(false);
        const etiqueta = tipo === 'categoria' ? 'categoría' : 'clasificación';
        this.mostrarAlerta(`No se pudo guardar la ${etiqueta} "${payload.nombre}".`, 'error', err);
      }
    });
  }

  solicitarEliminar(tipo: TipoCatalogo, item: CatalogoItem): void {
    if (!this.puedeGestionarCatalogos()) {
      this.mostrarAlerta('Solo el rol ADMINISTRADOR_GENERAL puede eliminar registros.', 'error');
      return;
    }
    this.confirmacionPendiente.set({ tipo, item });
  }

  cancelarEliminar(): void {
    this.confirmacionPendiente.set(null);
  }

  confirmarEliminar(): void {
    const pendiente = this.confirmacionPendiente();
    if (!pendiente || !this.puedeGestionarCatalogos()) return;

    const { tipo, item } = pendiente;
    const id = tipo === 'categoria' ? Number(this.idCategoria(item)) : Number(this.idClasificacion(item));
    if (!id) {
      this.cancelarEliminar();
      this.mostrarAlerta('No se encontró un ID válido para eliminar.', 'error');
      return;
    }

    this.eliminando.set(true);
    this.limpiarAlerta();

    const peticion$ =
      tipo === 'categoria'
        ? this.catalogoService.eliminarCategoria(id)
        : this.catalogoService.eliminarClasificacion(id);

    peticion$.subscribe({
      next: () => {
        this.eliminando.set(false);
        this.cancelarEliminar();

        if (tipo === 'categoria') {
          this.categorias.update((lista) => lista.filter((c) => Number(this.idCategoria(c)) !== id));
          this.mostrarAlerta(`Estado eliminado: categoría "${item.nombre}" eliminada.`, 'deleted');
        } else {
          this.clasificaciones.update((lista) =>
            lista.filter((c) => Number(this.idClasificacion(c)) !== id)
          );
          this.mostrarAlerta(`Estado eliminado: clasificación "${item.nombre}" eliminada.`, 'deleted');
        }
      },
      error: (err) => {
        this.eliminando.set(false);
        this.cancelarEliminar();
        const etiqueta = tipo === 'categoria' ? 'categoría' : 'clasificación';
        this.mostrarAlerta(`No se pudo eliminar la ${etiqueta} "${item.nombre}".`, 'error', err);
      }
    });
  }

  idCategoria(item: CatalogoItem): number | undefined {
    return item.id ?? item.idCategoria;
  }

  idClasificacion(item: CatalogoItem): number | undefined {
    return item.id ?? item.idClasificacion;
  }

  private mostrarAlerta(msg: string, tipo: TipoAlerta, err?: unknown): void {
    this.tipoAlerta.set(tipo);
    if (tipo === 'error' && err) {
      const e = err as { status?: number; message?: string; error?: { message?: string } | string };
      const detalle =
        (typeof e?.error === 'object' && e?.error?.message) ||
        (typeof e?.error === 'string' && e.error) ||
        e?.message ||
        '';
      this.mensajeAlerta.set(detalle ? `${msg} (${e?.status ?? 'error'}): ${detalle}` : msg);
    } else {
      this.mensajeAlerta.set(msg);
    }
    this.scrollAlerta();
  }

  private limpiarAlerta(): void {
    this.mensajeAlerta.set(null);
  }

  private scrollAlerta(): void {
    if (typeof window === 'undefined') return;
    requestAnimationFrame(() => {
      document.querySelector('.alert')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }
}