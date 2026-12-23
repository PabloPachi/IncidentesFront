import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

export interface EvidenceUploadPreview {
  readonly id: string;
  readonly name: string;
  readonly preview: string;
}

@Component({
  selector: 'app-evidence-upload-zone',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div 
      #zone class="evidence-dropzone flex min-h-[176px] flex-col items-center justify-center gap-3 rounded-[24px] border-2
      border-dashed border-line-strong bg-surface-muted/60 px-5 py-6 text-center transition-all hover:border-accent hover:bg-accent-soft/40 
      focus:border-accent focus:bg-accent-soft/50 focus:outline-none data-[dragging=true]:border-accent data-[dragging=true]:bg-accent-soft 
      data-[dragging=true]:shadow-[0_0_0_4px_rgba(255,102,0,.12)]" [attr.data-dragging]="dragging()" tabindex="0" role="group" 
      [attr.aria-label]="label()" (click)="focusZone($event)" (paste)="paste($event)" (dragover)="dragOver($event)" (dragleave)="dragLeave($event)" 
      (drop)="drop($event)">
      
      @if (uploadEnabled()) { 
        <input 
          #picker [id]="inputId() || null" type="file" accept="image/png,image/jpeg,image/gif,image/webp" 
          multiple hidden [disabled]="disabled()" (change)="select($event)"
         /> 
      }
      @if (customContent()) {
        <div class="w-full text-left"><ng-content /></div>

        @if (uploadEnabled()) { 
          <div class="flex flex-wrap items-center justify-center gap-3">
            <button class="inline-flex min-h-9 items-center justify-center gap-2 
              rounded-md border border-accent bg-surface px-4 py-2 text-xs font-bold text-accent transition-colors hover:bg-accent-soft" type="button" 
              [disabled]="disabled()" (click)="picker()?.nativeElement.click()">
              <app-icon name="plus" />Añadir imágenes
            </button>
          </div>
        }
      } @else if (items().length) {
        <div class="grid w-full grid-cols-3 gap-3 text-left max-md:grid-cols-2">
          @for (item of items(); track item.id) {
            <figure class="m-0 min-w-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-2xs">
              <img class="h-32 w-full bg-surface-subtle object-contain" [src]="item.preview" [alt]="item.name" />
              <figcaption class="p-2.5 text-[11px] text-muted">
                <p class="m-0 min-w-0 truncate font-medium text-ink">{{ item.name }}</p>
                <button class="mt-1 inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[11px] text-danger hover:underline" type="button" [disabled]="disabled()" [attr.aria-label]="'Quitar ' + item.name" (click)="remove.emit(item.id)">
                Quitar
                </button>
              </figcaption>
            </figure>
          }
        </div>
        @if (uploadEnabled()) { 
          <div class="flex flex-wrap items-center justify-center gap-3">
            <button class="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-accent bg-surface px-4 py-2 text-xs font-bold text-accent transition-colors hover:bg-accent-soft" type="button" [disabled]="disabled()" (click)="picker()?.nativeElement.click()">
              <app-icon name="plus" />Añadir más imágenes
            </button>
            <span class="text-[11px] text-muted">También puedes arrastrar o pegar otra imagen aquí.</span>
          </div> }
      } @else {
        <span class="grid size-11 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden="true">
          <app-icon name="image" size="lg" />
        </span>
        <div>
          <h3 class="m-0 text-sm font-bold text-ink">Arrastra tus imágenes aquí</h3><p class="mt-1 mb-0 text-xs leading-relaxed text-muted">o selecciona archivos desde tu equipo</p>
        </div>
        @if (uploadEnabled()) { 
          <button class="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-accent bg-surface px-4 py-2 text-xs font-bold text-accent transition-colors hover:bg-accent-soft" type="button" [disabled]="disabled()" (click)="picker()?.nativeElement.click()">
            <app-icon name="image" />Seleccionar imágenes
          </button>
        }
      }
    </div>
  `,
})
export class EvidenceUploadZoneComponent {
  readonly items = input<readonly EvidenceUploadPreview[]>([]);
  readonly disabled = input(false);
  readonly uploadEnabled = input(true);
  readonly customContent = input(false);
  readonly inputId = input('');
  readonly label = input('Zona para adjuntar evidencias. Arrastra imágenes aquí, selecciona archivos o presiona Control más V para pegar una imagen.');
  readonly selected = output<readonly File[]>();
  readonly remove = output<string>();
  protected readonly dragging = signal(false);
  private readonly picker = viewChild<ElementRef<HTMLInputElement>>('picker');

  protected focusZone(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('button')) return;
    (event.currentTarget as HTMLElement).focus();
  }
  protected select(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.emitFiles(Array.from(input.files ?? []));
    input.value = '';
  }
  protected paste(event: ClipboardEvent): void {
    if (this.disabled() || !this.uploadEnabled()) return;
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const files = Array.from(clipboard.items ?? []).filter(item => item.kind === 'file').map(item => item.getAsFile()).filter((file): file is File => file !== null);
    if (!files.length) files.push(...Array.from(clipboard.files ?? []));
    if (!files.length) return;
    event.preventDefault();
    this.emitFiles(files);
  }
  protected dragOver(event: DragEvent): void {
    if (this.disabled() || !this.uploadEnabled()) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    this.dragging.set(true);
  }
  protected dragLeave(event: DragEvent): void {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !(event.currentTarget as HTMLElement).contains(next)) this.dragging.set(false);
  }
  protected drop(event: DragEvent): void {
    event.preventDefault(); this.dragging.set(false);
    if (!this.disabled() && this.uploadEnabled()) this.emitFiles(Array.from(event.dataTransfer?.files ?? []));
  }
  private emitFiles(files: readonly File[]): void { if (files.length) this.selected.emit(files); }
}
