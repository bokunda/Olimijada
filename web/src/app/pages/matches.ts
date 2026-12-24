import { Component, computed, effect, inject, input, type OnDestroy, signal, untracked } from '@angular/core';
import { Api, errorKey, type ErrorKey, type Game, GAMES, MATCHES_PER_PAGE, type MatchSummary } from '../api';
import { MatchList } from '../components/match-list';
import { MatchPlayer } from '../components/match-player';
import { Notice } from '../components/notice';
import { I18n } from '../i18n/i18n';

/** Olimijada TV: the chosen match, or the latest one, with a list of matches below. */
@Component({
  selector: 'app-matches',
  imports: [MatchPlayer, MatchList, Notice],
  template: `
    <div class="page">
      @if (selected(); as id) { <app-match-player [id]="id" /> }

      <section class="card">
        <h2>{{ t().match.list }}</h2>
        <div class="tabs">
          <button (click)="active.set(true)" [attr.aria-pressed]="active()">{{ t().match.current }}</button>
          <button (click)="active.set(false)" [attr.aria-pressed]="!active()">{{ t().match.finished }}</button>
        </div>
        <div class="filters">
          <select [attr.aria-label]="t().match.game" (change)="game.set($any($event.target).value)">
            <option value="">{{ t().match.allGames }}</option>
            @for (g of games; track g) { <option [value]="g">{{ t().games[g] }}</option> }
          </select>
          <label><input type="checkbox" [checked]="mine()" (change)="mine.set($any($event.target).checked)" />{{ t().match.mine }}</label>
        </div>
        @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
        @if (matches(); as all) {
          @if (all.length) {
            <app-match-list [matches]="all" [selected]="selected()" />
            @if (hasOlder()) {
              <p class="more"><button class="button" (click)="loadOlder()" [disabled]="busy()">{{ t().match.older }}</button></p>
            }
          } @else {
            <app-notice icon="live_tv" [text]="active() ? t().match.noCurrent : t().match.noFinished" />
          }
        }
      </section>
    </div>
  `,
})
export class MatchesPage implements OnDestroy {
  readonly id = input<string>();

  private readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  protected readonly games = GAMES;
  private timer?: ReturnType<typeof setTimeout>;
  /** Changes with the filters, so answers to an earlier question are ignored. */
  private query = 0;

  protected readonly active = signal(false);
  protected readonly game = signal<Game | ''>('');
  protected readonly mine = signal(false);
  protected readonly matches = signal<MatchSummary[] | null>(null);
  protected readonly hasOlder = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<ErrorKey | null>(null);

  /** Fixed on first load, so a newly finished match does not interrupt the one being watched. */
  private readonly latest = signal<number | null>(null);
  protected readonly selected = computed(() => (this.id() ? Number(this.id()) : this.latest()));
  private readonly filter = computed(() => ({
    active: this.active(),
    mine: this.mine(),
    game: this.game() || undefined,
  }));

  constructor() {
    effect(() => {
      this.filter();
      untracked(() => {
        this.matches.set(null);
        this.hasOlder.set(false);
        this.busy.set(false);
        void this.refresh(++this.query);
      });
    });
  }

  ngOnDestroy() {
    this.query = -1;
    clearTimeout(this.timer);
  }

  protected async loadOlder() {
    const query = this.query;
    this.busy.set(true);
    try {
      const older = await this.api.matches({ ...this.filter(), before: this.matches()!.at(-1)!.id });
      if (query !== this.query) return;
      this.matches.update((matches) => [...matches!, ...older]);
      this.hasOlder.set(older.length === MATCHES_PER_PAGE);
      this.error.set(null);
    } catch (error) {
      if (query === this.query) this.error.set(errorKey(error));
    }
    if (query === this.query) this.busy.set(false);
  }

  private async refresh(query: number) {
    clearTimeout(this.timer);
    try {
      const newest = await this.api.matches(this.filter());
      if (query !== this.query) return;
      const shown = this.matches();
      // Keep the older matches that were already loaded below the refreshed first page.
      const older = this.active() || !newest.length ? [] : (shown ?? []).filter((m) => m.id < newest.at(-1)!.id);
      this.matches.set([...newest, ...older]);
      if (!shown) this.hasOlder.set(!this.active() && newest.length === MATCHES_PER_PAGE);
      this.latest.update((latest) => latest ?? newest.find((m) => m.status === 'FINISHED')?.id ?? null);
      this.error.set(null);
    } catch (error) {
      if (query !== this.query) return;
      this.error.set(errorKey(error));
    }
    this.timer = setTimeout(() => this.refresh(query), this.active() ? 2000 : 10_000);
  }
}
