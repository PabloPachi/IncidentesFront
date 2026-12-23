import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { FormGroup } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { LoginContainer } from './login.container';
import { AuthApiService } from '../data/auth-api.service';
import { AuthStore } from '../../../core/auth/auth.store';
import { FeedbackService } from '../../../core/feedback/feedback.service';
import { SessionVerificationError } from '../auth.model';

describe('Resultado real del inicio de sesion', () => {
  const user = { id: 1, email: 'dev@example.com', role: 'DESARROLLADOR', menu: ['dashboard'] };
  let router: { url: string; navigateByUrl: ReturnType<typeof vi.fn> };
  let api: { login: ReturnType<typeof vi.fn> };
  let store: AuthStore;
  let feedback: FeedbackService;
  beforeEach(() => {
    router = { url: '/inicio', navigateByUrl: vi.fn().mockResolvedValue(true) };
    api = { login: vi.fn(() => of(user)) };
    TestBed.configureTestingModule({ providers: [
      { provide: Router, useValue: router }, { provide: AuthApiService, useValue: api },
    ] });
    store = TestBed.inject(AuthStore);
    feedback = TestBed.inject(FeedbackService);
  });
  async function submit() {
    const component = TestBed.createComponent(LoginContainer).componentInstance as unknown as {
      onSubmit(): Promise<void>; loginForm: FormGroup; errorMessage(): string;
    };
    component.loginForm.setValue({ email: user.email, password: 'test' });
    store.setSession(user);
    await component.onSubmit();
    return component;
  }
  it('no muestra exito cuando la comprobacion de la sesion falla', async () => {
    api.login.mockReturnValue(throwError(() => new SessionVerificationError()));
    const component = await submit();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(feedback.messages()).toEqual([]);
    expect(store.isAuthenticated()).toBe(false);
    expect(component.errorMessage()).toContain('confirmar');
  });
  it('no muestra exito cuando la navegacion vuelve al login por el guard', async () => {
    router.url = '/auth/login';
    const component = await submit();
    expect(feedback.messages()).toEqual([]);
    expect(store.isAuthenticated()).toBe(false);
    expect(component.errorMessage()).toContain('confirmar');
  });
  it('no muestra exito cuando se cancela la navegacion', async () => {
    router.navigateByUrl.mockResolvedValue(false);
    await submit();
    expect(feedback.messages()).toEqual([]);
    expect(store.isAuthenticated()).toBe(false);
  });
  it('entra con sesion verificada sin notificaciones tardias de exito', async () => {
    await submit();
    expect(feedback.messages()).toHaveLength(0);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio');
    expect(store.isAuthenticated()).toBe(true);
  });
});
