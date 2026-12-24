import { Component, computed, effect, type ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, type Bot, errorKey, type ErrorKey, GAME_SLUGS, gameFromSlug } from '../api';
import { type BotFile, readBotFile } from '../bot-file';
import { GameTabs } from '../components/game-tabs';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-games',
  imports: [FormsModule, RouterLink, GameTabs],
  template: `
    <div class="page">
      <section class="card centered">
        <h1>{{ t().game.list }}</h1>
        <app-game-tabs base="/games" [selected]="game()" />
        <p class="rules">{{ t().game.rules[game()] }}</p>
      </section>

      @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }

      <div class="steps">
        <section class="card">
          <h2><span class="step">1</span>{{ t().game.example }}</h2>
          <p>{{ t().game.exampleHint }}</p>
          <ul class="rows">
            <li><a class="text-button" [href]="'/api/examples/' + game() + '/JS'" download>JavaScript</a><small>{{ t().game.exampleRandom }}</small></li>
            <li><a class="text-button" [href]="'/api/examples/' + game() + '/PYTHON'" download>Python</a><small>{{ t().game.exampleCareful }}</small></li>
          </ul>
          <p><a routerLink="/faq">{{ t().game.howToWrite }}</a></p>
        </section>

        <section class="card">
          <h2><span class="step">2</span>{{ t().game.addBot }}</h2>
          @if (api.user()) {
            <p class="centered"><a class="button accent" [routerLink]="['/games', slugs[game()], 'new']">{{ t().editor.open }}</a></p>
            <p class="centered"><small>{{ t().editor.orUpload }}</small></p>
            <label class="upload">
              <input #file type="file" accept=".js,.py" (change)="choose()" />
              <b>{{ t().game.chooseFile }}</b><span class="icon" aria-hidden="true">cloud_upload</span>
            </label>
            @if (chosen()) {
              <form (ngSubmit)="add()">
                <label for="name">{{ t().game.botName }}</label>
                <input id="name" name="name" maxlength="30" [(ngModel)]="name" />
                <button class="button wide" [disabled]="busy()">{{ t().game.save }}</button>
              </form>
            }
            @if (mine().length) {
              <h3>{{ t().game.myBots }}</h3>
              <ul class="rows">
                @for (bot of mine(); track bot.id) {
                  <li>
                    <span><a [routerLink]="['/bots', bot.id]">{{ bot.name }}</a> <small>{{ bot.language === 'JS' ? 'JavaScript' : 'Python' }}, ELO {{ bot.elo }}</small></span>
                    @if (deleting() === bot.id) {
                      <button class="text-button danger" (click)="remove(bot)">{{ t().game.confirmDelete }}</button>
                    } @else {
                      <button class="text-button" (click)="deleting.set(bot.id)" [attr.aria-label]="t().game.delete + ' ' + bot.name">{{ t().game.delete }}</button>
                    }
                  </li>
                }
              </ul>
            }
          } @else if (api.user() === null) {
            <p>{{ t().game.logInToPlay }}</p>
            <a class="button" routerLink="/login" [queryParams]="{ returnTo: router.url }">{{ t().nav.logIn }}</a>
          }
        </section>

        <section class="card">
          <h2><span class="step">3</span>{{ t().game.play }}</h2>
          @if (myBot(); as bot) {
            <form (ngSubmit)="play()">
              <label for="mine">{{ t().game.yourBot }}</label>
              <select id="mine" name="mine" [ngModel]="bot.id" (ngModelChange)="myBotId.set($event)">
                @for (own of mine(); track own.id) { <option [ngValue]="own.id">{{ own.name }}</option> }
              </select>

              <label for="search">{{ t().game.opponent }}</label>
              <input id="search" name="search" type="search" autocomplete="off" [placeholder]="t().game.search" [ngModel]="search()" (ngModelChange)="search.set($event)" />
              <div class="opponents" role="radiogroup" [attr.aria-label]="t().game.opponent">
                @for (other of found(); track other.id) {
                  <label>
                    <input type="radio" name="opponent" [checked]="other === opponent()" (change)="opponentId.set(other.id)" />
                    <span>{{ other.name }} <small>{{ other.owner }}</small></span><small>ELO {{ other.elo }}</small>
                  </label>
                } @empty { <p>{{ t().game.notFound }}</p> }
              </div>

              <label for="length">{{ t().game.length }}</label>
              <select id="length" name="length" [(ngModel)]="inSeries">
                <option [ngValue]="false">{{ t().game.oneMatch }}</option>
                <option [ngValue]="true">{{ t().game.inSeries }}</option>
              </select>

              @if (!inSeries) {
              <label for="first">{{ t().game.whoStarts }}</label>
              <select id="first" name="first" [(ngModel)]="iStart">
                <option [ngValue]="true">{{ t().game.iStart }}</option>
                <option [ngValue]="false">{{ t().game.opponentStarts }}</option>
              </select>
              }
              @if (opponent(); as other) {
                <button class="button wide" [disabled]="busy()">{{ t().game.playAgainst(other.name) }}</button>
              }
            </form>
          } @else { <p>{{ t().game.addFirst }}</p> }
        </section>
      </div>
    </div>
  `,
})
export class GamesPage {
  readonly game = input('TIC_TAC_TOE', { transform: gameFromSlug });

  protected readonly api = inject(Api);
  protected readonly router = inject(Router);
  protected readonly t = inject(I18n).t;
  protected readonly slugs = GAME_SLUGS;
  private readonly file = viewChild<ElementRef<HTMLInputElement>>('file');

  private readonly allBots = signal<Bot[]>([]);
  private readonly bots = computed(() => this.allBots().filter((bot) => bot.game === this.game()));
  protected readonly mine = computed(() => this.bots().filter((bot) => bot.mine));

  protected readonly myBotId = signal<number | null>(null);
  protected readonly myBot = computed(() => this.mine().find((bot) => bot.id === this.myBotId()) ?? this.mine()[0]);

  protected readonly search = signal('');
  protected readonly opponentId = signal<number | null>(null);
  private readonly opponents = computed(() =>
    this.bots()
      .filter((bot) => bot !== this.myBot())
      .sort((a, b) => b.elo - a.elo),
  );
  protected readonly found = computed(() => {
    const text = this.search().trim().toLowerCase();
    return this.opponents().filter((bot) => `${bot.name} ${bot.owner}`.toLowerCase().includes(text));
  });
  /** The chosen opponent, or the first one shown, so that the button always names a visible bot. */
  protected readonly opponent = computed(
    () => this.found().find((bot) => bot.id === this.opponentId()) ?? this.found()[0],
  );

  protected readonly busy = signal(false);
  protected readonly error = signal<ErrorKey | null>(null);
  protected readonly chosen = signal<BotFile | null>(null);
  protected readonly deleting = signal<number | null>(null);
  protected name = '';
  protected iStart = true;
  protected inSeries = false;

  constructor() {
    effect(() => {
      this.game();
      if (this.api.user()) untracked(() => this.attempt(() => this.refresh()));
    });
  }

  protected async choose() {
    const file = this.file()?.nativeElement.files?.[0];
    this.chosen.set(null);
    if (!file) return;
    const read = await readBotFile(file);
    if (typeof read === 'string') return this.error.set(read);
    this.error.set(null);
    this.name = read.name;
    this.chosen.set(read);
  }

  protected add() {
    return this.attempt(async () => {
      const { language, code } = this.chosen()!;
      const { id } = await this.api.addBot({ name: this.name.trim(), game: this.game(), language, code });
      this.chosen.set(null);
      this.file()!.nativeElement.value = '';
      this.myBotId.set(id);
      await this.refresh();
    });
  }

  protected remove(bot: Bot) {
    return this.attempt(async () => {
      this.deleting.set(null);
      await this.api.deleteBot(bot.id);
      await this.refresh();
    });
  }

  protected play() {
    const [mine, other] = [this.myBot(), this.opponent()];
    if (!mine || !other) return;
    return this.attempt(async () => {
      if (this.inSeries) {
        const { id } = await this.api.playSeries(mine.id, other.id);
        await this.router.navigate(['/series', id]);
        return;
      }
      const { id } = await (this.iStart ? this.api.playMatch(mine.id, other.id) : this.api.playMatch(other.id, mine.id));
      await this.router.navigate(['/matches', id]);
    });
  }

  private async refresh() {
    this.allBots.set(await this.api.bots());
  }

  private async attempt(action: () => Promise<void>) {
    this.busy.set(true);
    try {
      await action();
      this.error.set(null);
    } catch (error) {
      this.error.set(errorKey(error));
    } finally {
      this.busy.set(false);
    }
  }
}
