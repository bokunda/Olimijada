import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { Api, igraIzAdrese, poruka, type RedRanga } from './api';
import { IzborIgre } from './izbor-igre';

@Component({
  selector: 'app-rang',
  imports: [IzborIgre],
  template: `
    <h1>Rang lista</h1>
    <app-izbor-igre [igra]="igra()" />
    @if (greska()) { <p class="greska" role="alert">{{ greska() }}</p> }
    @if (botovi(); as lista) {
      @if (lista.length) {
        <div class="klizi">
          <table>
            <thead>
              <tr><th>#</th><th>Bot</th><th class="broj">ELO</th><th class="broj">Pobede</th><th class="broj">Nerešeno</th><th class="broj">Porazi</th></tr>
            </thead>
            <tbody>
              @for (bot of lista; track bot.id) {
                <tr [class.moj]="bot.moj">
                  <td>{{ $index + 1 }}</td>
                  <td>{{ bot.naziv }} <small>{{ bot.vlasnik }}</small></td>
                  <td class="broj"><b>{{ bot.elo }}</b></td>
                  <td class="broj">{{ bot.pobede }}</td>
                  <td class="broj">{{ bot.nereseno }}</td>
                  <td class="broj">{{ bot.porazi }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else { <p>Još nijedan bot nema rangiran meč u ovoj igri.</p> }
      <p><small>Svi počinju od 1000. Mečevi između botova istog vlasnika se ne računaju.</small></p>
    }
  `,
})
export class Rang {
  readonly igra = input('XOX', { transform: igraIzAdrese });
  private readonly api = inject(Api);
  protected readonly botovi = signal<RedRanga[] | null>(null);
  protected readonly greska = signal('');

  constructor() {
    effect(() => {
      const igra = this.igra();
      untracked(async () => {
        try {
          const lista = await this.api.rang(igra);
          if (igra !== this.igra()) return;
          this.botovi.set(lista);
          this.greska.set('');
        } catch (greska) {
          this.greska.set(poruka(greska));
        }
      });
    });
  }
}
