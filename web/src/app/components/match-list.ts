import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, GAME_IMAGES, type MatchSummary } from '../api';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-match-list',
  imports: [RouterLink],
  template: `
    <ul class="match-list">
      @for (match of matches(); track match.id) {
        <li>
          <a [routerLink]="['/matches', match.id]" [attr.aria-current]="match.id === selected() ? 'true' : null">
            <img [src]="images[match.game]" [alt]="t().games[match.game]" />
            <span class="side" [class.winner]="match.winner === 'X'"><b class="x">X</b> {{ match.botX.name }}<small>{{ match.botX.owner }}</small></span>
            <span class="score">
              @if (match.status !== 'FINISHED') { {{ t().match.status[match.status] }} }
              @else { {{ match.winner === 'X' ? '1 : 0' : match.winner === 'O' ? '0 : 1' : t().match.draw }} }
              @if (outcome(match); as result) { <small [class]="result">{{ t().match[result] }}</small> }
            </span>
            <span class="side" [class.winner]="match.winner === 'O'"><b class="o">O</b> {{ match.botO.name }}<small>{{ match.botO.owner }}</small></span>
            <span class="meta">{{ i18n.ago(match.createdAt) }}<small>{{ match.tournament?.name }}</small></span>
          </a>
        </li>
      }
    </ul>
  `,
})
export class MatchList {
  readonly matches = input.required<MatchSummary[]>();
  readonly selected = input<number | null>(null);
  private readonly api = inject(Api);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly images = GAME_IMAGES;

  /** Set only when exactly one of the bots belongs to the user. */
  protected outcome({ winner, botX, botO }: MatchSummary): 'won' | 'lost' | null {
    const me = this.api.user()?.username;
    if (!winner || (botX.owner === me) === (botO.owner === me)) return null;
    return (winner === 'X' ? botX : botO).owner === me ? 'won' : 'lost';
  }
}
