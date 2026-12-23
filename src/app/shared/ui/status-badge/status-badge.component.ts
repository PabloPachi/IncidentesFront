import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TicketStatusPipe } from '../../pipes/ticket-status.pipe';

@Component({
  selector: 'app-status-badge', imports: [TicketStatusPipe], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="badgeClasses()" [attr.data-status]="key()"><span class="size-[5px] rounded-full bg-current" aria-hidden="true"></span>{{ status() | ticketStatus }}</span>`,
})
export class StatusBadgeComponent {
  readonly status = input.required<string>();
  protected readonly key = computed(() => {
    const key = this.status().replace(/([a-z])([A-Z])/g, '$1_$2').trim().toUpperCase();
    return key === 'SOLUCIONADO' ? 'RESUELTO' : key;
  });
  protected readonly badgeClasses = computed(() => {
    const tones: Record<string, string> = {
      SOLICITUD: 'border-warning/40 bg-warning-soft text-warning-strong',
      EN_PROCESO: 'border-info/40 bg-info-soft text-info-strong',
      RESUELTO: 'border-success/40 bg-success-soft text-success-strong',
      CERRADO: 'border-success/40 bg-success-soft text-success-strong',
      RECHAZADO: 'border-danger/40 bg-danger-soft text-danger-strong',
    };
    const tone = tones[this.key()] ?? 'border-line bg-surface-subtle text-muted';
    return `inline-flex items-center gap-[7px] rounded-md border px-[10px] py-[5px] text-[11px] font-semibold whitespace-nowrap ${tone}`;
  });
}
