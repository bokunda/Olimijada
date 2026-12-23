import { Component, computed, effect, inject, input, type OnDestroy, type OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  Api, type Bot, errorKey, type ErrorKey, type Game, GAME_SLUGS, gameFromSlug, isActive, type Language, type Match,
} from '../api';
import { CodeEditor } from '../components/code-editor';
import { MatchStage } from '../components/match-stage';
import { Notice } from '../components/notice';
import { I18n } from '../i18n/i18n';

interface Draft {
  name: string;
  language: Language;
  code: string;
}

const normal = (code: string) => code.replace(/\r\n?/g, '\n');

/** Writes a new bot for a game, or a new version of an existing bot. */
@Component({
  selector: 'app-editor',
  imports: [FormsModule, RouterLink, CodeEditor, MatchStage, Notice],
  template: `
    <div class="page">
      @if (error(); as key) {
        @if (ready()) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
        @else { <section class="card" role="alert"><app-notice icon="search_off" [text]="t().errors[key]" /></section> }
      }
      @if (ready()) {
        <section class="card">
          <h1>{{ bot() ? t().editor.edit(bot()!.name) : t().editor.create(t().games[game()]) }}</h1>
          <div class="editor-bar">
            <div>
              <label for="language">{{ t().editor.language }}</label>
              <select id="language" [ngModel]="language()" (ngModelChange)="changeLanguage($event)">
                <option value="JS">JavaScript</option>
                <option value="PYTHON">Python</option>
              </select>
            </div>
            @if (!bot()) {
              <div>
                <label for="name">{{ t().game.botName }}</label>
                <input id="name" maxlength="30" autocomplete="off" [ngModel]="name()" (ngModelChange)="name.set($event)" />
              </div>
            }
            <button class="button" (click)="save()" [disabled]="busy() || (bot() && !changed())">{{ bot() ? t().editor.saveVersion : t().game.save }}</button>
          </div>
          <app-code-editor class="code-area" [(code)]="code" [language]="language()" [label]="t().editor.code" />
          <p class="editor-hint">
            <small>{{ t().editor.keys }} <a routerLink="/faq">{{ t().game.howToWrite }}</a></small>
            @if (changed()) {
              <span><small>{{ t().editor.draft }}</small> <button class="text-button danger" (click)="startOver()">{{ t().editor.startOver }}</button></span>
            }
          </p>
        </section>

        <section class="card">
          <h2>{{ t().editor.try }}</h2>
          <p>{{ t().editor.tryHint }}</p>
          <div class="editor-bar">
            <div>
              <label for="opponent">{{ t().game.opponent }}</label>
              <select id="opponent" [ngModel]="opponentId()" (ngModelChange)="opponentId.set($event)">
                @for (other of opponents(); track other.id) { <option [ngValue]="other.id">{{ other.name }} ({{ other.owner }}), ELO {{ other.elo }}</option> }
              </select>
            </div>
            <button class="button accent" (click)="try()" [disabled]="trying() || !opponentId() || !code().trim()">{{ t().editor.try }}</button>
          </div>
        </section>
        @if (trial(); as match) { <app-match-stage [match]="match" /> }
      }
    </div>
  `,
})
export class EditorPage implements OnInit, OnDestroy {
  /** From the address: a new bot has a game, an existing one has an id. */
  readonly slug = input<string>(undefined, { alias: 'game' });
  readonly id = input<string>();

  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly t = inject(I18n).t;
  private timer?: ReturnType<typeof setTimeout>;
  private destroyed = false;

  protected readonly bot = signal<Bot | null>(null);
  protected readonly game = computed<Game>(() => this.bot()?.game ?? gameFromSlug(this.slug()));
  protected readonly opponents = signal<Bot[]>([]);
  protected readonly opponentId = signal<number | null>(null);

  protected readonly name = signal('');
  protected readonly language = signal<Language>('JS');
  protected readonly code = signal('');
  /** The example or the saved version that the code started from. */
  private readonly original = signal('');
  protected readonly changed = computed(() => this.code() !== this.original());

  protected readonly ready = signal(false);
  protected readonly busy = signal(false);
  protected readonly trial = signal<Match | null>(null);
  protected readonly trying = computed(() => !!this.trial() && isActive(this.trial()!));
  protected readonly error = signal<ErrorKey | null>(null);

  constructor() {
    // The draft survives a closed tab and an expired session.
    effect(() => {
      const draft: Draft = { name: this.name(), language: this.language(), code: this.code() };
      if (!this.ready()) return;
      if (this.changed()) localStorage.setItem(this.draftKey(), JSON.stringify(draft));
      else localStorage.removeItem(this.draftKey());
    });
  }

  ngOnInit() {
    return this.attempt(async () => {
      if (this.id()) {
        const bot = await this.api.bot(Number(this.id()));
        this.bot.set(bot);
        await this.loadVersion(bot);
      } else {
        await this.loadExample('JS');
      }
      const others = (await this.api.bots()).filter((other) => other.game === this.game() && other.id !== this.bot()?.id);
      this.opponents.set(others.sort((a, b) => a.elo - b.elo));
      this.opponentId.set(others[0]?.id ?? null);
      this.restoreDraft();
      this.ready.set(true);
    });
  }

  ngOnDestroy() {
    this.destroyed = true;
    clearTimeout(this.timer);
  }

  protected changeLanguage(language: Language) {
    // Written code is kept, and only an untouched example is replaced.
    if (this.changed()) return this.language.set(language);
    return this.attempt(() => this.loadExample(language));
  }

  protected startOver() {
    return this.attempt(() => {
      const bot = this.bot();
      return bot ? this.loadVersion(bot) : this.loadExample(this.language());
    });
  }

  protected save() {
    return this.attempt(async () => {
      const saved = { language: this.language(), code: this.code() };
      let id = this.bot()?.id;
      if (id) await this.api.addVersion(id, saved);
      else ({ id } = await this.api.addBot({ ...saved, name: this.name().trim(), game: this.game() }));
      this.original.set(saved.code);
      localStorage.removeItem(this.draftKey());
      await this.router.navigate(['/bots', id]);
    });
  }

  protected try() {
    return this.attempt(async () => {
      await this.api.startTrial({
        game: this.game(), language: this.language(), code: this.code(), opponentId: this.opponentId()!,
      });
      await this.followTrial();
    });
  }

  private async followTrial() {
    clearTimeout(this.timer);
    const { opponent, ...trial } = await this.api.trial();
    if (this.destroyed) return;
    this.trial.set({
      ...trial,
      id: 0,
      winner: trial.winner ?? null,
      moves: trial.moves ?? [],
      reason: trial.reason ?? null,
      reasonDetail: trial.reasonDetail ?? null,
      createdAt: '',
      botX: { id: 0, name: this.bot()?.name ?? (this.name().trim() || this.t().editor.yourCode), owner: this.api.user()!.username },
      botO: opponent,
      versionX: null,
      versionO: opponent.version,
      eloChange: null,
      seriesId: null,
      tournament: null,
    });
    if (this.trying()) this.scheduleTrial();
  }

  private scheduleTrial() {
    this.timer = setTimeout(async () => {
      try {
        await this.followTrial();
        this.error.set(null);
      } catch (error) {
        const key = errorKey(error);
        this.error.set(key);
        // Trials are lost when the server restarts, while a short loss of connection is worth waiting out.
        if (key === 'TRIAL_NOT_FOUND') this.trial.set(null);
        else if (!this.destroyed) this.scheduleTrial();
      }
    }, 1000);
  }

  private async loadExample(language: Language) {
    this.start(language, await this.api.example(this.game(), language));
  }

  private async loadVersion({ id, version }: Bot) {
    const { language, code } = await this.api.version(id, version);
    this.start(language, code);
  }

  private start(language: Language, code: string) {
    this.language.set(language);
    this.original.set(normal(code));
    this.code.set(normal(code));
  }

  private draftKey() {
    return `draft:${this.api.user()?.username}:${this.id() ?? GAME_SLUGS[this.game()]}`;
  }

  private restoreDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem(this.draftKey()) ?? 'null') as Draft | null;
      if (!draft) return;
      this.name.set(draft.name);
      this.language.set(draft.language);
      this.code.set(draft.code);
    } catch {
      localStorage.removeItem(this.draftKey());
    }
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
