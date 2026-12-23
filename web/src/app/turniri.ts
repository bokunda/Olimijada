import { Component, inject, type OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, type Igra, NAZIV_IGRE, poruka, type TipTurnira, type TurnirUkratko } from './api';

export const STATUS_TURNIRA = {
  PRIJAVE: 'Prijave su otvorene', U_TOKU: 'U toku', ZAVRSEN: 'Završen', OTKAZAN: 'Otkazan',
} as const;

@Component({
  selector: 'app-turniri',
  imports: [FormsModule, RouterLink],
  template: `
    <h1>Turniri</h1>
    @if (greska()) { <p class="greska" role="alert">{{ greska() }}</p> }
    <div [class.kolone]="api.korisnik()?.admin">
      <section>
        @if (turniri(); as lista) {
          <ul class="turniri">
            @for (t of lista; track t.id) {
              <li>
                <a [routerLink]="['/turniri', t.id]">
                  <b>{{ t.naziv }}</b>
                  <span>{{ igre[t.igra] }}, {{ t.tip === 'LIGA' ? 'liga' : 'kup' }}, prijavljeno {{ t.prijava }}</span>
                  <span class="ishod">{{ status[t.status] }}</span>
                </a>
              </li>
            } @empty { <li><p>Još nema turnira.</p></li> }
          </ul>
        }
      </section>
      @if (api.korisnik()?.admin) {
        <section>
          <h2>Novi turnir</h2>
          <form (ngSubmit)="napravi()">
            <label for="naziv">Naziv</label>
            <input id="naziv" name="naziv" maxlength="60" required [(ngModel)]="naziv" />
            <label for="igra">Igra</label>
            <select id="igra" name="igra" [(ngModel)]="igra">
              <option value="XOX">{{ igre.XOX }}</option>
              <option value="CETIRI_U_NIZU">{{ igre.CETIRI_U_NIZU }}</option>
            </select>
            <label for="tip">Sistem</label>
            <select id="tip" name="tip" [(ngModel)]="tip">
              <option value="LIGA">Liga, svako sa svakim dvaput</option>
              <option value="KUP">Kup, ispadanje posle dva meča</option>
            </select>
            <button>Napravi turnir</button>
          </form>
        </section>
      }
    </div>
  `,
})
export class Turniri implements OnInit {
  protected readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly turniri = signal<TurnirUkratko[] | null>(null);
  protected readonly greska = signal('');
  protected readonly igre = NAZIV_IGRE;
  protected readonly status = STATUS_TURNIRA;
  protected naziv = '';
  protected igra: Igra = 'XOX';
  protected tip: TipTurnira = 'LIGA';

  async ngOnInit() {
    try {
      this.turniri.set(await this.api.turniri());
    } catch (greska) {
      this.greska.set(poruka(greska));
    }
  }

  protected async napravi() {
    try {
      const { id } = await this.api.napraviTurnir({ naziv: this.naziv.trim(), igra: this.igra, tip: this.tip });
      await this.router.navigate(['/turniri', id]);
    } catch (greska) {
      this.greska.set(poruka(greska));
    }
  }
}
