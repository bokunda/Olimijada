import { Component, inject, type OnInit, signal } from '@angular/core';
import { Api, type KorisnikZaAdmina, poruka } from './api';

@Component({
  selector: 'app-korisnici',
  template: `
    <h1>Korisnici</h1>
    @if (greska()) { <p class="greska" role="alert">{{ greska() }}</p> }
    <p>Blokiran korisnik se odmah odjavljuje, a njegovi botovi više ne mogu na nove mečeve i turnire.</p>
    <div class="klizi">
      <table>
        <thead><tr><th>Korisnik</th><th class="broj">Botova</th><th>Status</th><th></th></tr></thead>
        <tbody>
          @for (k of korisnici(); track k.id) {
            <tr>
              <td>{{ k.username }}</td>
              <td class="broj">{{ k.botova }}</td>
              <td>{{ k.admin ? 'Administrator' : k.banovan ? 'Blokiran' : 'Aktivan' }}</td>
              <td class="broj">
                @if (!k.admin) {
                  <button class="tekst" [class.opasno]="!k.banovan" (click)="promeni(k)"
                    [attr.aria-label]="(k.banovan ? 'Odblokiraj ' : 'Blokiraj ') + k.username">
                    {{ k.banovan ? 'Odblokiraj' : 'Blokiraj' }}
                  </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class Korisnici implements OnInit {
  private readonly api = inject(Api);
  protected readonly korisnici = signal<KorisnikZaAdmina[]>([]);
  protected readonly greska = signal('');

  ngOnInit() {
    return this.pokusaj(async () => {});
  }

  protected promeni(k: KorisnikZaAdmina) {
    return this.pokusaj(() => this.api.blokada(k.id, !k.banovan));
  }

  private async pokusaj(radnja: () => Promise<unknown>) {
    try {
      await radnja();
      this.korisnici.set(await this.api.korisnici());
      this.greska.set('');
    } catch (greska) {
      this.greska.set(poruka(greska));
    }
  }
}
