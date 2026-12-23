import { Component, ChangeDetectionStrategy, input } from '@angular/core';

// SRP: tabla genérica por proyección de contenido. Sin HTTP.
@Component({
  selector: 'app-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="relative max-w-full min-w-0 overflow-auto overscroll-x-contain"><table class="w-full border-collapse text-left text-[13px] max-md:min-w-[600px]">@if (caption()) { <caption class="sr-only">{{ caption() }}</caption> }<ng-content /></table></div>`,
})
export class TableComponent {
  readonly caption = input('');
}
