import { Routes } from '@angular/router';

export const REPORTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./report-dashboard/report-dashboard.container').then((m) => m.ReportDashboardContainer),
    title: 'Reportes | PSEP',
  },
];
