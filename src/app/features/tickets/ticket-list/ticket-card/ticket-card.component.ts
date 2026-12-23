import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { Ticket } from '../../models/ticket.model';
import { TicketStatusPipe } from '../../../../shared/pipes/ticket-status.pipe';

// SRP: presentacional puro. Solo pinta un Ticket. Sin servicios ni HTTP.
@Component({
  selector: 'app-ticket-card',
  standalone: true,
  imports: [TicketStatusPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="rounded-xl border border-line bg-surface p-4">
      <h3 class="font-semibold text-ink">{{ ticket().title }}</h3>
      <p class="text-sm text-muted">{{ ticket().technicalError }}</p>
      <span class="text-xs">{{ ticket().status | ticketStatus }}</span>
      <button type="button" class="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-transparent bg-accent px-4 py-2.5 text-sm leading-5 font-semibold text-accent-contrast transition-colors hover:bg-accent-hover" (click)="select.emit(ticket().codeTicket)">Ver detalle</button>
    </article>
  `,
})
export class TicketCardComponent {
  readonly ticket = input.required<Ticket>();
  readonly select = output<string>();
}
