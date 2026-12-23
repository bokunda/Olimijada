import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api } from './api';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="vrh">
      <a routerLink="/" class="logo">Olimijada</a>
      @if (api.korisnik(); as korisnik) {
        <nav>
          <a routerLink="/" routerLinkActive="ovde" [routerLinkActiveOptions]="tacno">Arena</a>
          <a routerLink="/turniri" routerLinkActive="ovde">Turniri</a>
          <a routerLink="/rang" routerLinkActive="ovde">Rang lista</a>
          @if (korisnik.admin) { <a routerLink="/korisnici" routerLinkActive="ovde">Korisnici</a> }
        </nav>
        <span class="ko">{{ korisnik.username }}</span>
        <button class="tekst" (click)="odjava()">Odjavi se</button>
      }
    </header>
    <main><router-outlet /></main>
  `,
})
export class App {
  protected readonly api = inject(Api);
  private readonly router = inject(Router);

  protected readonly tacno = {
    paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored',
  } as const;

  protected async odjava() {
    await this.api.odjava();
    await this.router.navigateByUrl('/prijava');
  }
}
