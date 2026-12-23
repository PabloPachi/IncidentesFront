import { Pipe, PipeTransform } from '@angular/core';
import { TicketStatus } from '../../features/tickets/models/ticket.model';
@Pipe({ name: 'ticketStatus', standalone: true })
export class TicketStatusPipe implements PipeTransform {
  transform(status: TicketStatus): string {
    const normalized = status.trim().replace(/[a-z][A-Z]/g, value => `${value[0]}_${value[1]}`).toUpperCase();
    return ({ SOLICITUD: 'Solicitud', EN_PROCESO: 'En proceso', RESUELTO: 'Resuelto', SOLUCIONADO: 'Resuelto', CERRADO: 'Cerrado', RECHAZADO: 'Rechazado', CANCELADO: 'Cancelado' } as Record<string, string>)[normalized] ?? status;
  }
}

