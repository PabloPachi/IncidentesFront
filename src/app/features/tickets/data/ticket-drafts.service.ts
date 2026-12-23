import { Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiError } from '../../../core/api/api-error';
import { EvidenceApiService, AssociationType } from '../../evidence/data/evidence-api.service';

export interface TicketDraftFile {
  readonly file: File;
  readonly previewUrl: string;
  readonly type: AssociationType;
  readonly uploadId: string;
}
export interface TicketDraft {
  readonly knowledgeId: string;
  readonly files: TicketDraftFile[];
}

@Injectable({ providedIn: 'root' })
export class TicketDraftsService {
  private readonly drafts = signal<Record<string, TicketDraft>>({});
  private readonly uploads = new Map<string, Promise<string | null>>();
  constructor(private readonly evidenceApi: EvidenceApiService) {}
  get(code: string): TicketDraft | null { return this.drafts()[code] ?? null; }

  stage(code: string, knowledgeId: string, files: readonly File[]): void {
    this.addFiles(code, knowledgeId, files.map(file => ({ file, type: 'ERROR', uploadId: crypto.randomUUID() })));
  }
  addFiles(code: string, knowledgeId: string, files: readonly { file: File; type: AssociationType; uploadId: string }[]): void {
    if (!files.length) return;
    const current = this.get(code);
    if (current && current.knowledgeId !== knowledgeId) throw new Error('Los archivos pendientes pertenecen a otro registro.');
    this.drafts.update(drafts => ({ ...drafts, [code]: {
      knowledgeId, files: [...(current?.files ?? []), ...files.map(item => ({ ...item, previewUrl: URL.createObjectURL(item.file) }))],
    } }));
  }

  removeFile(code: string, uploadId: string): void {
    if (this.uploads.has(code)) return;
    const draft = this.get(code);
    if (!draft) return;
    draft.files.filter(file => file.uploadId === uploadId).forEach(file => URL.revokeObjectURL(file.previewUrl));
    const files = draft.files.filter(file => file.uploadId !== uploadId);
    this.drafts.update(drafts => {
      const next = { ...drafts };
      if (files.length) next[code] = { ...draft, files }; else delete next[code];
      return next;
    });
  }

  // Keep each identifier until its response is confirmed; retries reuse the same upload.
  uploadPending(code: string): Promise<string | null> {
    const current = this.uploads.get(code);
    if (current) return current;
    const upload = this.uploadFiles(code).finally(() => this.uploads.delete(code));
    this.uploads.set(code, upload);
    return upload;
  }
  private async uploadFiles(code: string): Promise<string | null> {
    let completed = 0;
    while (this.get(code)?.files.length) {
      const draft = this.get(code)!;
      const item = draft.files[0];
      try {
        await firstValueFrom(this.evidenceApi.upload(draft.knowledgeId, item.type, item.file, item.uploadId));
        URL.revokeObjectURL(item.previewUrl);
        this.drafts.update(drafts => ({ ...drafts, [code]: { ...drafts[code], files: drafts[code].files.filter(file => file.uploadId !== item.uploadId) } }));
        completed++;
      } catch (error) {
        return `El incidente y su reporte técnico están guardados. Se confirmaron ${completed} imágenes en este envío; quedan ${draft.files.length} pendientes. No se confirmó «${item.file.name}»: ${apiError(error)} Reintenta los archivos pendientes; no se creará otro incidente.`;
      }
    }
    this.drafts.update(drafts => { const next = { ...drafts }; delete next[code]; return next; });
    return null;
  }
}
