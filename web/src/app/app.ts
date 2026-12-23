import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Api } from './api';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="vrh">
      <a routerLink="/" class="logo">Olimijada</a>
      @if (api.korisnik(); as ime) {
        <span class="ko">{{ ime }}</span>
        <button class="tekst" (click)="odjava()">Odjavi se</button>
      }
    </header>
    <main><router-outlet /></main>
  `,
})
export class App {
  protected readonly api = inject(Api);
  private readonly router = inject(Router);

  protected async odjava() {
    await this.api.odjava();
    await this.router.navigateByUrl('/prijava');
  }
}
