import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { TicketsApiService } from '../../tickets/data/tickets-api.service';
import { Report } from '../models/report.model';
@Injectable({ providedIn: 'root' })
export class ReportsApiService {
  private readonly tickets = inject(TicketsApiService);
  getAll() {
    return this.tickets.getAll().pipe(map(tickets => {
      const generatedAt = new Date().toISOString();
      return [
        { id: 'SOLICITUD', title: 'Solicitudes pendientes' }, { id: 'EN_PROCESO', title: 'En proceso' },
        { id: 'RESUELTO', title: 'Resueltos' }, { id: 'CERRADO', title: 'Cerrados' },
        { id: 'RECHAZADO', title: 'Rechazados' }, { id: 'CANCELADO', title: 'Cancelados' },
      ].map(item => ({ ...item, generatedAt, totalTickets: tickets.filter(ticket => {
        const key = ticket.status.replace(/([a-z])([A-Z])/g, '$1_$2').trim().toUpperCase();
        return (key === 'SOLUCIONADO' ? 'RESUELTO' : key) === item.id;
      }).length } satisfies Report));
    }));
  }
}
