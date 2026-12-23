import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, type BotDetails, type BotVersion, errorKey, type ErrorKey, GAME_IMAGES, GAME_SLUGS, type MatchSummary } from '../api';
import { readBotFile } from '../bot-file';
import { MatchList } from '../components/match-list';
import { Notice } from '../components/notice';
import { RatingChart } from '../components/rating-chart';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-bot',
  imports: [RouterLink, MatchList, Notice, RatingChart],
  template: `
    <div class="page">
      @if (error(); as key) {
        @if (bot()) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
        @else { <section class="card" role="alert"><app-notice icon="search_off" [text]="t().errors[key]" /></section> }
      }
      @if (added(); as number) { <p class="success" role="status">{{ t().bot.added(number) }}</p> }
      @if (bot(); as b) {
        <section class="card bot-header">
          <img [src]="images[b.game]" alt="" />
          <div>
            <h1>{{ b.name }}</h1>
            <p>{{ t().bot.by(b.owner) }}. <a [routerLink]="['/leaderboard', slugs[b.game]]">{{ t().games[b.game] }}</a>, {{ languages[b.language] }}, {{ t().bot.version(b.version) }}</p>
            <p>{{ t().home.record(b.wins, b.draws, b.losses) }}</p>
            @if (b.deleted) { <p><b>{{ t().bot.deleted }}</b></p> }
          </div>
          <div class="elo"><b>{{ b.elo }}</b><small>ELO</small></div>
          @if (b.mine && !b.deleted) {
            <div class="actions">
              <a class="button" [routerLink]="['/bots', b.id, 'edit']">{{ t().editor.editCode }}</a>
              <label class="button file-button">
                <input type="file" accept=".js,.py" (change)="upload($any($event.target))" />{{ t().bot.upload }}
              </label>
              <small>{{ t().bot.uploadHint }}</small>
            </div>
          }
        </section>

        <section class="card">
          <h2>{{ t().bot.rating }}</h2>
          @if (b.history.length) { <app-rating-chart [history]="b.history" /> }
          @else { <app-notice icon="show_chart" [text]="t().bot.noRating" /> }
        </section>

        <div class="two-columns">
          <section class="card">
            <h2>{{ t().bot.opponents }}</h2>
            @if (b.opponents.length) {
              <div class="scroll">
                <table>
                  <thead><tr><th>{{ t().leaderboard.bot }}</th><th class="number">{{ t().leaderboard.wins }}</th><th class="number">{{ t().leaderboard.draws }}</th><th class="number">{{ t().leaderboard.losses }}</th></tr></thead>
                  <tbody>
                    @for (other of b.opponents; track other.id) {
                      <tr>
                        <td><a [routerLink]="['/bots', other.id]">{{ other.name }}</a> <small>{{ other.owner }}</small></td>
                        <td class="number">{{ other.wins }}</td><td class="number">{{ other.draws }}</td><td class="number">{{ other.losses }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <p><small>{{ t().bot.opponentsHint }}</small></p>
            } @else { <p>{{ t().bot.noMatches }}</p> }
          </section>

          <section class="card">
            <h2>{{ t().bot.versions }}</h2>
            <ul class="rows">
              @for (version of b.versions; track version.number) {
                <li>
                  <span>{{ t().bot.version(version.number) }} <small>{{ languages[version.language] }}, {{ i18n.ago(version.createdAt) }}</small></span>
                  @if (b.mine) {
                    <button class="text-button" (click)="toggleCode(version.number)" [attr.aria-expanded]="code()?.number === version.number"
                      [attr.aria-label]="t().bot.code + ', ' + t().bot.version(version.number)">{{ t().bot.code }}</button>
                  }
                </li>
                @if (code(); as shown) { @if (shown.number === version.number) { <li><pre class="code">{{ shown.code }}</pre></li> } }
              }
            </ul>
            @if (b.series.length) {
              <h2 class="next-heading">{{ t().series.list }}</h2>
              <ul class="rows">
                @for (one of b.series; track one.id) {
                  <li><a [routerLink]="['/series', one.id]">{{ t().match.versus(b.name, one.opponent.name) }}</a><small>{{ i18n.ago(one.createdAt) }}</small></li>
                }
              </ul>
            }
          </section>
        </div>

        @if (matches().length) {
          <section class="card">
            <h2>{{ t().bot.matches }}</h2>
            <app-match-list [matches]="matches()" />
          </section>
        }
      }
    </div>
  `,
})
export class BotPage {
  readonly id = input.required<string>();
  private readonly api = inject(Api);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly images = GAME_IMAGES;
  protected readonly slugs = GAME_SLUGS;
  protected readonly languages = { JS: 'JavaScript', PYTHON: 'Python' };

  protected readonly bot = signal<BotDetails | null>(null);
  protected readonly matches = signal<MatchSummary[]>([]);
  protected readonly code = signal<BotVersion | null>(null);
  protected readonly added = signal<number | null>(null);
  protected readonly error = signal<ErrorKey | null>(null);

  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        this.bot.set(null);
        this.matches.set([]);
        this.code.set(null);
        this.added.set(null);
        void this.load();
      });
    });
  }

  protected async upload(field: HTMLInputElement) {
    const file = field.files?.[0];
    if (!file) return;
    const read = await readBotFile(file);
    field.value = '';
    if (typeof read === 'string') return this.error.set(read);
    try {
      const { number } = await this.api.addVersion(Number(this.id()), read);
      await this.load();
      this.added.set(number);
    } catch (error) {
      this.error.set(errorKey(error));
    }
  }

  protected async toggleCode(number: number) {
    if (this.code()?.number === number) return this.code.set(null);
    try {
      this.code.set(await this.api.version(Number(this.id()), number));
      this.error.set(null);
    } catch (error) {
      this.error.set(errorKey(error));
    }
  }

  private async load() {
    const id = this.id();
    try {
      const [bot, matches] = await Promise.all([
        this.api.bot(Number(id)),
        this.api.matches({ active: false, bot: Number(id) }),
      ]);
      if (id !== this.id()) return;
      this.bot.set(bot);
      this.matches.set(matches.slice(0, 10));
      this.error.set(null);
    } catch (error) {
      if (id === this.id()) this.error.set(errorKey(error));
    }
  }
}
