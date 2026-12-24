import { Component, computed, inject, input, type OnDestroy, type OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, type Bot, type CupTie, errorKey, type ErrorKey, GAME_IMAGES, GAME_SLUGS, type Tournament } from '../api';
import { Countdown } from '../components/countdown';
import { Notice } from '../components/notice';
import { I18n } from '../i18n/i18n';

/** Also used under /admin, where `manage` adds the administrator's controls. */
@Component({
  selector: 'app-tournament',
  imports: [FormsModule, RouterLink, Countdown, Notice],
  template: `
    <div class="page">
      @if (error(); as key) {
        @if (tournament()) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
        @else {
          <section class="card" role="alert">
            <app-notice icon="search_off" [text]="t().errors[key]">
              <a class="button" [routerLink]="manage() ? '/admin/tournaments' : '/tournaments'">{{ t().tournament.all }}</a>
            </app-notice>
          </section>
        }
      }
      @if (tournament(); as it) {
        <section class="card tournament-header">
          <img [src]="images[it.game]" alt="" />
          <h1>{{ it.name }}</h1>
          <h3>{{ t().games[it.game] }}</h3>
          <p aria-live="polite">
            {{ t().tournament.formats[it.format] }}. {{ t().tournament.status[it.status] }}.
            @if (it.status === 'RUNNING') { {{ t().tournament.progress(count('FINISHED'), it.matches.length) }} }
            @if (winner(); as bot) { <b>{{ t().tournament.winner(bot.name, bot.owner) }}</b> }
          </p>
          @if (it.status === 'REGISTRATION' && it.startsAt) {
            <p><app-countdown [to]="it.startsAt" /></p>
            <p><small>{{ t().tournament.startHint }}</small></p>
          }
          @if (manage()) {
            <div class="actions">
              @if (it.status === 'REGISTRATION') {
                <button class="button" (click)="act('start')" [disabled]="it.entries.length < 2">{{ t().admin.start }}</button>
              }
              @if (it.status === 'RUNNING' && count('FAILED')) {
                <button class="button" (click)="act('retry')">{{ t().admin.retry }} ({{ count('FAILED') }})</button>
              }
              @if (it.status === 'REGISTRATION' || it.status === 'RUNNING') {
                @if (cancelling()) { <button class="button accent" (click)="act('cancel')">{{ t().admin.confirmCancel }}</button> }
                @else { <button class="text-button danger" (click)="cancelling.set(true)">{{ t().admin.cancel }}</button> }
              }
              <a class="text-button" [routerLink]="['/tournaments', it.id]">{{ t().admin.publicPage }}</a>
            </div>
          } @else {
            <div class="actions">
              <a class="text-button" routerLink="/tournaments">{{ t().tournament.all }}</a>
              @if (api.user()?.isAdmin) { <a class="text-button" [routerLink]="['/admin/tournaments', it.id]">{{ t().tournament.manage }}</a> }
            </div>
          }
        </section>

        @if (it.status === 'REGISTRATION') {
          <section class="card">
            <h2>{{ t().tournament.entries }}: {{ it.entries.length }} / 16</h2>
            <ul class="rows">
              @for (entry of it.entries; track entry.botId) {
                <li>
                  <span><a [routerLink]="['/bots', entry.botId]">{{ entry.name }}</a> <small>{{ entry.owner }}, ELO {{ entry.elo }}</small></span>
                  @if (entry.mine || manage()) {
                    <button class="text-button danger" (click)="withdraw(entry.botId)" [attr.aria-label]="t().tournament.withdraw + ' ' + entry.name">{{ t().tournament.withdraw }}</button>
                  }
                </li>
              } @empty { <li>{{ t().tournament.noEntries }}</li> }
            </ul>
            @if (eligible().length) {
              <form class="narrow" (ngSubmit)="register()">
                <label for="bot">{{ t().tournament.registerBot }}</label>
                <select id="bot" name="bot" [(ngModel)]="botId">
                  @for (bot of eligible(); track bot.id) { <option [ngValue]="bot.id">{{ bot.name }} ({{ bot.owner }})</option> }
                </select>
                <button class="button accent" [disabled]="!botId">{{ t().tournament.register }}</button>
              </form>
            } @else if (!alreadyIn()) {
              <p>{{ t().tournament.needBot }} <a [routerLink]="['/games', slugs[it.game]]">{{ t().tournament.addOne }}</a></p>
            }
          </section>
        }

        @if (it.standings; as rows) {
          <section class="card">
            <h2>{{ t().tournament.standings }}</h2>
            <div class="scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>{{ t().tournament.bot }}</th><th class="number">{{ t().tournament.played }}</th>
                    <th class="number">{{ t().leaderboard.wins }}</th><th class="number">{{ t().leaderboard.draws }}</th>
                    <th class="number">{{ t().leaderboard.losses }}</th><th class="number">{{ t().tournament.points }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of rows; track row.seed) {
                    @let entry = bySeed(row.seed);
                    <tr [class.mine]="entry.mine">
                      <td>{{ $index + 1 }}</td><td>{{ entry.name }} <small>{{ entry.owner }}</small></td>
                      <td class="number">{{ row.played }}</td><td class="number">{{ row.wins }}</td>
                      <td class="number">{{ row.draws }}</td><td class="number">{{ row.losses }}</td>
                      <td class="number"><b>{{ row.points }}</b></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>

          <section class="card">
            <h2>{{ t().tournament.matches }}</h2>
            <ul class="match-list plain">
              @for (match of it.matches; track match.id) {
                <li>
                  <a [routerLink]="['/matches', match.id]">
                    <span [class.winner]="match.winner === 'X'"><b class="x">X</b> {{ byBot(match.botXId).name }}</span>
                    <span [class.winner]="match.winner === 'O'"><b class="o">O</b> {{ byBot(match.botOId).name }}</span>
                    <span class="result">{{ match.status !== 'FINISHED' ? t().match.status[match.status] : match.winner ? '' : t().match.draw }}</span>
                  </a>
                </li>
              }
            </ul>
          </section>
        }

        @if (it.rounds; as rounds) {
          <section class="card">
            <div class="scroll" tabindex="0" role="region" [attr.aria-label]="t().tournament.bracket">
              <div class="bracket">
                @for (ties of rounds; track $index) {
                  <div class="round">
                    <h2>{{ t().tournament.rounds[rounds.length - 1 - $index] }}</h2>
                    <div class="ties">
                      @for (tie of ties; track tie.pairing) {
                        <div class="tie">
                          <div [class.through]="tie.winner && tie.winner === tie.a"><span>{{ slotName(tie.a) }}</span><b>{{ score(tie, tie.scoreA) }}</b></div>
                          <div [class.through]="tie.winner && tie.winner === tie.b"><span>{{ slotName(tie.b) }}</span><b>{{ score(tie, tie.scoreB) }}</b></div>
                          <small>
                            @for (match of tieMatches(tie); track match.id) { <a [routerLink]="['/matches', match.id]">{{ t().tournament.match }} {{ $index + 1 }}</a> }
                          </small>
                        </div>
                      }
                    </div>
                  </div>
                }
              </div>
            </div>
            <p><small>{{ t().tournament.cupRules }}</small></p>
          </section>
        }
      }
    </div>
  `,
})
export class TournamentPage implements OnInit, OnDestroy {
  readonly id = input.required<string>();
  readonly manage = input(false);

  protected readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  protected readonly images = GAME_IMAGES;
  protected readonly slugs = GAME_SLUGS;
  private timer?: ReturnType<typeof setTimeout>;
  private destroyed = false;

  protected readonly tournament = signal<Tournament | null>(null);
  private readonly bots = signal<Bot[]>([]);
  protected readonly error = signal<ErrorKey | null>(null);
  protected readonly cancelling = signal(false);
  protected botId?: number;

  protected readonly winner = computed(() => {
    const { entries, winnerId } = this.tournament()!;
    return entries.find((entry) => entry.botId === winnerId);
  });
  protected readonly alreadyIn = computed(() => this.tournament()!.entries.some((entry) => entry.mine));

  /** One bot per user; when managing, an administrator can also add the built-in bots. */
  protected readonly eligible = computed(() => {
    const { game, entries } = this.tournament()!;
    return this.bots().filter(
      (bot) =>
        bot.game === game &&
        !entries.some((entry) => entry.botId === bot.id) &&
        (bot.mine ? !this.alreadyIn() : this.manage() && bot.owner === 'olimijada'),
    );
  });

  ngOnInit() {
    return this.attempt(async () => this.bots.set(await this.api.bots()));
  }

  ngOnDestroy() {
    this.destroyed = true;
    clearTimeout(this.timer);
  }

  protected bySeed = (seed: number) => this.tournament()!.entries.find((entry) => entry.seed === seed)!;
  protected byBot = (id: number) => this.tournament()!.entries.find((entry) => entry.botId === id)!;
  protected count = (status: string) => this.tournament()!.matches.filter((m) => m.status === status).length;

  protected slotName(seed?: number | null) {
    if (seed === null) return this.t().tournament.bye;
    return seed === undefined ? this.t().tournament.tbd : this.bySeed(seed).name;
  }

  protected tieMatches({ round, pairing }: CupTie) {
    return this.tournament()!.matches.filter((m) => m.round === round && m.pairing === pairing);
  }

  protected score(tie: CupTie, score: number) {
    return this.tieMatches(tie).some((m) => m.status === 'FINISHED') ? score : '';
  }

  protected register() {
    return this.attempt(() => this.api.enterTournament(Number(this.id()), this.botId!));
  }

  protected withdraw(botId: number) {
    return this.attempt(() => this.api.withdraw(Number(this.id()), botId));
  }

  protected act(action: 'start' | 'cancel' | 'retry') {
    this.cancelling.set(false);
    return this.attempt(() => this.api.manageTournament(Number(this.id()), action));
  }

  private async attempt(action: () => Promise<unknown>) {
    try {
      await action();
      await this.refresh();
      this.error.set(null);
    } catch (error) {
      this.error.set(errorKey(error));
    }
  }

  private async refresh() {
    clearTimeout(this.timer);
    const tournament = await this.api.tournament(Number(this.id()));
    if (this.destroyed) return;
    this.tournament.set(tournament);
    if (!this.eligible().some((bot) => bot.id === this.botId)) this.botId = this.eligible()[0]?.id;
    if (tournament.status === 'RUNNING' || (tournament.status === 'REGISTRATION' && tournament.startsAt)) {
      this.scheduleRefresh();
    }
  }

  private scheduleRefresh() {
    clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      try {
        await this.refresh();
        this.error.set(null);
      } catch (error) {
        this.error.set(errorKey(error));
        // A short loss of connection must not stop the tournament from updating.
        if (!this.destroyed) this.scheduleRefresh();
      }
    }, 2000);
  }
}
