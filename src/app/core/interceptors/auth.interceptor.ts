import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_CONFIG } from '../config/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(APP_CONFIG);
  const path = req.url.split('?')[0];
  const authBase = config.authLoginPath.replace(/\/login$/, '');
  const protectedRequest = [authBase, config.ticketsPath, config.knowledgePath, config.evidencePath]
    .some(base => path === base || path.startsWith(base + '/'));

  if (!protectedRequest )
    return next(req);

  return next(req.clone({ withCredentials: true, transferCache: false }));
};

