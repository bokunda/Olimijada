import { Component, computed, effect, inject, input, type OnDestroy, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { isActive, type Match, type MatchBot } from '../api';
import { I18n } from '../i18n/i18n';
import { Board } from './board';

/** Replays a match on the TV set, with its moves and logs beside it. */
@Component({
  selector: 'app-match-stage',
  imports: [RouterLink, Board],
  template: `
    @let m = match();
    <div class="player">
      <section class="stage">
        <h1>{{ title() }}</h1>
        <p class="subtitle" aria-live="polite">{{ subtitle() }}</p>
        <div class="versus">
          <span><b class="x-mark">X</b> @if (m.botX.id) { <a [routerLink]="['/bots', m.botX.id]">{{ m.botX.name }}</a> } @else { {{ m.botX.name }} } <small>{{ details(m.botX, m.versionX, 1) }}</small></span>
          <span><b class="o-mark">O</b> <a [routerLink]="['/bots', m.botO.id]">{{ m.botO.name }}</a> <small>{{ details(m.botO, m.versionO, -1) }}</small></span>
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
        @if (m.seriesId) { <p><a [routerLink]="['/series', m.seriesId]">{{ t().series.back }}</a></p> }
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
                    {{ m.game === 'CONNECT_FOUR' ? t().match.column + ' ' + (move.cell % 7) : t().match.cell + ' ' + move.cell }}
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
  `,
})
export class MatchStage implements OnDestroy {
  readonly match = input.required<Match>();
  protected readonly t = inject(I18n).t;
  private timer?: ReturnType<typeof setTimeout>;

  protected readonly step = signal(0);
  protected readonly playing = signal(false);
  protected readonly speeds = [0.5, 1, 2, 4];
  protected readonly speed = signal(1);
  /** True when the last step was one move forward. */
  protected readonly animated = signal(false);
  protected readonly shown = computed(() => this.match().moves.slice(0, this.step()));
  protected readonly atEnd = computed(() => this.step() === this.match().moves.length);

  // The outcome is revealed only at the end of the replay.
  protected readonly title = computed(() => {
    const { status, winner, botX, botO } = this.match();
    const t = this.t().match;
    if (isActive({ status })) return t.playing;
    if (status === 'FAILED') return t.notPlayed;
    if (!this.atEnd()) return t.versus(botX.name, botO.name);
    return winner ? t.winner((winner === 'X' ? botX : botO).name) : t.draw;
  });

  protected readonly subtitle = computed(() => {
    const m = this.match();
    const t = this.t().match;
    if (isActive(m)) return t.playingHint;
    if (m.status === 'FINISHED' && !this.atEnd()) {
      const [last, next] = m.moves.slice(this.step() - 1, this.step() + 1);
      const skipped = this.step() > 0 && last.mark === next.mark ? ` ${t.skipped(last.mark === 'X' ? m.botO.name : m.botX.name)}` : '';
      return t.moveOf(this.step(), m.moves.length) + skipped;
    }
    if (!m.reason) return '';
    const reason = t.reasons[m.reason];
    const loser = m.winner === 'X' ? m.botO : m.botX;
    return typeof reason === 'string' ? reason : reason(loser.name, m.reasonDetail ?? '');
  });

  protected readonly logs = computed(() => {
    const m = this.match();
    return [{ mark: 'X', text: m.logX }, { mark: 'O', text: m.logO }].filter((log) => log.text);
  });

  constructor() {
    effect(() => {
      const { moves } = this.match();
      untracked(() => {
        this.goTo(0);
        if (moves.length) this.togglePlay();
      });
    });
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
  }

  /** Under a bot's name: the owner, the version and, at the end, what the match did to the rating. */
  protected details(bot: MatchBot, version: number | null, direction: 1 | -1) {
    return `${bot.owner}${version ? `, v${version}` : ''}${this.rating(direction)}`;
  }

  private rating(direction: 1 | -1) {
    const change = this.match().eloChange;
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
}
