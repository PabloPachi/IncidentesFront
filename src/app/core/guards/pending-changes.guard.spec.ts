import { TestBed } from '@angular/core/testing';
import { AuthStore } from '../auth/auth.store';
import { FeedbackService } from '../feedback/feedback.service';
import { pendingChangesGuard, PendingChangesView } from './pending-changes.guard';

describe('Proteccion de cambios pendientes', () => {
  let feedback: FeedbackService;
  let view: PendingChangesView;
  beforeEach(() => {
    TestBed.configureTestingModule({});
    TestBed.inject(AuthStore).setSession({ id: 1, email: 'user@example.com', role: 'ADMIN', menu: [] });
    feedback = TestBed.inject(FeedbackService);
    view = { isProcessing: () => false, hasPendingChanges: () => true };
  });
  const leave = (component: PendingChangesView) => TestBed.runInInjectionContext(() => pendingChangesGuard(component, {} as never, {} as never, {} as never));
  it('mantiene al usuario en el formulario si vuelve de la confirmacion', async () => {
    const result = leave(view);
    expect(feedback.pending()?.title).toContain('sin guardar');
    feedback.answer(false);
    expect(await result).toBe(false);
  });
  it('permite salir cuando el usuario confirma descartar sus cambios', async () => {
    const result = leave(view); feedback.answer(true);
    expect(await result).toBe(true);
  });
  it('no abre confirmaciones si no hay cambios', () => {
    view.hasPendingChanges = () => false;
    expect(leave(view)).toBe(true); expect(feedback.pending()).toBeNull();
  });
  it('evita abandonar una operacion de escritura que sigue en curso', () => {
    view.isProcessing = () => true;
    expect(leave(view)).toBe(false); expect(feedback.pending()).toBeNull();
  });
  it('permite ir al login al cerrar o perder la sesion', () => {
    TestBed.inject(AuthStore).clear();
    expect(leave(view)).toBe(true); expect(feedback.pending()).toBeNull();
  });
});
