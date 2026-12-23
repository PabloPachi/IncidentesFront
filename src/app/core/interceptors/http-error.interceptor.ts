import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthStore } from '../auth/auth.store';
import { APP_CONFIG } from '../config/environment';
import { FeedbackService } from '../feedback/feedback.service';

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const store = inject(AuthStore);
  const router = inject(Router);
  const config = inject(APP_CONFIG);
  const feedback = inject(FeedbackService);
  const isProtected = [config.ticketsPath, config.knowledgePath, config.evidencePath]
    .some(base => req.url === base || req.url.startsWith(base + '/'));
  return next(req).pipe(catchError((error: HttpErrorResponse) => {
    if (error.status === 401 && isProtected) {
      store.clear();
      feedback.show('warning', 'Vuelve a iniciar sesión', 'Tu sesión ya no está disponible. Inicia sesión nuevamente para continuar. Revisa el estado de tu última operación antes de repetirla.', true);
      void router.navigate(['/auth/login']);
    }
    return throwError(() => error);
  }));
};

