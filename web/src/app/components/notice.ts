import { Component, input } from '@angular/core';

/** An empty list or something that could not be shown, with a way forward as content. */
@Component({
  selector: 'app-notice',
  template: `
    <span class="icon" aria-hidden="true">{{ icon() }}</span>
    <p>{{ text() }}</p>
    <ng-content />
  `,
  styles: `
    :host { display: block; padding: 20px 0; text-align: center; }
    .icon { color: #78909c; font-size: 48px; }
    p { margin: 4px 0 12px; }
  `,
})
export class Notice {
  readonly icon = input.required<string>();
  readonly text = input.required<string>();
}
