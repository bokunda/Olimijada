import { Component, computed, effect, type ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, type Bot, errorKey, type ErrorKey, gameFromSlug, type Language } from '../api';
import { GameTabs } from '../components/game-tabs';
import { I18n } from '../i18n/i18n';

const LANGUAGES: Record<string, Language> = { js: 'JS', py: 'PYTHON' };

@Component({
  selector: 'app-games',
  imports: [FormsModule, RouterLink, GameTabs],
  template: `
    <div class="page">
      <section class="card">
        <h1>{{ t().game.list }}</h1>
        <app-game-tabs base="/games" [selected]="game()" />
      </section>

      @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }

      <section class="card centered">
        <h2>{{ t().games[game()] }}</h2>
        <p>{{ t().game.rules[game()] }}</p>
        <p><a routerLink="/faq">{{ t().game.howToWrite }}</a></p>
        @if (api.user()) {
          <label class="upload">
            <input #file type="file" accept=".js,.py" (change)="choose()" />
            <b>{{ t().game.addBot }}</b><span class="icon" aria-hidden="true">cloud_upload</span>
          </label>
          @if (code()) {
            <form class="narrow" (ngSubmit)="add()">
              <label for="name">{{ t().game.botName }}</label>
              <input id="name" name="name" maxlength="30" [(ngModel)]="name" />
              <button class="button" [disabled]="busy()">{{ t().game.save }}</button>
            </form>
          }
        } @else if (api.user() === null) {
          <p><a class="button" routerLink="/login" [queryParams]="{ returnTo: router.url }">{{ t().game.logInToPlay }}</a></p>
        }
      </section>

      @if (api.user() && loaded()) {
        <div class="two-columns">
          <section class="card">
            <h2>{{ t().game.myBots }}</h2>
            <ul class="rows">
              @for (bot of mine(); track bot.id) {
                <li>
                  <span>{{ bot.name }} <small>{{ bot.language === 'JS' ? 'JavaScript' : 'Python' }}, ELO {{ bot.elo }}</small></span>
                  @if (deleting() === bot.id) {
                    <button class="text-button danger" (click)="remove(bot)">{{ t().game.confirmDelete }}</button>
                  } @else {
                    <button class="text-button" (click)="deleting.set(bot.id)" [attr.aria-label]="t().game.delete + ' ' + bot.name">{{ t().game.delete }}</button>
                  }
                </li>
              } @empty { <li>{{ t().game.noBots }}</li> }
            </ul>
          </section>

          <section class="card">
            <h2>{{ t().game.newMatch }}</h2>
            <form (ngSubmit)="play()">
              <label for="botX" class="x">{{ t().game.first }}</label>
              <select id="botX" name="botX" [(ngModel)]="botX">
                @for (bot of bots(); track bot.id) { <option [ngValue]="bot.id">{{ bot.name }} ({{ bot.owner }})</option> }
              </select>
              <label for="botO" class="o">{{ t().game.second }}</label>
              <select id="botO" name="botO" [(ngModel)]="botO">
                @for (bot of bots(); track bot.id) { <option [ngValue]="bot.id">{{ bot.name }} ({{ bot.owner }})</option> }
              </select>
              <button class="button" [disabled]="!mine().length || busy()">{{ t().game.play }}</button>
            </form>
          </section>
        </div>
      }
    </div>
  `,
})
export class GamesPage {
  readonly game = input('TIC_TAC_TOE', { transform: gameFromSlug });

  protected readonly api = inject(Api);
  protected readonly router = inject(Router);
  protected readonly t = inject(I18n).t;
  private readonly file = viewChild<ElementRef<HTMLInputElement>>('file');

  private readonly allBots = signal<Bot[]>([]);
  protected readonly bots = computed(() => this.allBots().filter((bot) => bot.game === this.game()));
  protected readonly mine = computed(() => this.bots().filter((bot) => bot.mine));
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<ErrorKey | null>(null);
  protected readonly code = signal('');
  protected readonly deleting = signal<number | null>(null);
  protected botX?: number;
  protected botO?: number;
  protected name = '';
  private language?: Language;

  constructor() {
    effect(() => {
      this.game();
      if (this.api.user()) untracked(() => this.attempt(() => this.refresh()));
    });
  }

  protected async choose() {
    const file = this.file()?.nativeElement.files?.[0];
    this.code.set('');
    if (!file) return;
    this.language = LANGUAGES[file.name.split('.').pop()!.toLowerCase()];
    if (!this.language) return this.error.set('UNSUPPORTED_FILE');
    if (!file.size || file.size > 50_000) return this.error.set('BOT_CODE_LENGTH');
    this.error.set(null);
    this.name = file.name.replace(/\.\w+$/, '').slice(0, 30);
    this.code.set(await file.text());
  }

  protected add() {
    return this.attempt(async () => {
      const bot = { name: this.name.trim(), game: this.game(), language: this.language!, code: this.code() };
      const { id } = await this.api.addBot(bot);
      this.code.set('');
      this.file()!.nativeElement.value = '';
      this.botX = id;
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
    return this.attempt(async () => {
      const { id } = await this.api.playMatch(this.botX!, this.botO!);
      await this.router.navigate(['/matches', id]);
    });
  }

  private async refresh() {
    this.allBots.set(await this.api.bots());
    const bots = this.bots();
    const exists = (id?: number) => bots.some((bot) => bot.id === id);
    if (!exists(this.botX)) this.botX = (this.mine()[0] ?? bots[0])?.id;
    if (!exists(this.botO)) this.botO = (bots.find((bot) => !bot.mine) ?? bots[0])?.id;
    this.loaded.set(true);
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
