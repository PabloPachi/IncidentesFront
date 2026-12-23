import { Pipe, PipeTransform } from '@angular/core';

// SRP: formato de fecha genérico.
@Pipe({ name: 'dateFormat', standalone: true })
export class DateFormatPipe implements PipeTransform {
  transform(value: Date | string | null): string {
    if (!value) return '—';
    return new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(new Date(value));
  }
}
