import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, poruka } from './api';
import { Tabla } from './tabla';

@Component({
  selector: 'app-prijava',
  imports: [FormsModule, Tabla],
  template: `
    <div class="uvod">
      <app-tabla [potezi]="primer" />
      <form (ngSubmit)="posalji()">
        <h1>Napiši bota. Pusti ga da igra.</h1>
        <p>Tvoj program igra iks-oks protiv tuđeg, a meč posle gledaš potez po potez.</p>

        <label for="username">Korisničko ime</label>
        <input id="username" name="username" autocomplete="username" autocapitalize="none" required [(ngModel)]="username" />

        <label for="lozinka">Lozinka</label>
        <input id="lozinka" name="lozinka" type="password" required [(ngModel)]="lozinka"
          [autocomplete]="nov() ? 'new-password' : 'current-password'" />
        @if (nov()) {
          <small>Najmanje 10 znakova.</small>
          <label for="pozivnica">Pozivnica</label>
          <input id="pozivnica" name="pozivnica" autocomplete="off" required [(ngModel)]="pozivnica" />
        }

        @if (greska()) { <p class="greska" role="alert">{{ greska() }}</p> }
        <button [disabled]="salje()">{{ nov() ? 'Napravi nalog' : 'Prijavi se' }}</button>
        <button type="button" class="tekst" (click)="nov.set(!nov()); greska.set('')">
          {{ nov() ? 'Već imam nalog' : 'Imam pozivnicu, pravim nalog' }}
        </button>
      </form>
    </div>
  `,
})
export class Prijava {
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  protected username = '';
  protected lozinka = '';
  protected pozivnica = '';
  protected readonly nov = signal(false);
  protected readonly greska = signal('');
  protected readonly salje = signal(false);
  protected readonly primer = [
    { znak: 'X' as const, polje: 4 }, { znak: 'O' as const, polje: 1 },
    { znak: 'X' as const, polje: 0 }, { znak: 'O' as const, polje: 8 },
    { znak: 'X' as const, polje: 3 }, { znak: 'O' as const, polje: 6 },
    { znak: 'X' as const, polje: 5 },
  ];

  protected async posalji() {
    this.salje.set(true);
    this.greska.set('');
    try {
      const { username, lozinka, pozivnica } = this;
      await this.api.pristupi(this.nov() ? { username, lozinka, pozivnica } : { username, lozinka });
      await this.router.navigateByUrl('/');
    } catch (greska) {
      this.greska.set(poruka(greska));
    } finally {
      this.salje.set(false);
    }
  }
}
