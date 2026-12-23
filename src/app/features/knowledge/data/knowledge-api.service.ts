import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '../../../core/config/environment';
export interface KnowledgeRequest {
  codeTicket: string;
  rootCause?: string;
  technicalError?: string;
  resolutionApplied?: string;
}
export interface Knowledge extends KnowledgeRequest {
  errorKnowledgeId: string;
}
@Injectable({ providedIn: 'root' })
export class KnowledgeApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).knowledgePath;
  private url(id: string) {
    return this.base + '/' + encodeURIComponent(id);
  }
  forTicket(codeTicket: string) {
    return this.http.get<Knowledge[]>(this.base, { params: { codeTicket } });
  }
  create(body: KnowledgeRequest) {
    return this.http.post<Knowledge>(this.base, body);
  }
  get(id: string) {
    return this.http.get<Knowledge>(this.url(id));
  }
  update(id: string, body: KnowledgeRequest) {
    return this.http.put<Knowledge>(this.url(id), body);
  }
  delete(id: string) {
    return this.http.delete<void>(this.url(id));
  }
}
