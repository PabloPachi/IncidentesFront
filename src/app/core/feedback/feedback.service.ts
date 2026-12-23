import { Injectable, signal } from '@angular/core';
import { FeedbackTone } from '../../shared/ui/feedback/feedback-message.component';

export interface Notice { id: number; tone: FeedbackTone; title: string; message: string; persistOnNavigation?: boolean }
export interface Confirmation { title: string; message: string; confirmLabel: string; destructive?: boolean }

@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private sequence = 0;
  private readonly notices = signal<Notice[]>([]);
  readonly messages = this.notices.asReadonly();
  private readonly confirmation = signal<Confirmation | null>(null);
  readonly pending = this.confirmation.asReadonly();
  private settle: ((value: boolean) => void) | null = null;

  show(tone: FeedbackTone, title: string, message: string, persistOnNavigation = false): void {
    // Los resultados de operaciones pertenecen a su pantalla; solo los avisos de sesión cruzan rutas.
    if (this.notices().some(n => n.tone === tone && n.title === title && n.message === message)) return;
    this.notices.update(items => [...items, { id: ++this.sequence, tone, title, message, persistOnNavigation }]);
  }
  dismiss(id: number): void { this.notices.update(items => items.filter(item => item.id !== id)); }
  clear(): void { this.notices.set([]); }
  clearTransient(): void { this.notices.update(items => items.filter(item => item.persistOnNavigation)); }
  confirm(options: Confirmation): Promise<boolean> {
    if (this.settle) return Promise.resolve(false);
    this.confirmation.set(options);
    return new Promise(resolve => { this.settle = resolve; });
  }
  answer(value: boolean): void {
    const resolve = this.settle;
    this.settle = null;
    this.confirmation.set(null);
    resolve?.(value);
  }
}
