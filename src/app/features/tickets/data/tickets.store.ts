import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiError } from '../../../core/api/api-error';
import { TicketsApiService } from './tickets-api.service';
import { CreateTicketRequest, Ticket } from '../models/ticket.model';

@Injectable({ providedIn: 'root' })
export class TicketsStore {
  private readonly api = inject(TicketsApiService);
  readonly tickets = signal<Ticket[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly createError = signal('');
  readonly lastUpdated = signal<Date | null>(null);
  async load(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true); this.error.set('');
    try { this.tickets.set(await firstValueFrom(this.api.getAll())); this.lastUpdated.set(new Date()); }
    catch (error) { this.error.set(apiError(error)); }
    finally { this.loading.set(false); }
  }
  async create(payload: CreateTicketRequest): Promise<Ticket | null> {
    if (this.saving()) return null;
    this.saving.set(true); this.createError.set('');
    try {
      const created = await firstValueFrom(this.api.create(payload));
      this.tickets.update(list => [created, ...list.filter(ticket => ticket.codeTicket !== created.codeTicket)]);
      return created;
    } catch (error) { this.createError.set(apiError(error)); return null; }
    finally { this.saving.set(false); }
  }
}
