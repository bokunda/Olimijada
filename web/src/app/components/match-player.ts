import { Component, effect, inject, input, type OnDestroy, signal, untracked } from '@angular/core';
import { Api, errorKey, type ErrorKey, isActive, type Match } from '../api';
import { I18n } from '../i18n/i18n';
import { MatchStage } from './match-stage';
import { Notice } from './notice';

/** Waits for a match to be played, then replays it. */
@Component({
  selector: 'app-match-player',
  imports: [MatchStage, Notice],
  template: `
    @if (error(); as key) {
      @if (match()) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
      @else { <section class="card" role="alert"><app-notice icon="search_off" [text]="t().errors[key]" /></section> }
    }
    @if (match(); as m) { <app-match-stage [match]="m" /> }
  `,
})
export class MatchPlayer implements OnDestroy {
  readonly id = input.required<number>();

  private readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  private timer?: ReturnType<typeof setTimeout>;
  private destroyed = false;

  protected readonly match = signal<Match | null>(null);
  protected readonly error = signal<ErrorKey | null>(null);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        clearTimeout(this.timer);
        this.match.set(null);
        void this.load(id);
      });
    });
  }

  ngOnDestroy() {
    this.destroyed = true;
    clearTimeout(this.timer);
  }

  private async load(id: number) {
    const isCurrent = () => !this.destroyed && id === this.id();
    try {
      const match = await this.api.match(id);
      if (!isCurrent()) return;
      this.error.set(null);
      this.match.set(match);
      if (isActive(match)) this.timer = setTimeout(() => this.load(id), 1000);
    } catch (error) {
      if (!isCurrent()) return;
      this.error.set(errorKey(error));
      if (this.error() === 'UNKNOWN') this.timer = setTimeout(() => this.load(id), 3000);
    }
  }
}
