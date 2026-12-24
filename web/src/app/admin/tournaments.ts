import { Component, inject, type OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errorKey, type ErrorKey, type Game, GAMES, type TournamentFormat, type TournamentSummary } from '../api';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-admin-tournaments',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page">
      @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
      <section class="card">
        <h2>{{ t().admin.createTournament }}</h2>
        <form class="inline-form" (ngSubmit)="create()">
          <div>
            <label for="name">{{ t().admin.name }}</label>
            <input id="name" name="name" maxlength="60" required [(ngModel)]="name" />
          </div>
          <div>
            <label for="game">{{ t().admin.game }}</label>
            <select id="game" name="game" [(ngModel)]="game">
              @for (g of games; track g) { <option [value]="g">{{ t().games[g] }}</option> }
            </select>
          </div>
          <div>
            <label for="format">{{ t().admin.format }}</label>
            <select id="format" name="format" [(ngModel)]="format">
              @for (f of formats; track f) { <option [value]="f">{{ t().tournament.formatHints[f] }}</option> }
            </select>
          </div>
          <div>
            <label for="startsAt">{{ t().admin.startsAt }}</label>
            <input id="startsAt" name="startsAt" type="datetime-local" aria-describedby="startsAtHint" [(ngModel)]="startsAt" />
          </div>
          <button class="button">{{ t().admin.create }}</button>
        </form>
        <p id="startsAtHint"><small>{{ t().admin.startsAtHint }}</small></p>
      </section>

      @if (tournaments(); as all) {
        <section class="card">
          <h2>{{ t().admin.tournamentList }}</h2>
          <div class="scroll">
            <table>
              <thead>
                <tr><th>{{ t().admin.name }}</th><th>{{ t().admin.game }}</th><th>{{ t().admin.format }}</th><th class="number">{{ t().admin.bots }}</th><th>{{ t().admin.status }}</th><th></th></tr>
              </thead>
              <tbody>
                @for (tournament of all; track tournament.id) {
                  <tr>
                    <td>{{ tournament.name }}</td><td>{{ t().games[tournament.game] }}</td>
                    <td>{{ t().tournament.formats[tournament.format] }}</td><td class="number">{{ tournament.entryCount }}</td>
                    <td>{{ t().tournament.status[tournament.status] }}</td>
                    <td class="number"><a class="text-button" [routerLink]="['/admin/tournaments', tournament.id]"
                      [attr.aria-label]="t().tournament.manage + ' ' + tournament.name">{{ t().tournament.manage }}</a></td>
                  </tr>
                } @empty { <tr><td colspan="6">{{ t().tournament.none }}</td></tr> }
              </tbody>
            </table>
          </div>
        </section>
      }
    </div>
  `,
})
export class AdminTournamentsPage implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly t = inject(I18n).t;
  protected readonly games = GAMES;
  protected readonly formats: TournamentFormat[] = ['LEAGUE', 'CUP'];
  protected readonly tournaments = signal<TournamentSummary[] | null>(null);
  protected readonly error = signal<ErrorKey | null>(null);
  protected name = '';
  protected game: Game = 'TIC_TAC_TOE';
  protected format: TournamentFormat = 'LEAGUE';
  /** Local time, as the field gives it. */
  protected startsAt = '';

  async ngOnInit() {
    try {
      this.tournaments.set(await this.api.tournaments());
    } catch (error) {
      this.error.set(errorKey(error));
    }
  }

  protected async create() {
    try {
      const { id } = await this.api.createTournament({
        name: this.name.trim(),
        game: this.game,
        format: this.format,
        ...(this.startsAt && { startsAt: new Date(this.startsAt).toISOString() }),
      });
      await this.router.navigate(['/admin/tournaments', id]);
    } catch (error) {
      this.error.set(errorKey(error));
    }
  }
}
