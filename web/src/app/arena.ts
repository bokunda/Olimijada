import { Component, computed, effect, inject, input, type OnDestroy, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, type Bot, igraIzAdrese, type Jezik, type MecUkratko, poruka, uToku } from './api';
import { IzborIgre } from './izbor-igre';

const JEZICI: Record<string, Jezik> = { js: 'JS', py: 'PYTHON' };

@Component({
  selector: 'app-arena',
  imports: [FormsModule, RouterLink, IzborIgre],
  template: `
    <h1>Arena</h1>
    <app-izbor-igre [igra]="igra()" />
    @if (greska()) { <p class="greska" role="alert">{{ greska() }}</p> }

    <div class="kolone">
      <section>
        <h2>Novi meč</h2>
        <form class="mec" (ngSubmit)="zakazi()">
          <div>
            <label for="botX" class="x">X igra prvi</label>
            <select id="botX" name="botX" [(ngModel)]="botX">
              @for (bot of botovi(); track bot.id) { <option [ngValue]="bot.id">{{ bot.naziv }} ({{ bot.vlasnik }})</option> }
            </select>
          </div>
          <div>
            <label for="botO" class="o">O igra drugi</label>
            <select id="botO" name="botO" [(ngModel)]="botO">
              @for (bot of botovi(); track bot.id) { <option [ngValue]="bot.id">{{ bot.naziv }} ({{ bot.vlasnik }})</option> }
            </select>
          </div>
          <button [disabled]="!moji().length || radi()">Odigraj meč</button>
        </form>
        @if (ucitano() && !moji().length) { <p>Dodaj bota za ovu igru da bi mogao da igraš.</p> }

        <h2>Poslednji mečevi</h2>
        @if (mecevi().length) {
          <ul class="mecevi">
            @for (mec of mecevi(); track mec.id) {
              <li>
                <a [routerLink]="['/mec', mec.id]">
                  <span class="ime" [class.pobednik]="mec.pobednik === 'X'"><b class="x">X</b> {{ mec.botX.naziv }}</span>
                  <span class="ime" [class.pobednik]="mec.pobednik === 'O'"><b class="o">O</b> {{ mec.botO.naziv }}</span>
                  <span class="ishod">{{ ishod(mec) }}</span>
                </a>
              </li>
            }
          </ul>
        } @else if (ucitano()) { <p>Još nema odigranih mečeva.</p> }
      </section>

      <section>
        <h2>Moji botovi</h2>
        <ul class="botovi">
          @for (bot of moji(); track bot.id) {
            <li>
              <span>{{ bot.naziv }} <small>{{ bot.jezik === 'JS' ? 'JavaScript' : 'Python' }}, ELO {{ bot.elo }}</small></span>
              @if (zaBrisanje() === bot.id) {
                <button class="tekst opasno" (click)="obrisi(bot)">Potvrdi brisanje</button>
              } @else {
                <button class="tekst" (click)="zaBrisanje.set(bot.id)" [attr.aria-label]="'Obriši ' + bot.naziv">Obriši</button>
              }
            </li>
          }
        </ul>

        <form (ngSubmit)="dodaj()">
          <label for="fajl">Fajl bota (.js ili .py)</label>
          <input id="fajl" type="file" accept=".js,.py" (change)="izaberi($event)" />
          <label for="naziv">Naziv</label>
          <input id="naziv" name="naziv" maxlength="30" [(ngModel)]="naziv" />
          <button [disabled]="!kod() || radi()">Dodaj bota</button>
        </form>

        <details>
          <summary>Kako bot igra</summary>
          <p>Za svaki potez bot dobija jedan red JSON-a na standardni ulaz i ispisuje
            {{ igra() === 'XOX' ? 'broj polja od 0 do 8' : 'broj kolone od 0 do 6' }}.</p>
          <pre>{{ ulaz() }}</pre>
          <pre>{{ primer() }}</pre>
          <p>Tabla ima {{ igra() === 'XOX' ? '9 polja' : '42 polja (6 redova po 7)' }}, s leva na desno,
            odozgo nadole. Za potez ima 1 sekundu, a za prvi 8. Nema pristup
            internetu ni disku. Poruke za sebe piši na <code>stderr</code>, videćeš ih uz meč.</p>
        </details>
      </section>
    </div>
  `,
})
export class Arena implements OnDestroy {
  readonly igra = input('XOX', { transform: igraIzAdrese });

  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private tajmer?: ReturnType<typeof setTimeout>;
  private ugasena = false;

  private readonly sviBotovi = signal<Bot[]>([]);
  protected readonly botovi = computed(() => this.sviBotovi().filter((b) => b.igra === this.igra()));
  protected readonly mecevi = signal<MecUkratko[]>([]);
  protected readonly moji = computed(() => this.botovi().filter((b) => b.moj));
  protected readonly ucitano = signal(false);
  protected readonly radi = signal(false);
  protected readonly greska = signal('');
  protected readonly kod = signal('');
  protected readonly zaBrisanje = signal<number | null>(null);
  protected botX?: number;
  protected botO?: number;
  protected naziv = '';
  private jezik?: Jezik;

  protected readonly ulaz = computed(() => {
    const tabla = this.igra() === 'XOX' ? '["X", null, "O", ...]' : '[null, null, ..., "X", "O"]';
    return `{"igra": "${this.igra()}", "tabla": ${tabla}, "ja": "X"}`;
  });
  protected readonly primer = computed(() => `import json, sys

for red in sys.stdin:
    tabla = json.loads(red)["tabla"]
    print(tabla.index(None), flush=True)`);

  constructor() {
    effect(() => {
      this.igra();
      untracked(async () => {
        this.ucitano.set(false);
        this.mecevi.set([]);
        await this.pokusaj(() => this.osvezi());
        this.ucitano.set(true);
      });
    });
  }

  ngOnDestroy() {
    this.ugasena = true;
    clearTimeout(this.tajmer);
  }

  protected ishod(mec: MecUkratko) {
    if (uToku(mec)) return mec.status === 'CEKA' ? 'Čeka na red' : 'Igra se';
    if (mec.status === 'GRESKA') return 'Nije odigran';
    return mec.pobednik ? `Pobeda ${mec.pobednik}` : 'Nerešeno';
  }

  protected async izaberi(dogadjaj: Event) {
    const fajl = (dogadjaj.target as HTMLInputElement).files?.[0];
    this.kod.set('');
    if (!fajl) return;
    this.jezik = JEZICI[fajl.name.split('.').pop()!.toLowerCase()];
    if (!this.jezik) return this.greska.set('Podržani su samo .js i .py fajlovi.');
    if (fajl.size > 50_000) return this.greska.set('Bot može imati najviše 50 KB.');
    this.greska.set('');
    this.naziv ||= fajl.name.replace(/\.\w+$/, '').slice(0, 30);
    this.kod.set(await fajl.text());
  }

  protected dodaj() {
    return this.pokusaj(async () => {
      const { id } = await this.api.dodajBota({ naziv: this.naziv.trim(), igra: this.igra(), jezik: this.jezik!, kod: this.kod() });
      this.naziv = '';
      this.kod.set('');
      (document.getElementById('fajl') as HTMLInputElement).value = '';
      this.botX = id;
      await this.osvezi();
    });
  }

  protected obrisi(bot: Bot) {
    return this.pokusaj(async () => {
      await this.api.obrisiBota(bot.id);
      this.zaBrisanje.set(null);
      await this.osvezi();
    });
  }

  protected zakazi() {
    return this.pokusaj(async () => {
      const { id } = await this.api.zakazi(this.botX!, this.botO!);
      await this.router.navigate(['/mec', id]);
    });
  }

  private async osvezi() {
    const igra = this.igra();
    const [svi, mecevi] = await Promise.all([this.api.botovi(), this.api.mecevi(igra)]);
    if (igra !== this.igra()) return;
    this.sviBotovi.set(svi);
    const botovi = this.botovi();
    this.mecevi.set(mecevi);
    const postoji = (id?: number) => botovi.some((b) => b.id === id);
    if (!postoji(this.botX)) this.botX = (this.moji()[0] ?? botovi[0])?.id;
    if (!postoji(this.botO)) this.botO = botovi.find((b) => !b.moj)?.id ?? botovi[0]?.id;

    clearTimeout(this.tajmer);
    if (!this.ugasena && mecevi.some(uToku)) {
      this.tajmer = setTimeout(() => this.pokusaj(() => this.osvezi()), 2000);
    }
  }

  private async pokusaj(radnja: () => Promise<void>) {
    this.radi.set(true);
    try {
      await radnja();
      this.greska.set('');
    } catch (greska) {
      this.greska.set(poruka(greska));
    } finally {
      this.radi.set(false);
    }
  }
}
