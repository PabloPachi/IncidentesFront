import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { FeedbackService } from '../feedback/feedback.service';
import { AuthStore } from '../auth/auth.store';

export interface PendingChangesView { hasPendingChanges(): boolean; isProcessing(): boolean }

export const pendingChangesGuard: CanDeactivateFn<PendingChangesView> = component => {
  if (!inject(AuthStore).isAuthenticated()) return true;
  if (component.isProcessing()) return false;
  if (!component.hasPendingChanges()) return true;
  return inject(FeedbackService).confirm({
    title: 'Salir con cambios sin guardar',
    message: 'Los cambios del formulario y las imágenes que no guardaste se perderán al salir de esta pantalla.',
    confirmLabel: 'Salir sin guardar', destructive: true,
  });
};
