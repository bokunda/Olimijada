import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Igra, NAZIV_IGRE } from './api';

@Component({
  selector: 'app-izbor-igre',
  imports: [RouterLink],
  template: `
    <nav class="izbor" aria-label="Igra">
      @for (i of igre; track i) {
        <a [routerLink]="[]" [queryParams]="{ igra: i }" [attr.aria-current]="i === igra() ? 'page' : null">{{ naziv[i] }}</a>
      }
    </nav>
  `,
})
export class IzborIgre {
  readonly igra = input.required<Igra>();
  protected readonly naziv = NAZIV_IGRE;
  protected readonly igre = Object.keys(NAZIV_IGRE) as Igra[];
}
