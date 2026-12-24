import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Game, GAME_IMAGES, GAME_SLUGS, GAMES } from '../api';
import { I18n } from '../i18n/i18n';

/** The big blue game buttons. */
@Component({
  selector: 'app-game-tabs',
  imports: [RouterLink],
  template: `
    <nav class="game-tabs" [attr.aria-label]="t().game.list">
      @for (game of games; track game) {
        <a [routerLink]="[base(), slugs[game]]" [attr.aria-current]="game === selected() ? 'page' : null">
          <img [src]="images[game]" alt="" />{{ t().games[game] }}
        </a>
      }
    </nav>
  `,
})
export class GameTabs {
  readonly base = input.required<string>();
  readonly selected = input.required<Game>();
  protected readonly t = inject(I18n).t;
  protected readonly games = GAMES;
  protected readonly slugs = GAME_SLUGS;
  protected readonly images = GAME_IMAGES;
}
