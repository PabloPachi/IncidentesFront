import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '../../../core/config/environment';
export type AssociationType = 'ERROR' | 'CAUSE' | 'RESOLUTION';
export interface Evidence {
  imageEvidenceId: string;
  errorKnowledgeId: string;
  ticketId?: number;
  gridFsFileId?: string;
  fileName: string;
  mimeType: string;
  associationType: AssociationType;
  imageUrl?: string;
  downloadUrl?: string;
}
@Injectable({ providedIn: 'root' })
export class EvidenceApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).evidencePath;
  private url(id: string) {
    return this.base + '/' + encodeURIComponent(id);
  }
  upload(knowledgeId: string, associationType: AssociationType, file: File, uploadId: string = crypto.randomUUID()) {
    const body = new FormData();
    body.append('KnowledgeId', knowledgeId);
    body.append('UploadId', uploadId);
    body.append('AssociationType', associationType);
    body.append('File', file);
    return this.http.post<Evidence>(this.base, body);
  }
  forKnowledge(knowledgeId: string) {
    return this.http.get<Evidence[]>(this.base, { params: { knowledgeId } });
  }
  get(id: string) {
    return this.http.get<Evidence>(this.url(id));
  }
  // HttpClient envía también la cookie de sesión para imágenes y descargas.
  preview(id: string) {
    return this.http.get(this.url(id) + '/preview', { responseType: 'blob' });
  }
  image(id: string) {
    return this.http.get(this.url(id) + '/image', { responseType: 'blob' });
  }
  update(id: string, body: { fileName?: string; associationType?: AssociationType }) {
    return this.http.put<Evidence>(this.url(id), body);
  }

  delete(id: string){
    return this.http.delete(this.url(id));
  }
}
