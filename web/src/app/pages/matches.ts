import { Component, computed, inject, input, type OnDestroy, type OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errorKey, type ErrorKey, GAME_IMAGES, isActive, type MatchSummary } from '../api';
import { MatchPlayer } from '../components/match-player';
import { I18n } from '../i18n/i18n';

/** Olimijada TV: the chosen match, or the latest one, with a list of matches below. */
@Component({
  selector: 'app-matches',
  imports: [RouterLink, MatchPlayer],
  template: `
    <div class="page">
      @if (selected(); as id) { <app-match-player [id]="id" /> }
      @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }

      @if (matches(); as all) {
        <section class="card">
          <h2>{{ t().match.list }}</h2>
          <div class="tabs">
            <button (click)="showCurrent.set(true)" [attr.aria-pressed]="showCurrent()">{{ t().match.current }}</button>
            <button (click)="showCurrent.set(false)" [attr.aria-pressed]="!showCurrent()">{{ t().match.finished }}</button>
          </div>
          <ul class="match-list">
            @for (match of listed(); track match.id) {
              <li>
                <a [routerLink]="['/matches', match.id]" [attr.aria-current]="match.id === selected() ? 'true' : null">
                  <img [src]="images[match.game]" [alt]="t().games[match.game]" />
                  <span [class.winner]="match.winner === 'X'"><b class="x">X</b> {{ match.botX.name }}</span>
                  <span [class.winner]="match.winner === 'O'"><b class="o">O</b> {{ match.botO.name }}</span>
                  <span class="result">{{ match.status !== 'FINISHED' ? t().match.status[match.status] : match.winner ? '' : t().match.draw }}</span>
                </a>
              </li>
            } @empty { <li>{{ showCurrent() ? t().match.noCurrent : t().match.noFinished }}</li> }
          </ul>
        </section>
      }
    </div>
  `,
})
export class MatchesPage implements OnInit, OnDestroy {
  readonly id = input<string>();

  private readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  protected readonly images = GAME_IMAGES;
  private timer?: ReturnType<typeof setTimeout>;
  private destroyed = false;

  protected readonly matches = signal<MatchSummary[] | null>(null);
  protected readonly error = signal<ErrorKey | null>(null);
  protected readonly showCurrent = signal(false);
  protected readonly listed = computed(() => this.matches()!.filter((m) => isActive(m) === this.showCurrent()));
  /** Fixed on first load, so a newly finished match does not interrupt the one being watched. */
  private readonly latest = signal<number | null>(null);
  protected readonly selected = computed(() => (this.id() ? Number(this.id()) : this.latest()));

  ngOnInit() {
    return this.refresh();
  }

  ngOnDestroy() {
    this.destroyed = true;
    clearTimeout(this.timer);
  }

  private async refresh() {
    try {
      const matches = await this.api.matches();
      this.matches.set(matches);
      this.latest.update((latest) => latest ?? matches.find((m) => m.status === 'FINISHED')?.id ?? null);
      this.error.set(null);
    } catch (error) {
      this.error.set(errorKey(error));
    }
    if (!this.destroyed) this.timer = setTimeout(() => this.refresh(), this.matches()?.some(isActive) ? 2000 : 10_000);
  }
}
