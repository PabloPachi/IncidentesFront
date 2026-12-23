export type TicketStatus = 'SOLICITUD' | 'EN_PROCESO' | 'RESUELTO' | 'CERRADO' | 'RECHAZADO' | 'CANCELADO' | 'Solicitud' | 'EnProceso' | 'Solucionado' | string;
export interface Ticket {
  readonly codeTicket: string;
  readonly title: string;
  readonly technicalError: string;
  readonly status: TicketStatus;
  readonly createdAt?: string;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly errorKnowledgeId: string;
  readonly assignedDeveloperId?: string | null;
  readonly createdByUserId?: string;
  readonly rejectionReason?: string | null;
  readonly updatedAt?: string;
}
export interface CreateTicketRequest {
  readonly title: string;
  readonly technicalError: string;
}



export type UpdateTicketRequest = Partial<Pick<CreateTicketRequest, 'title'>>;
export interface TicketFilter { readonly status?: TicketStatus; }

