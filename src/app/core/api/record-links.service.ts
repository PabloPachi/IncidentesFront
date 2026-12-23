import { Injectable } from '@angular/core';

// Solo guarda referencias; los registros siempre se consultan al backend.
@Injectable({ providedIn: 'root' })
export class RecordLinksService {
  get(scope: string): string[] {
    try { return JSON.parse(localStorage.getItem('PSEP.links.' + scope) ?? '[]'); }
    catch { return []; }
  }
  add(scope: string, id: string): void {
    try { localStorage.setItem('PSEP.links.' + scope, JSON.stringify([...new Set([...this.get(scope), id])])); }
    catch { /* El acceso por ID sigue disponible. */ }
  }
  remove(scope: string, id: string): void {
    try { localStorage.setItem('PSEP.links.' + scope, JSON.stringify(this.get(scope).filter(value => value !== id))); }
    catch { /* Referencias opcionales. */ }
  }
}
