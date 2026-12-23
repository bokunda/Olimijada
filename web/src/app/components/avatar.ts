import { Component, computed, input } from '@angular/core';

/** The first letter of the name on a colour that is always the same for that name. */
@Component({
  selector: 'app-avatar',
  template: `{{ name().charAt(0) }}`,
  host: { 'aria-hidden': 'true', '[style.background-color]': 'color()' },
  styles: `
    :host { display: inline-grid; flex: none; width: 32px; height: 32px; place-items: center; border-radius: 50%; color: #fff; font-size: 16px; font-weight: 700; line-height: 1; text-shadow: none; text-transform: uppercase; }
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  protected readonly color = computed(() => {
    let hash = 0;
    for (const letter of this.name()) hash = (hash * 31 + letter.charCodeAt(0)) % 360;
    return `hsl(${hash} 60% 32%)`;
  });
}
