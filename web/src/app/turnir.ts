import { Component, computed, inject, input, type OnDestroy, type OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, type Bot, type MecTurnira, NAZIV_IGRE, type ParKupa, poruka, type Turnir, uToku } from './api';
import { STATUS_TURNIRA } from './turniri';

const KOLA_KUPA = ['Finale', 'Polufinale', 'Četvrtfinale', 'Osmina finala'];

@Component({
  selector: 'app-turnir',
  imports: [FormsModule, RouterLink],
  template: `
    <p><a routerLink="/turniri">Svi turniri</a></p>
    @if (greska()) { <p class="greska" role="alert">{{ greska() }}</p> }
    @if (turnir(); as t) {
      <h1>{{ t.naziv }}</h1>
      <p class="razlog" aria-live="polite">
        {{ igre[t.igra] }}, {{ t.tip === 'LIGA' ? 'liga' : 'kup' }}. {{ status[t.status] }}@if (t.status === 'U_TOKU') {, odigrano {{ odigrano() }} od {{ t.mecevi.length }} zakazanih mečeva}.
        @if (pobednik(); as p) { <b>Pobednik je {{ p.naziv }} ({{ p.vlasnik }}).</b> }
      </p>

      @if (api.korisnik()?.admin) {
        <div class="kontrole">
          @if (t.status === 'PRIJAVE') {
            <button (click)="upravljaj('pokreni')" [disabled]="t.ucesnici.length < 2">Pokreni turnir</button>
          }
          @if (t.status === 'U_TOKU' && neodigrani()) {
            <button (click)="upravljaj('ponovi')">Ponovi neodigrane mečeve ({{ neodigrani() }})</button>
          }
          @if (t.status === 'PRIJAVE' || t.status === 'U_TOKU') {
            @if (otkazuje()) { <button class="tekst opasno" (click)="upravljaj('otkazi')">Potvrdi otkazivanje</button> }
            @else { <button class="tekst opasno" (click)="otkazuje.set(true)">Otkaži turnir</button> }
          }
        </div>
      }

      @if (t.tabela; as tabela) {
        <h2>Tabela</h2>
        <div class="klizi">
          <table>
            <thead>
              <tr>
                <th>#</th><th>Bot</th><th class="broj">Mečevi</th><th class="broj">Pobede</th>
                <th class="broj">Nerešeno</th><th class="broj">Porazi</th><th class="broj">Bodovi</th>
              </tr>
            </thead>
            <tbody>
              @for (r of tabela; track r.nosilac) {
                <tr [class.moj]="ucesnik(r.nosilac).moj">
                  <td>{{ $index + 1 }}</td>
                  <td>{{ ucesnik(r.nosilac).naziv }} <small>{{ ucesnik(r.nosilac).vlasnik }}</small></td>
                  <td class="broj">{{ r.odigrano }}</td><td class="broj">{{ r.pobede }}</td>
                  <td class="broj">{{ r.nereseno }}</td><td class="broj">{{ r.porazi }}</td>
                  <td class="broj"><b>{{ r.bodovi }}</b></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (t.kola; as kola) {
        <div class="klizi" tabindex="0" role="region" aria-label="Kostur kupa">
          <div class="kostur">
            @for (parovi of kola; track $index) {
              <section>
                <h2>{{ nazivKola($index, kola.length) }}</h2>
                <div class="parovi">
                  @for (p of parovi; track p.par) {
                    <div class="par">
                      <div [class.prosao]="p.pobednik && p.pobednik === p.a"><span>{{ naziv(p.a) }}</span><b>{{ poeni(p, p.poeniA) }}</b></div>
                      <div [class.prosao]="p.pobednik && p.pobednik === p.b"><span>{{ naziv(p.b) }}</span><b>{{ poeni(p, p.poeniB) }}</b></div>
                      <small>
                        @for (m of meceviPara(p); track m.id) { <a [routerLink]="['/mec', m.id]">Meč {{ $index + 1 }}</a> }
                      </small>
                    </div>
                  }
                </div>
              </section>
            }
          </div>
        </div>
        <p><small>Svaki par igra dva meča uz zamenu strana. Ako je izjednačeno, prolazi bot sa boljim rejtingom na početku turnira.</small></p>
      }

      @if (t.tip === 'LIGA' && t.mecevi.length) {
        <h2>Mečevi</h2>
        <ul class="mecevi">
          @for (m of t.mecevi; track m.id) {
            <li>
              <a [routerLink]="['/mec', m.id]">
                <span class="ime" [class.pobednik]="m.pobednik === 'X'"><b class="x">X</b> {{ nazivBota(m.botXId) }}</span>
                <span class="ime" [class.pobednik]="m.pobednik === 'O'"><b class="o">O</b> {{ nazivBota(m.botOId) }}</span>
                <span class="ishod">{{ ishod(m) }}</span>
              </a>
            </li>
          }
        </ul>
      }

      @if (t.status === 'PRIJAVE') {
        <h2>Prijavljeni botovi ({{ t.ucesnici.length }} od 16)</h2>
        <ul class="botovi">
          @for (u of t.ucesnici; track u.botId) {
            <li>
              <span>{{ u.naziv }} <small>{{ u.vlasnik }}, ELO {{ u.elo }}</small></span>
              @if (u.moj || api.korisnik()?.admin) {
                <button class="tekst" (click)="odjavi(u.botId)" [attr.aria-label]="'Odjavi ' + u.naziv">Odjavi</button>
              }
            </li>
          } @empty { <li><p>Još niko nije prijavljen.</p></li> }
        </ul>
        @if (mogu().length) {
          <form class="prijava" (ngSubmit)="prijavi()">
            <label for="bot">Prijavi bota</label>
            <select id="bot" name="bot" [(ngModel)]="bot">
              @for (b of mogu(); track b.id) { <option [ngValue]="b.id">{{ b.naziv }} ({{ b.vlasnik }})</option> }
            </select>
            <button [disabled]="!bot">Prijavi</button>
          </form>
        } @else if (!t.ucesnici.some(jeMoj)) {
          <p>Nemaš bota za ovu igru. <a routerLink="/" [queryParams]="{ igra: t.igra }">Dodaj ga u areni.</a></p>
        }
      }
    }
  `,
})
export class TurnirStrana implements OnInit, OnDestroy {
  readonly id = input.required<string>();

  protected readonly api = inject(Api);
  private tajmer?: ReturnType<typeof setTimeout>;
  private ugasena = false;

  protected readonly turnir = signal<Turnir | null>(null);
  private readonly botovi = signal<Bot[]>([]);
  protected readonly greska = signal('');
  protected readonly otkazuje = signal(false);
  protected bot?: number;
  protected readonly igre = NAZIV_IGRE;
  protected readonly status = STATUS_TURNIRA;
  protected readonly jeMoj = (u: { moj: boolean }) => u.moj;

  protected readonly odigrano = computed(() => this.turnir()!.mecevi.filter((m) => m.status === 'ZAVRSEN').length);
  protected readonly neodigrani = computed(() => this.turnir()!.mecevi.filter((m) => m.status === 'GRESKA').length);
  protected readonly pobednik = computed(() => {
    const t = this.turnir()!;
    return t.ucesnici.find((u) => u.botId === t.pobednikId);
  });

  /** Jedan bot po korisniku; administrator može da doda i ugrađene botove. */
  protected readonly mogu = computed(() => {
    const t = this.turnir()!;
    const vecPrijavljen = t.ucesnici.some(this.jeMoj);
    return this.botovi().filter(
      (b) =>
        b.igra === t.igra &&
        !t.ucesnici.some((u) => u.botId === b.id) &&
        (b.moj ? !vecPrijavljen : this.api.korisnik()?.admin && b.vlasnik === 'olimijada'),
    );
  });

  ngOnInit() {
    return this.pokusaj(async () => this.botovi.set(await this.api.botovi()));
  }

  ngOnDestroy() {
    this.ugasena = true;
    clearTimeout(this.tajmer);
  }

  protected ucesnik = (nosilac: number) => this.turnir()!.ucesnici.find((u) => u.nosilac === nosilac)!;
  protected nazivBota = (id: number) => this.turnir()!.ucesnici.find((u) => u.botId === id)!.naziv;
  protected nazivKola = (kolo: number, ukupno: number) => KOLA_KUPA[ukupno - 1 - kolo];

  protected naziv(nosilac?: number | null) {
    if (nosilac === null) return 'Slobodan prolaz';
    return nosilac === undefined ? 'Čeka se' : this.ucesnik(nosilac).naziv;
  }

  protected meceviPara(p: ParKupa) {
    return this.turnir()!.mecevi.filter((m) => m.kolo === p.kolo && m.par === p.par);
  }

  protected poeni(p: ParKupa, poeni: number) {
    return this.meceviPara(p).some((m) => m.status === 'ZAVRSEN') ? String(poeni).replace('.', ',') : '';
  }

  protected ishod(m: MecTurnira) {
    if (uToku(m)) return m.status === 'CEKA' ? 'Čeka na red' : 'Igra se';
    if (m.status === 'GRESKA') return 'Nije odigran';
    return m.pobednik ? `Pobeda ${m.pobednik}` : 'Nerešeno';
  }

  protected prijavi() {
    return this.pokusaj(() => this.api.prijaviBota(Number(this.id()), this.bot!));
  }

  protected odjavi(botId: number) {
    return this.pokusaj(() => this.api.odjaviBota(Number(this.id()), botId));
  }

  protected upravljaj(radnja: 'pokreni' | 'otkazi' | 'ponovi') {
    this.otkazuje.set(false);
    return this.pokusaj(() => this.api.upravljaj(Number(this.id()), radnja));
  }

  private async pokusaj(radnja: () => Promise<unknown>) {
    try {
      await radnja();
      await this.osvezi();
      this.greska.set('');
    } catch (greska) {
      this.greska.set(poruka(greska));
    }
  }

  private async osvezi() {
    clearTimeout(this.tajmer);
    const turnir = await this.api.turnir(Number(this.id()));
    if (this.ugasena) return;
    this.turnir.set(turnir);
    if (!this.mogu().some((b) => b.id === this.bot)) this.bot = this.mogu()[0]?.id;
    if (turnir.status === 'U_TOKU') this.zakaziOsvezavanje();
  }

  private zakaziOsvezavanje() {
    clearTimeout(this.tajmer);
    this.tajmer = setTimeout(async () => {
      try {
        await this.osvezi();
        this.greska.set('');
      } catch (greska) {
        this.greska.set(poruka(greska));
        // Kratak prekid veze ne sme da zaustavi praćenje turnira.
        if (!this.ugasena) this.zakaziOsvezavanje();
      }
    }, 2000);
  }
}
