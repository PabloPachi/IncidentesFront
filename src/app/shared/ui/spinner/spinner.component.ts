import { Component, ChangeDetectionStrategy } from '@angular/core';

// SRP: indicador de carga. Sin lógica.
@Component({
  selector: 'app-spinner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="inline-block size-[17px] flex-none animate-spin rounded-full border-2 border-current border-r-transparent" role="status" aria-label="Cargando"></span>`,
})
export class SpinnerComponent {}
