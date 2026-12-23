import { afterRenderEffect, Component, ChangeDetectionStrategy, ElementRef, input, output, viewChild } from '@angular/core';
@Component({
  selector: 'app-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog [attr.aria-label]="label()" [attr.aria-busy]="busy()"
      class="m-auto max-h-[calc(100dvh-48px)] w-[min(640px,calc(100vw-32px))] overflow-y-auto rounded-[28px] border border-line bg-surface p-0 text-ink shadow-overlay backdrop:bg-overlay backdrop:backdrop-blur-[4px] max-md:max-h-[calc(100dvh-24px)]"
      (cancel)="$event.preventDefault(); requestClose()">
      <ng-content />
    </dialog>
  `,
})
export class ModalComponent {
  readonly open = input(false);
  readonly label = input('Crear incidente');
  readonly busy = input(false);
  readonly closed = output<void>();
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  protected requestClose(): void { if (!this.busy()) this.closed.emit(); }
  constructor() {
    afterRenderEffect(() => {
      const dialog = this.dialog()?.nativeElement;
      if (!dialog) return;
      if (this.open() && !dialog.open) dialog.showModal();
      else if (!this.open() && dialog.open) dialog.close();
    });
  }
}
