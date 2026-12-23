import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

export type FeedbackTone = 'success' | 'error' | 'warning' | 'info';

@Component({
  selector: 'app-feedback-message',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="containerClasses()"
      [attr.role]="announce() ? (tone() === 'error' ? 'alert' : 'status') : null" aria-atomic="true">
      <span class="mt-px grid size-5 shrink-0 place-items-center rounded-full border border-current/30 text-xs font-semibold" aria-hidden="true">{{ symbol() }}</span>
      <div class="min-w-0 flex-1">
        <p class="m-0 font-medium tracking-tight">{{ title() }}</p>
        <p class="mt-1 mb-0 leading-relaxed break-words whitespace-pre-line opacity-90">{{ message() }}</p>
        <ng-content />
        </div>
      @if (dismissible()) {
        <button type="button" class="-my-1 -mr-2 -ml-0 size-8 rounded-full border-0 bg-transparent text-lg opacity-70 hover:opacity-100 hover:bg-line/50 transition-colors" [attr.aria-label]="'Cerrar aviso: ' + title()" (click)="dismissed.emit()">×</button>
      }
    </div>
  `,
})
export class FeedbackMessageComponent {
  readonly tone = input<FeedbackTone>('info');
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly announce = input(true);
  readonly dismissible = input(false);
  readonly dismissed = output<void>();
  readonly symbol = computed(() => ({ success: '✓', error: '✕', warning: '!', info: 'i' })[this.tone()]);
  
  protected readonly containerClasses = computed(() => {
    // Paleta estilo Vercel: bordes sutiles, fondos casi planos y texto de alto contraste pero elegante
    const tones: Record<FeedbackTone, string> = {
      success: 'border-success/20 bg-success-soft text-success-strong',
      error: 'border-danger/20 bg-danger-soft text-danger-strong',
      warning: 'border-warning/20 bg-warning-soft text-warning-strong',
      info: 'border-line bg-surface-muted text-ink',
    };
    return `mb-4 flex items-start gap-3 rounded-[20px] border px-5 py-4 text-left text-[13px] shadow-soft transition-all ${tones[this.tone()]}`;
  });
}
