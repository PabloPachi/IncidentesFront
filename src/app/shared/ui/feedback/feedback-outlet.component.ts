import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FeedbackService } from '../../../core/feedback/feedback.service';
import { FeedbackMessageComponent } from './feedback-message.component';

// Los avisos de sesión se muestran dentro de la pantalla activa, junto a su contenido.
@Component({
  selector: 'app-feedback-outlet', imports: [FeedbackMessageComponent], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (notice of feedback.messages(); track notice.id) {
    <app-feedback-message [tone]="notice.tone" [title]="notice.title" [message]="notice.message" [dismissible]="true" (dismissed)="feedback.dismiss(notice.id)" />
  }`,
})
export class FeedbackOutletComponent { protected readonly feedback = inject(FeedbackService); }
