import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards';
import { OPERADORES } from './core/models';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login').then((m) => m.LoginPage) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard').then((m) => m.DashboardPage),
      },
      {
        path: 'cargar',
        canActivate: [roleGuard(...OPERADORES)],
        loadComponent: () => import('./pages/upload').then((m) => m.UploadPage),
      },
      {
        path: 'alertas',
        loadComponent: () => import('./pages/alerts-list').then((m) => m.AlertsListPage),
      },
      {
        path: 'alertas/:id',
        loadComponent: () => import('./pages/alert-detail').then((m) => m.AlertDetailPage),
      },
      {
        path: 'alumnos',
        loadComponent: () => import('./pages/students').then((m) => m.StudentsPage),
      },
      {
        path: 'alumnos/:id',
        loadComponent: () => import('./pages/student-detail').then((m) => m.StudentDetailPage),
      },
      { path: 'guia', loadComponent: () => import('./pages/guide').then((m) => m.GuidePage) },
      {
        path: 'reportes',
        loadComponent: () => import('./pages/reports').then((m) => m.ReportsPage),
      },
      {
        path: 'admin',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/admin').then((m) => m.AdminPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
