import { Routes } from '@angular/router';
import { pendingChangesGuard } from '../../core/guards/pending-changes.guard';

export const TICKETS_ROUTES: Routes = [
  {
    path: 'nuevo',
    canDeactivate: [pendingChangesGuard],
    loadComponent: () => import('./ticket-list/ticket-list.container').then(m => m.TicketListContainer),
    title: 'Crear ticket | PSEP',
  },
  {
    path: '',
    canDeactivate: [pendingChangesGuard],
    loadComponent: () =>
      import('./ticket-list/ticket-list.container').then((m) => m.TicketListContainer),
    title: 'Inicio | PSEP',
  },
  {
    path: ':id',
    canDeactivate: [pendingChangesGuard],
    loadComponent: () =>
      import('./ticket-detail/ticket-detail.container').then((m) => m.TicketDetailContainer),
    title: 'Detalle | PSEP',
  },
];
