import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, throwError } from 'rxjs';
import { AnioService } from './anio.service';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const snack = inject(MatSnackBar);
  const token = auth.token;
  let r = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  // Año lectivo seleccionado: todas las consultas y cargas se hacen sobre ese año.
  const anio = inject(AnioService).seleccionado();
  if (anio && !r.params.has('anio') && !/\/(auth|school-years)(\/|$)/.test(r.url)) {
    r = r.clone({ setParams: { anio } });
  }
  return next(r).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !req.url.includes('/auth/')) {
        auth.logout();
      }
      const detail =
        typeof err.error?.detail === 'string'
          ? err.error.detail
          : Array.isArray(err.error?.detail)
            ? err.error.detail.map((d: any) => d.msg).join('; ')
            : err.status === 0
              ? 'No se pudo conectar con el servidor'
              : `Error ${err.status}`;
      snack.open(detail, 'Cerrar', { duration: 6000 });
      return throwError(() => err);
    }),
  );
};
