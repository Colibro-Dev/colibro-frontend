import { Routes } from '@angular/router';
import { InicioPage } from './features/home/pages/inicio-page/inicio-page';
import { BibliotecasListPage } from './features/biblioteca/pages/bibliotecas-list-page/bibliotecas-list-page';
import { BibliotecaDetailPage } from './features/biblioteca/pages/biblioteca-detail-page/biblioteca-detail-page';
import { BibliotecasAdminPage } from './features/biblioteca/pages/bibliotecas-admin-page/bibliotecas-admin-page';
import { LibrosCatalogoPage } from './features/libros/pages/libros-catalogo-page/libros-catalogo-page';
import { LibroDetailPage } from './features/libros/pages/libro-detail-page/libro-detail-page';
import { CatalogosAdminPage } from './features/libros/pages/catalogos-admin-page/catalogos-admin-page';
import { ReservasListPage } from './features/reservas/pages/reservas-list-page/reservas-list-page';
import { ReservaCreatePage } from './features/reservas/pages/reserva-create-page/reserva-create-page';
import { VentasListPage } from './features/ventas/pages/ventas-list-page/ventas-list-page';
import { VentaCreatePage } from './features/ventas/pages/venta-create-page/venta-create-page';
import { UsuariosPage } from './features/usuarios/pages/usuarios-page/usuarios-page';
import { PersonalAdminPage } from './features/personal/pages/personal-admin-page/personal-admin-page';


export const routes: Routes = [
  { path: '', component: InicioPage },
  { path: 'bibliotecas', component: BibliotecasListPage },
  { path: 'bibliotecas/:id', component: BibliotecaDetailPage },
  { path: 'admin/bibliotecas', component: BibliotecasAdminPage },
  { path: 'libros', component: LibrosCatalogoPage },
  { path: 'libros/:id', component: LibroDetailPage },
  { path: 'admin/catalogos', component: CatalogosAdminPage },
  { path: 'reservas', component: ReservasListPage },
  { path: 'reservas/nueva', component: ReservaCreatePage },
  { path: 'ventas', component: VentasListPage },
  { path: 'ventas/nueva', component: VentaCreatePage },
  { path: 'usuarios', component: UsuariosPage },
  { path: 'admin/personal', component: PersonalAdminPage },
  { path: 'admin/catalogos', component: CatalogosAdminPage },
  { path: '**', redirectTo: '' }
];