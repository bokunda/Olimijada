import { Component, computed, inject, type OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errorKey, type ErrorKey, GAME_IMAGES, type TournamentSummary } from '../api';
import { Countdown } from '../components/countdown';
import { Notice } from '../components/notice';
import { I18n } from '../i18n/i18n';

const isOpen = ({ status }: TournamentSummary) => status === 'REGISTRATION' || status === 'RUNNING';

@Component({
  selector: 'app-tournaments',
  imports: [RouterLink, Countdown, Notice],
  template: `
    <div class="page">
      <section class="card">
        <h1 class="with-icon"><span class="icon" aria-hidden="true">explore</span>{{ t().tournament.list }}</h1>
        <div class="tabs">
          <button (click)="showActive.set(true)" [attr.aria-pressed]="showActive()">{{ t().tournament.active }}</button>
          <button (click)="showActive.set(false)" [attr.aria-pressed]="!showActive()">{{ t().tournament.finished }}</button>
        </div>
        @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
        @if (all()) {
          <ul class="tournament-list">
            @for (tournament of listed(); track tournament.id) {
              <li>
                <img [src]="images[tournament.game]" alt="" />
                <h2>{{ tournament.name }}</h2>
                <h3>{{ t().games[tournament.game] }}</h3>
                <p>{{ t().tournament.formats[tournament.format] }}. {{ t().tournament.entries }}: <b>{{ tournament.entryCount }}</b></p>
                <p>{{ t().tournament.status[tournament.status] }}. {{ t().tournament.created }}: <b>{{ date(tournament.createdAt) }}</b></p>
                @if (tournament.status === 'REGISTRATION' && tournament.startsAt) { <p><app-countdown [to]="tournament.startsAt" /></p> }
                <a class="button accent" [routerLink]="['/tournaments', tournament.id]"
                  [attr.aria-label]="t().tournament.open + ' ' + tournament.name">{{ t().tournament.open }}</a>
              </li>
            }
          </ul>
          @if (!listed().length) { <app-notice icon="event_busy" [text]="t().tournament.none" /> }
        }
      </section>
    </div>
  `,
})
export class TournamentsPage implements OnInit {
  private readonly api = inject(Api);
  private readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly images = GAME_IMAGES;
  protected readonly all = signal<TournamentSummary[] | null>(null);
  protected readonly error = signal<ErrorKey | null>(null);
  protected readonly showActive = signal(true);
  protected readonly listed = computed(() => this.all()!.filter((t) => isOpen(t) === this.showActive()));

  async ngOnInit() {
    try {
      const all = await this.api.tournaments();
      this.showActive.set(all.some(isOpen) || !all.length);
      this.all.set(all);
    } catch (error) {
      this.error.set(errorKey(error));
    }
  }

  protected date(iso: string) {
    return this.i18n.date().format(new Date(iso));
  }
}
