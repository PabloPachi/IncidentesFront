import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { MatIcon, MatIconRegistry } from '@angular/material/icon';
import { MATERIAL_ICON_SVGS } from './material-symbols';

export type IconName =
  | 'inbox'
  | 'plus'
  | 'search'
  | 'refresh'
  | 'arrow'
  | 'back'
  | 'check'
  | 'close'
  | 'file'
  | 'book'
  | 'assign'
  | 'review'
  | 'logout'
  | 'menu'
  | 'shield'
  | 'download'
  | 'image'
  | 'chart'
  | 'edit'
  | 'sun'
  | 'moon';
export type IconSize = 'sm' | 'md' | 'lg';

const MATERIAL_SYMBOLS: Record<IconName, string> = {
  inbox: 'inbox',
  plus: 'add',
  search: 'search',
  refresh: 'refresh',
  arrow: 'arrow_forward',
  back: 'arrow_back',
  check: 'check',
  close: 'close',
  file: 'description',
  book: 'menu_book',
  assign: 'person_add',
  review: 'fact_check',
  logout: 'logout',
  menu: 'menu',
  shield: 'verified_user',
  download: 'download',
  image: 'image',
  chart: 'bar_chart',
  edit: 'edit',
  sun: 'light_mode',
  moon: 'dark_mode',
};

@Component({
  selector: 'app-icon',
  imports: [MatIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[class]': 'hostClasses()' },
  styles: `
    mat-icon.app-icon {
      width: 1em;
      height: 1em;
      font-size: inherit;
      line-height: 1;
    }
  `,
  template: `<mat-icon class="app-icon" [svgIcon]="symbol()" />`,
})
export class IconComponent {
  private static readonly registeredRegistries = new WeakSet<MatIconRegistry>();
  private readonly registry = inject(MatIconRegistry);
  private readonly sanitizer = inject(DomSanitizer);

  readonly name = input<IconName>('inbox');
  readonly size = input<IconSize>('md');
  protected readonly symbol = computed(() => MATERIAL_SYMBOLS[this.name()]);
  protected readonly hostClasses = computed(() => {
    const sizes: Record<IconSize, string> = { sm: 'text-base', md: 'text-xl', lg: 'text-3xl' };
    return `inline-flex flex-none items-center justify-center align-middle leading-none ${sizes[this.size()]}`;
  });

  constructor() {
    if (IconComponent.registeredRegistries.has(this.registry)) return;

    for (const [name, svg] of Object.entries(MATERIAL_ICON_SVGS)) {
      this.registry.addSvgIconLiteral(name, this.sanitizer.bypassSecurityTrustHtml(svg));
    }
    IconComponent.registeredRegistries.add(this.registry);
  }
}
