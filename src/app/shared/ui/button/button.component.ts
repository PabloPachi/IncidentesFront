import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';

// SRP: botón reutilizable. Sin servicios, sin router. Solo Input/Output.
@Component({
  selector: 'app-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-transparent bg-accent px-4 py-2.5 text-sm font-semibold leading-5 text-accent-contrast transition-colors hover:bg-accent-hover" [disabled]="disabled()" [type]="type()" (click)="pressed.emit()"><ng-content /></button>`,
})
export class ButtonComponent {
  readonly disabled = input(false);
  readonly type = input<'button' | 'submit'>('button');
  readonly pressed = output<void>();
}
