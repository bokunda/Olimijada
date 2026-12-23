import { Component, inject, type OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errorKey, type ErrorKey, type Stats } from '../api';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink],
  template: `
    <div class="page">
      <h1>{{ t().admin.dashboard }}</h1>
      @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
      @if (stats(); as s) {
        <div class="counters">
          <div class="card">{{ t().admin.registeredUsers }}: {{ s.users }}</div>
          <div class="card">{{ t().admin.totalGames }}: {{ s.games }}</div>
          <div class="card">{{ t().admin.totalBots }}: {{ s.bots }}</div>
        </div>
      }
      <div class="two-columns">
        <section class="card">
          <h2>{{ t().nav.tournaments }}</h2>
          <p>{{ t().admin.tournamentsHint }}</p>
          <a class="button" routerLink="/admin/tournaments">{{ t().tournament.open }}</a>
        </section>
        <section class="card">
          <h2>{{ t().admin.users }}</h2>
          <p>{{ t().admin.usersHint }}</p>
          <a class="button" routerLink="/admin/users">{{ t().tournament.open }}</a>
        </section>
      </div>
    </div>
  `,
})
export class AdminDashboardPage implements OnInit {
  private readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  protected readonly stats = signal<Stats | null>(null);
  protected readonly error = signal<ErrorKey | null>(null);

  async ngOnInit() {
    try {
      this.stats.set(await this.api.stats());
    } catch (error) {
      this.error.set(errorKey(error));
    }
  }
}
