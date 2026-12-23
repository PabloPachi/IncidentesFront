import { Directive, ElementRef, output, HostListener } from '@angular/core';

// SRP: detecta click fuera del host. Sin dependencias de dominio.
@Directive({ selector: '[appClickOutside]', standalone: true })
export class ClickOutsideDirective {
  readonly appClickOutside = output<void>();

  constructor(private el: ElementRef<HTMLElement>) {}

  @HostListener('document:click', ['$event.target'])
  onClick(target: EventTarget | null): void {
    if (target instanceof HTMLElement && !this.el.nativeElement.contains(target)) this.appClickOutside.emit();
  }
}
