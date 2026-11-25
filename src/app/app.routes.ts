import { Routes } from '@angular/router';
import { InicioPage } from './features/home/pages/inicio-page/inicio-page';
import { BibliotecasListPage } from './features/biblioteca/pages/bibliotecas-list-page/bibliotecas-list-page';
import { BibliotecaDetailPage } from './features/biblioteca/pages/biblioteca-detail-page/biblioteca-detail-page';
import { BibliotecasAdminPage } from './features/biblioteca/pages/bibliotecas-admin-page/bibliotecas-admin-page';
import { LibrosCatalogoPage } from './features/libros/pages/libros-catalogo-page/libros-catalogo-page';
import { LibroDetailPage } from './features/libros/pages/libro-detail-page/libro-detail-page';
import { CatalogosAdminPage } from './features/libros/pages/catalogos-admin-page/catalogos-admin-page';

export const routes: Routes = [
  { path: '', component: InicioPage },
  { path: 'bibliotecas', component: BibliotecasListPage },
  { path: 'bibliotecas/:id', component: BibliotecaDetailPage },
  { path: 'admin/bibliotecas', component: BibliotecasAdminPage },
  { path: 'libros', component: LibrosCatalogoPage },
  { path: 'libros/:id', component: LibroDetailPage },
  { path: 'admin/catalogos', component: CatalogosAdminPage },
  { path: '**', redirectTo: '' }
];