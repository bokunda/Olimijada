import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errorKey, type ErrorKey, gameFromSlug, type RankedBot } from '../api';
import { GameTabs } from '../components/game-tabs';
import { Notice } from '../components/notice';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-leaderboard',
  imports: [RouterLink, GameTabs, Notice],
  template: `
    <div class="page">
      <section class="card">
        <h1>{{ t().leaderboard.title }}</h1>
        <app-game-tabs base="/leaderboard" [selected]="game()" />
      </section>
      @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
      @if (bots(); as all) {
        <section class="card">
          @if (all.length) {
            <div class="scroll">
              <table>
                <thead>
                  <tr>
                    <th>{{ t().leaderboard.rank }}</th><th>{{ t().leaderboard.bot }}</th><th class="number">{{ t().leaderboard.rating }}</th>
                    <th class="number">{{ t().leaderboard.wins }}</th><th class="number">{{ t().leaderboard.draws }}</th><th class="number">{{ t().leaderboard.losses }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (bot of all; track bot.id) {
                    <tr [class.mine]="bot.mine">
                      <td>@if (medals[$index]; as medal) { <img class="medal" [src]="'/images/medals/' + medal + '.png'" [alt]="$index + 1" /> } @else { {{ $index + 1 }} }</td>
                      <td><a [routerLink]="['/bots', bot.id]">{{ bot.name }}</a> <small>{{ bot.owner }}</small></td>
                      <td class="number"><b>{{ bot.elo }}</b></td>
                      <td class="number">{{ bot.wins }}</td><td class="number">{{ bot.draws }}</td><td class="number">{{ bot.losses }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else { <app-notice icon="leaderboard" [text]="t().leaderboard.empty" /> }
          <p><small>{{ t().leaderboard.note }}</small></p>
        </section>
      }
    </div>
  `,
})
export class LeaderboardPage {
  readonly game = input('TIC_TAC_TOE', { transform: gameFromSlug });
  private readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  protected readonly medals = ['gold', 'silver', 'bronze'];
  protected readonly bots = signal<RankedBot[] | null>(null);
  protected readonly error = signal<ErrorKey | null>(null);

  constructor() {
    effect(() => {
      const game = this.game();
      untracked(async () => {
        try {
          const bots = await this.api.leaderboard(game);
          if (game !== this.game()) return;
          this.bots.set(bots);
          this.error.set(null);
        } catch (error) {
          this.error.set(errorKey(error));
        }
      });
    });
  }
}
