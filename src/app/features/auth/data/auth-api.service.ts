import { Injectable, inject } from '@angular/core';
import { catchError, Observable, switchMap, tap, throwError } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '../../../core/config/environment';
import { AuthStore } from '../../../core/auth/auth.store';
import { AuthUser, SessionVerificationError } from '../auth.model';

export interface LoginCredentials {
  readonly email: string;
  readonly password: string;
}
// SRP: único servicio HTTP de auth en features. Sin formularios, sin Router.
@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_CONFIG);
  private readonly store = inject(AuthStore);
  private readonly base = this.config.authLoginPath.replace(/\/login$/, '');

  login(credentials: LoginCredentials): Observable<AuthUser> {
    return this.http.post<AuthUser>(this.config.authLoginPath, {
      email: credentials.email.trim().toLowerCase(),
      password: credentials.password,
    }, { withCredentials: true, transferCache: false }).pipe(
      // Un POST correcto no demuestra que el navegador haya aceptado la cookie.
      switchMap(() => this.checkSession().pipe(
        catchError(() => throwError(() => new SessionVerificationError())),
      )),
      catchError(error => {
        this.store.clear();
        return throwError(() => error);
      }),
    );
  }

  checkSession(): Observable<AuthUser> {
    return this.http.get<AuthUser>(this.base + '/check-session', {
      withCredentials: true, transferCache: false,
    }).pipe(
      tap(user => this.store.setSession(user)),
      catchError(error => {
        this.store.clear();
        return throwError(() => error);
      }),
    );
  }

  logout(): Observable<void> {
    return this.http.post<void>(this.base + '/logout', {}, { withCredentials: true })
      .pipe(tap(() => this.store.clear()));
  }
}
