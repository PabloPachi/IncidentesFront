import { CanMatchFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthStore } from '../auth/auth.store';
import { PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { catchError, map, of } from 'rxjs';
import { AuthApiService } from '../../features/auth/data/auth-api.service';

export const authGuard: CanMatchFn = () => {
  const store = inject(AuthStore);
  const router = inject(Router);
  const login = router.createUrlTree(['/auth/login']);
  if (!isPlatformBrowser(inject(PLATFORM_ID))) return login;
  return inject(AuthApiService).checkSession().pipe(
    map(() => true),
    catchError(() => { store.clear(); return of(login); }),
  );
};

