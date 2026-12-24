import { Component, computed, inject, input, type OnDestroy, type OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errorKey, type ErrorKey, GAME_IMAGES, isActive, type Series } from '../api';
import { Notice } from '../components/notice';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-series',
  imports: [RouterLink, Notice],
  template: `
    <div class="page">
      @if (error(); as key) {
        @if (series()) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
        @else { <section class="card" role="alert"><app-notice icon="search_off" [text]="t().errors[key]" /></section> }
      }
      @if (series(); as s) {
        <section class="stage series">
          <img [src]="images[s.game]" [alt]="t().games[s.game]" />
          <h1>{{ t().match.versus(s.botA.name, s.botB.name) }}</h1>
          <div class="series-score" aria-live="polite">
            <a [routerLink]="['/bots', s.botA.id]">{{ s.botA.name }}<small>{{ s.botA.owner }}</small></a>
            <b>{{ count('A') }} : {{ count('B') }}</b>
            <a [routerLink]="['/bots', s.botB.id]">{{ s.botB.name }}<small>{{ s.botB.owner }}</small></a>
          </div>
          <p class="subtitle">{{ t().series.progress(played(), s.matches.length) }} {{ t().series.draws(count(null)) }}</p>
        </section>
        <section class="card">
          <h2>{{ t().match.list }}</h2>
          <ul class="match-list plain">
            @for (match of s.matches; track match.id) {
              @let x = match.first === 'A' ? s.botA : s.botB;
              @let o = match.first === 'A' ? s.botB : s.botA;
              <li>
                <a [routerLink]="['/matches', match.id]">
                  <span [class.winner]="match.winner === match.first"><b class="x">X</b> {{ x.name }}</span>
                  <span [class.winner]="match.winner && match.winner !== match.first"><b class="o">O</b> {{ o.name }}</span>
                  <span class="result">{{ match.status !== 'FINISHED' ? t().match.status[match.status] : match.winner ? '' : t().match.draw }}</span>
                </a>
              </li>
            }
          </ul>
          <p><small>{{ t().series.unrated }}</small></p>
        </section>
      }
    </div>
  `,
})
export class SeriesPage implements OnInit, OnDestroy {
  readonly id = input.required<string>();
  private readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  protected readonly images = GAME_IMAGES;
  private timer?: ReturnType<typeof setTimeout>;
  private destroyed = false;

  protected readonly series = signal<Series | null>(null);
  protected readonly error = signal<ErrorKey | null>(null);
  private readonly finished = computed(() => this.series()!.matches.filter((m) => m.status === 'FINISHED'));
  protected readonly played = computed(() => this.finished().length);

  ngOnInit() {
    return this.refresh();
  }

  ngOnDestroy() {
    this.destroyed = true;
    clearTimeout(this.timer);
  }

  protected count(winner: 'A' | 'B' | null) {
    return this.finished().filter((m) => m.winner === winner).length;
  }

  private async refresh() {
    try {
      this.series.set(await this.api.series(Number(this.id())));
      this.error.set(null);
    } catch (error) {
      this.error.set(errorKey(error));
    }
    const waiting = this.series()?.matches.some(isActive) ?? this.error() === 'UNKNOWN';
    if (waiting && !this.destroyed) this.timer = setTimeout(() => this.refresh(), 1500);
  }
}
