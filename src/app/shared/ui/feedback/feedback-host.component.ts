import { afterRenderEffect, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, viewChild } from '@angular/core';
import { Router, NavigationStart } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FeedbackService } from '../../../core/feedback/feedback.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-feedback-host', imports: [IconComponent], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="m-auto w-[min(480px,calc(100vw-32px))] max-h-[calc(100dvh-48px)] overflow-y-auto rounded-[14px] border border-line bg-surface p-0 text-ink shadow-overlay backdrop:bg-overlay backdrop:backdrop-blur-[3px]" aria-labelledby="confirmation-title" aria-describedby="confirmation-description" (cancel)="$event.preventDefault(); feedback.answer(false)">
      <div class="flex items-start justify-between gap-4 border-b border-line p-6">
        <div>
          <p class="mt-0 mb-2 text-[11px] font-bold tracking-[.13em] text-accent uppercase">CONFIRMACIÓN</p><h2 id="confirmation-title" class="mt-0 mb-1.5 text-xl font-semibold tracking-[-.025em]">{{ feedback.pending()?.title }}</h2><p id="confirmation-description" class="m-0 text-[13px] leading-relaxed text-muted">{{ feedback.pending()?.message }}</p>
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-muted px-6 py-5">
        <div class="flex flex-wrap items-center gap-2.5">
          <button #cancel type="button" class="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-accent bg-surface px-4 py-2.5 text-sm leading-5 font-semibold text-accent transition-colors" autofocus (click)="feedback.answer(false)">Volver
          </button>
          <button type="button" [class]="feedback.pending()?.destructive ? 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-transparent bg-accent px-4 py-2.5 text-sm leading-5 font-semibold text-accent-contrast transition-colors hover:bg-accent' : 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-transparent bg-accent px-4 py-2.5 text-sm leading-5 font-semibold text-accent-contrast transition-colors hover:bg-accent-hover'" (click)="feedback.answer(true)">
            <app-icon name="check" />{{ feedback.pending()?.confirmLabel }}</button>
            </div>
        </div>
    </dialog>
  `,
})
export class FeedbackHostComponent {
  protected readonly feedback = inject(FeedbackService);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly cancel = viewChild<ElementRef<HTMLButtonElement>>('cancel');
  constructor() {
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationStart) { this.feedback.answer(false); this.feedback.clearTransient(); }
    });
    inject(DestroyRef).onDestroy(() => this.feedback.answer(false));
    afterRenderEffect(() => {
      const element = this.dialog()?.nativeElement;
      if (!element) return;
      if (this.feedback.pending() && !element.open) { element.showModal(); this.cancel()?.nativeElement.focus(); }
      else if (!this.feedback.pending() && element.open) element.close();
    });
  }
}
