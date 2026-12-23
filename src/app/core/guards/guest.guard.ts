import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthApiService } from '../../features/auth/data/auth-api.service';
import { AuthStore } from '../auth/auth.store';

export const guestGuard: CanMatchFn = () => {
  const store = inject(AuthStore);
  const router = inject(Router);

  if (!isPlatformBrowser(inject(PLATFORM_ID))) return true;

  return inject(AuthApiService).checkSession().pipe(
    map(() => router.createUrlTree(['/inicio'])),
    catchError(() => {
      store.clear();
      return of(true);
    }),
  );
};
