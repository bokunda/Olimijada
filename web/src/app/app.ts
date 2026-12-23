import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Api } from './api';
import { Avatar } from './components/avatar';
import { I18n, type Language } from './i18n/i18n';
import { Theme } from './theme';

const isWide = () => matchMedia('(min-width: 900px)').matches;

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Avatar],
  template: `
    <header class="toolbar" [class.admin]="inAdmin()">
      <button class="menu-button" (click)="open.set(!open())" [attr.aria-label]="t().nav.menu" [attr.aria-expanded]="open()">
        <span class="icon">menu</span>
      </button>
      <a class="logo" [routerLink]="inAdmin() ? '/admin' : '/'">Ol<b>IMI</b>jada@if (inAdmin()) {<span class="admin-tag">admin</span>}</a>
      <button class="theme-button" (click)="theme.toggle()" [attr.aria-label]="t().nav.dark" [attr.aria-pressed]="theme.name() === 'dark'">
        <span class="icon">{{ theme.name() === 'dark' ? 'light_mode' : 'dark_mode' }}</span>
      </button>
      <select class="language" [attr.aria-label]="t().nav.language" (change)="setLanguage($any($event.target).value)">
        <option value="en" [selected]="i18n.language() === 'en'">ENG</option>
        <option value="sr" [selected]="i18n.language() === 'sr'">SRB</option>
      </select>
      @if (api.user(); as user) {
        <a class="username" routerLink="/account" [attr.aria-label]="t().nav.account + ': ' + user.username"><app-avatar [name]="user.username" /><span>{{ user.username }}</span></a>
        <button class="toolbar-button" (click)="logOut()">{{ t().nav.logOut }}</button>
      } @else if (api.user() === null) {
        <a class="toolbar-button" routerLink="/login">{{ t().nav.logIn }}</a>
      }
    </header>

    <div class="shell">
      <nav class="sidebar" [class.open]="open()">
        @for (item of items(); track item.path) {
          <a [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: item.exact }"
            ariaCurrentWhenActive="page">
            <span class="icon" aria-hidden="true">{{ item.icon }}</span>{{ item.label }}
          </a>
        }
      </nav>
      @if (open()) { <div class="backdrop" (click)="open.set(false)"></div> }
      <main><router-outlet /></main>
    </div>
  `,
})
export class App {
  protected readonly api = inject(Api);
  protected readonly i18n = inject(I18n);
  protected readonly theme = inject(Theme);
  private readonly router = inject(Router);
  protected readonly t = this.i18n.t;
  protected readonly open = signal(isWide());

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: '' },
  );
  protected readonly inAdmin = computed(() => /^\/admin(\/|$)/.test(this.url()));

  protected readonly items = computed(() => {
    const nav = this.t().nav;
    if (this.inAdmin()) {
      return [
        { path: '/admin', icon: 'home', label: nav.home, exact: true },
        { path: '/admin/tournaments', icon: 'extension', label: nav.tournaments, exact: false },
        { path: '/admin/users', icon: 'supervisor_account', label: nav.users, exact: false },
        { path: '/', icon: 'arrow_back', label: nav.backToSite, exact: true },
      ];
    }
    return [
      { path: '/', icon: 'home', label: nav.home, exact: true },
      { path: '/matches', icon: 'play_circle_filled', label: nav.tv, exact: false },
      { path: '/games', icon: 'videogame_asset', label: nav.games, exact: false },
      { path: '/tournaments', icon: 'developer_mode', label: nav.tournaments, exact: false },
      { path: '/leaderboard', icon: 'leaderboard', label: nav.leaderboard, exact: false },
      { path: '/faq', icon: 'find_in_page', label: nav.faq, exact: false },
      ...(this.api.user()?.isAdmin ? [{ path: '/admin', icon: 'security', label: nav.admin, exact: false }] : []),
    ];
  });

  constructor() {
    void this.api.checkSession();
    // On a phone the menu covers the page, so it closes after every choice.
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      if (!isWide()) this.open.set(false);
    });
  }

  protected setLanguage(language: Language) {
    this.i18n.language.set(language);
  }

  protected async logOut() {
    await this.api.logOut();
    await this.router.navigateByUrl('/');
  }
}
