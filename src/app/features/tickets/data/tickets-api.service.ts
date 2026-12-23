import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '../../../core/config/environment';
import { CreateTicketRequest, Ticket, UpdateTicketRequest } from '../models/ticket.model';

@Injectable({ providedIn: 'root' })
export class TicketsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).ticketsPath;
  private url(code: string): string { return `${this.base}/${encodeURIComponent(code)}`; }
  getAll() { return this.http.get<Ticket[]>(this.base); }
  get(code: string) { return this.http.get<Ticket>(this.url(code)); }
  getAudit(code: string) { return this.http.get<TicketAuditEntry[]>(this.url(code) + '/audit'); }
  create(payload: CreateTicketRequest) { return this.http.post<Ticket>(this.base, payload); }
  update(code: string, payload: UpdateTicketRequest) { return this.http.put<Ticket>(this.url(code), payload); }
  startProgress(code: string) { return this.http.put<Ticket>(this.url(code) + '/start-progress', null); }
  approve(code: string) { return this.http.put<Ticket>(this.url(code) + '/approve', null); }
  reject(code: string, reason: string) { return this.http.put<Ticket>(this.url(code) + '/reject', { reason }); }
  assign(code: string, developerId: string) { return this.http.put<Ticket>(this.url(code) + '/assign', { developerId }); }
  acceptSolution(code: string) { return this.http.put<Ticket>(this.url(code) + '/accept-solution', null); }
  remove(code: string) { return this.http.delete<void>(this.url(code)); }
  resolve(code: string) { return this.http.put<Ticket>(this.url(code) + '/resolve', null); }
}

export interface TicketAuditEntry {
  readonly eventCode: string;
  readonly stageCode: string;
  readonly actorUserId: number | null;
  readonly actorName: string;
  readonly targetUserId: number | null;
  readonly targetName: string | null;
  readonly occurredAt: string;
  readonly comment: string | null;
  readonly isHistoricalApproximation: boolean;
}

