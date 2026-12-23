import { Component, computed, inject, type OnDestroy, type OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, type Bot, GAME_IMAGES, type MatchSummary, type Stats } from '../api';
import { Countdown } from '../components/countdown';
import { MatchList } from '../components/match-list';
import { Notice } from '../components/notice';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-home',
  imports: [RouterLink, Countdown, MatchList, Notice],
  template: `
    <div class="page">
      @let slide = slides()[index() % slides().length];
      <section class="carousel" [class.compact]="api.user()" aria-roledescription="carousel" aria-label="Olimijada" [style.background-image]="'url(/images/slides/' + slide.image + '.jpg)'"
        (mouseenter)="paused = true" (mouseleave)="paused = false" (focusin)="paused = true" (focusout)="paused = false">
        <h1 [style.background-color]="slide.color">{{ slide.title }}</h1>
        <p>{{ slide.text }}</p>
        <a class="button" [routerLink]="slide.link" [style.background-color]="slide.color">{{ slide.button }}</a>
        @if (slide.image !== 'welcome') { <img [src]="'/images/slides/' + slide.image + '.png'" alt="" /> }
        <button class="previous" (click)="move(-1)" [attr.aria-label]="t().home.previous"><span class="icon">keyboard_arrow_left</span></button>
        <button class="next" (click)="move(1)" [attr.aria-label]="t().home.next"><span class="icon">keyboard_arrow_right</span></button>
      </section>

      @if (api.user(); as user) {
        <h1 class="hello">{{ t().home.hello(user.username) }}</h1>
        <div class="two-columns">
          <section class="card">
            <h2>{{ t().home.myBots }}</h2>
            @if (bots(); as mine) {
              @if (mine.length) {
                <ul class="rows bot-rows">
                  @for (bot of mine; track bot.id) {
                    <li>
                      <a [routerLink]="['/bots', bot.id]">
                        <img [src]="images[bot.game]" [alt]="t().games[bot.game]" />
                        <span>{{ bot.name }}<small>{{ t().home.record(bot.wins, bot.draws, bot.losses) }}</small></span>
                        <b>ELO {{ bot.elo }}</b>
                      </a>
                    </li>
                  }
                </ul>
              } @else {
                <app-notice icon="smart_toy" [text]="t().home.noBots"><a class="button" routerLink="/games">{{ t().home.firstBot }}</a></app-notice>
              }
            }
          </section>
          <section class="card">
            <h2>{{ t().home.myMatches }}</h2>
            @if (matches(); as mine) {
              @if (mine.length) {
                <app-match-list class="narrow-list" [matches]="mine" />
                <p><a routerLink="/matches">{{ t().home.allMatches }}</a></p>
              } @else { <app-notice icon="live_tv" [text]="t().home.noMatches" /> }
            }
          </section>
        </div>
      }

      @if (stats(); as s) {
        <div class="counters">
          <a class="card" routerLink="/leaderboard">{{ t().home.users }}: {{ s.users }}</a>
          <a class="card" routerLink="/leaderboard">{{ t().home.bots }}: {{ s.bots }}</a>
          <a class="card" routerLink="/games">{{ t().home.games }}: {{ s.games }}</a>
        </div>
      }

      <div class="home-cards" [class.two-columns]="api.user()">
        @if (!api.user()) {
          <section class="card">
            <header class="card-header"><img src="/images/info.png" alt="" /><div>Olimijada<small>{{ t().home.about }}</small></div></header>
            <img class="card-image" src="/images/about.jpg" alt="" />
            <h2>{{ t().home.aboutTitle }}</h2>
            <p>{{ t().home.aboutText }}</p>
            <p><a routerLink="/faq">{{ t().home.howToStart }}</a></p>
          </section>
        }

        <section class="card">
          <header class="card-header"><img src="/images/trophy.png" alt="" /><div>{{ t().nav.tournaments }}<small>{{ t().home.active }}</small></div></header>
          @for (tournament of stats()?.activeTournaments; track tournament.id) {
            <a class="home-tournament" [routerLink]="['/tournaments', tournament.id]">
              <img [src]="images[tournament.game]" alt="" />
              <span><b>{{ tournament.name }}</b>{{ t().games[tournament.game] }}, {{ t().tournament.formats[tournament.format] }}<small>{{ t().tournament.status[tournament.status] }}</small>
                @if (tournament.status === 'REGISTRATION' && tournament.startsAt) { <small><app-countdown [to]="tournament.startsAt" /></small> }
              </span>
            </a>
          } @empty { @if (stats()) { <p>{{ t().home.noActive }}</p> } }
        </section>

        <section class="card">
          <header class="card-header"><img src="/images/tv.png" alt="" /><div>Olimijada TV<small>{{ t().home.tvSubtitle }}</small></div></header>
          <p>{{ t().home.tvText }}</p>
          <a class="button" routerLink="/matches">{{ t().home.slides.tv.button }}</a>
        </section>
      </div>
    </div>
  `,
})
export class HomePage implements OnInit, OnDestroy {
  protected readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  protected readonly images = GAME_IMAGES;
  protected readonly bots = signal<Bot[] | null>(null);
  protected readonly matches = signal<MatchSummary[] | null>(null);
  protected readonly stats = signal<Stats | null>(null);
  protected readonly index = signal(0);
  protected paused = false;
  private timer?: ReturnType<typeof setInterval>;

  protected readonly slides = computed(() => {
    const { nav, home } = this.t();
    const text = home.slides;
    return [
      { image: 'games', color: '#ffaa4b', link: '/games', title: nav.games, ...text.games },
      ...(this.api.user() ? [] : [{ image: 'welcome', color: '#ff6b66', link: '/login', title: 'Olimijada', ...text.welcome }]),
      { image: 'leaderboard', color: '#ff6b66', link: '/leaderboard', title: nav.leaderboard, ...text.leaderboard },
      { image: 'tv', color: '#07f95f', link: '/matches', title: 'Olimijada TV', ...text.tv },
      { image: 'tournaments', color: '#f98549', link: '/tournaments', title: nav.tournaments, ...text.tournaments },
    ];
  });

  ngOnInit() {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.timer = setInterval(() => !this.paused && this.move(1), 7000);
    }
    // Every part is useful without the others, so an error only leaves that part out.
    void this.api.stats().then((stats) => this.stats.set(stats), () => {});
    if (!this.api.user()) return;
    void this.api.bots().then((bots) => this.bots.set(bots.filter((bot) => bot.mine).sort((a, b) => b.elo - a.elo)), () => {});
    void this.api.matches({ active: false, mine: true }).then((matches) => this.matches.set(matches.slice(0, 5)), () => {});
  }

  ngOnDestroy() {
    clearInterval(this.timer);
  }

  protected move(by: number) {
    this.index.update((index) => (index + by + this.slides().length) % this.slides().length);
  }
}
