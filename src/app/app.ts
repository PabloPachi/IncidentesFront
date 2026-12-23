import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FeedbackHostComponent } from './shared/ui/feedback/feedback-host.component';

@Component({
  imports: [RouterOutlet, FeedbackHostComponent],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('psep-frontend');
}
