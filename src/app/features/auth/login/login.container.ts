import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApiService } from '../data/auth-api.service';
import { apiError } from '../../../core/api/api-error';
import { FeedbackService } from '../../../core/feedback/feedback.service';
import { FeedbackMessageComponent } from '../../../shared/ui/feedback/feedback-message.component';
import { ElementRef } from '@angular/core';
import { AuthStore } from '../../../core/auth/auth.store';
import { SessionVerificationError } from '../auth.model';
import { FeedbackOutletComponent } from '../../../shared/ui/feedback/feedback-outlet.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';


// SRP: container smart. Orquesta formulario + servicio + store + navegación.
// Nunca construye HTML de inputs ni hace HttpClient directo (delega a AuthApiService).
@Component({
  selector: 'app-login',
  standalone: true,
  imports :[ReactiveFormsModule, FeedbackMessageComponent, FeedbackOutletComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl:'./login.container.html'
})
export class LoginContainer {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly feedback = inject(FeedbackService);
  private readonly store = inject(AuthStore);
  private readonly element: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');
  protected readonly phase = signal<'idle' | 'verifying' | 'opening'>('idle');
  protected readonly isShowPassword = signal(false);
  protected readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  protected async toggleShowPassword() : Promise<void> {
    this.isShowPassword.set(this.isShowPassword()?false:true);

  }
  protected async onSubmit(): Promise<void> {
    if (this.isSubmitting()) return;
    this.errorMessage.set('');
    this.feedback.clear();
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.element.nativeElement.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
      return;
    }
    this.isSubmitting.set(true);
    try {
      await firstValueFrom(this.api.login(this.loginForm.getRawValue()));
      this.successMessage.set('¡Bienvenido! Has iniciado sesión correctamente.');
      await new Promise(resolve => setTimeout(resolve, 250));
      this.successMessage.set('redireccionando...');
      await new Promise(resolve => setTimeout(resolve, 100));
      // No se anuncia éxito antes de que la navegación haya terminado: evita una
      // confirmación falsa si el guard devuelve al formulario de acceso.
      const navigated = await this.router.navigateByUrl('/inicio');
      if (!navigated || this.router.url === '/auth/login') {
        throw new SessionVerificationError();
      }
      this.feedback.clear();
    } catch (error) {
      this.isSubmitting.set(false);
      this.store.clear();
      this.errorMessage.set(error instanceof SessionVerificationError ? error.message : apiError(error, 'login'));
    } finally {
      this.isSubmitting.set(false);
    }
  }
}


