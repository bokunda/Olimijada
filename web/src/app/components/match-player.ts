import { Component, computed, effect, inject, input, type OnDestroy, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errorKey, type ErrorKey, isActive, type Match } from '../api';
import { I18n } from '../i18n/i18n';
import { Board } from './board';
import { Notice } from './notice';

/** Waits for a match to be played, then replays it. */
@Component({
  selector: 'app-match-player',
  imports: [RouterLink, Board, Notice],
  template: `
    @if (error(); as key) {
      @if (match()) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
      @else { <section class="card" role="alert"><app-notice icon="search_off" [text]="t().errors[key]" /></section> }
    }
    @if (match(); as m) {
      <div class="player">
        <section class="stage">
          <h1>{{ title() }}</h1>
          <p class="subtitle" aria-live="polite">{{ subtitle() }}</p>
          <div class="versus">
            <span><b class="x-mark">X</b> {{ m.botX.name }} <small>{{ m.botX.owner }}{{ rating(1) }}</small></span>
            <span><b class="o-mark">O</b> {{ m.botO.name }} <small>{{ m.botO.owner }}{{ rating(-1) }}</small></span>
          </div>
          <div class="screen"><app-board [game]="m.game" [moves]="shown()" [animated]="animated()" /></div>
          @if (m.moves.length) {
            <div class="controls">
              <button class="button icon-button" (click)="goTo(step() - 1)" [disabled]="step() === 0" [attr.aria-label]="t().match.back">
                <span class="icon">skip_previous</span>
              </button>
              <button class="button icon-button" (click)="togglePlay()" [attr.aria-label]="playing() ? t().match.pause : t().match.play">
                <span class="icon">{{ playing() ? 'pause' : 'play_arrow' }}</span>
              </button>
              <button class="button icon-button" (click)="goTo(step() + 1)" [disabled]="atEnd()" [attr.aria-label]="t().match.forward">
                <span class="icon">skip_next</span>
              </button>
              <input type="range" min="0" [max]="m.moves.length" [value]="step()" (input)="goTo(+$any($event.target).value)"
                [attr.aria-label]="t().match.position" />
              <select [attr.aria-label]="t().match.speed" (change)="speed.set(+$any($event.target).value)">
                @for (s of speeds; track s) { <option [value]="s" [selected]="s === speed()">{{ s }}×</option> }
              </select>
            </div>
          }
          @if (m.tournament; as tournament) {
            <p>{{ t().match.tournament }}: <a [routerLink]="['/tournaments', tournament.id]">{{ tournament.name }}</a></p>
          }
        </section>

        @if (m.moves.length || logs().length) {
          <section class="card">
            @if (m.moves.length) {
              <h2>{{ t().match.moves }}</h2>
              <ol class="moves">
                @for (move of m.moves; track $index) {
                  <li>
                    <button (click)="goTo($index + 1)" [attr.aria-current]="step() === $index + 1 ? 'step' : null">
                      <b [class.x]="move.mark === 'X'" [class.o]="move.mark === 'O'">{{ move.mark }}</b>
                      {{ m.game === 'TIC_TAC_TOE' ? t().match.cell + ' ' + move.cell : t().match.column + ' ' + (move.cell % 7) }}
                      <small>{{ move.ms }} ms</small>
                    </button>
                  </li>
                }
              </ol>
            }
            @for (log of logs(); track log.mark) {
              <h2>{{ t().match.log(log.mark) }}</h2>
              <pre>{{ log.text }}</pre>
            }
          </section>
        }
      </div>
    }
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
  protected readonly step = signal(0);
  protected readonly playing = signal(false);
  protected readonly speeds = [0.5, 1, 2, 4];
  protected readonly speed = signal(1);
  /** True when the last step was one move forward. */
  protected readonly animated = signal(false);
  protected readonly shown = computed(() => this.match()?.moves.slice(0, this.step()) ?? []);
  protected readonly atEnd = computed(() => this.step() === this.match()?.moves.length);

  // The outcome is revealed only at the end of the replay.
  protected readonly title = computed(() => {
    const { status, winner, botX, botO } = this.match()!;
    const t = this.t().match;
    if (isActive({ status })) return t.playing;
    if (status === 'FAILED') return t.notPlayed;
    if (!this.atEnd()) return t.versus(botX.name, botO.name);
    return winner ? t.winner((winner === 'X' ? botX : botO).name) : t.draw;
  });

  protected readonly subtitle = computed(() => {
    const m = this.match()!;
    const t = this.t().match;
    if (isActive(m)) return t.playingHint;
    if (m.status === 'FINISHED' && !this.atEnd()) return t.moveOf(this.step(), m.moves.length);
    if (!m.reason) return '';
    const reason = t.reasons[m.reason];
    const loser = m.winner === 'X' ? m.botO : m.botX;
    return typeof reason === 'string' ? reason : reason(loser.name, m.reasonDetail ?? '');
  });

  protected readonly logs = computed(() => {
    const m = this.match();
    return [{ mark: 'X', text: m?.logX }, { mark: 'O', text: m?.logO }].filter((log) => log.text);
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        clearTimeout(this.timer);
        this.playing.set(false);
        this.step.set(0);
        this.match.set(null);
        void this.load(id);
      });
    });
  }

  ngOnDestroy() {
    this.destroyed = true;
    clearTimeout(this.timer);
  }

  protected rating(direction: 1 | -1) {
    const change = this.match()?.eloChange;
    if (change == null || !this.atEnd()) return '';
    const points = change * direction;
    return `, ELO ${points > 0 ? '+' : ''}${points}`;
  }

  protected goTo(step: number) {
    this.playing.set(false);
    clearTimeout(this.timer);
    this.animated.set(step === this.step() + 1);
    this.step.set(step);
  }

  protected togglePlay() {
    if (this.playing()) return this.goTo(this.step());
    if (this.atEnd()) this.step.set(0);
    this.playing.set(true);
    this.scheduleStep();
  }

  private scheduleStep() {
    this.timer = setTimeout(() => {
      this.animated.set(true);
      this.step.update((step) => step + 1);
      if (this.atEnd()) this.playing.set(false);
      else this.scheduleStep();
    }, 700 / this.speed());
  }

  private async load(id: number) {
    const isCurrent = () => !this.destroyed && id === this.id();
    try {
      const match = await this.api.match(id);
      if (!isCurrent()) return;
      this.error.set(null);
      this.match.set(match);
      if (isActive(match)) this.timer = setTimeout(() => this.load(id), 1000);
      else if (match.moves.length) this.togglePlay();
    } catch (error) {
      if (!isCurrent()) return;
      this.error.set(errorKey(error));
      if (this.error() === 'UNKNOWN') this.timer = setTimeout(() => this.load(id), 3000);
    }
  }
}
