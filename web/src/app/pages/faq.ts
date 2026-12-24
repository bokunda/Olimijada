import { Component, inject } from '@angular/core';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-faq',
  template: `
    <div class="page">
      <section class="card faq">
        <h1>{{ t().faq.title }}</h1>
        @for (item of t().faq.items; track $index) {
          <details [open]="$index < 2">
            <summary>{{ item.question }}</summary>
            <p>{{ item.answer }}</p>
            @if (examples[$index]; as example) { <pre>{{ example }}</pre> }
          </details>
        }
      </section>
    </div>
  `,
})
export class FaqPage {
  protected readonly t = inject(I18n).t;
  /** Code that goes with the first two questions. */
  protected readonly examples = [
    '{"game": "TIC_TAC_TOE", "board": ["X", null, "O", null, null, null, null, null, null], "you": "X", "moves": [1, 3, 4, 5, 6, 7, 8]}',
    `import json, sys

for line in sys.stdin:
    print(json.loads(line)["moves"][0], flush=True)`,
  ];
}
