import { Component, computed, inject, input, type OnDestroy, type OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, type Mec, poruka, uToku } from './api';
import { Tabla } from './tabla';

@Component({
  selector: 'app-mec',
  imports: [RouterLink, Tabla],
  template: `
    <p>
      @if (mec()?.turnir; as t) { <a [routerLink]="['/turniri', t.id]">Nazad na turnir {{ t.naziv }}</a> }
      @else { <a routerLink="/" [queryParams]="{ igra: mec()?.igra }">Nazad u arenu</a> }
    </p>
    @if (greska()) { <p class="greska" role="alert">{{ greska() }}</p> }
    @if (mec(); as m) {
      <h1>{{ naslov() }}</h1>
      <p class="razlog" aria-live="polite">{{ opis() }}</p>

      <div class="replay">
        <div>
          <app-tabla [igra]="m.igra" [potezi]="prikazani()" />
          @if (m.potezi.length) {
            <div class="kontrole">
              <button (click)="idi(korak() - 1)" [disabled]="korak() === 0">Nazad</button>
              <button (click)="pusti()">{{ svira() ? 'Pauza' : 'Pusti' }}</button>
              <button (click)="idi(korak() + 1)" [disabled]="korak() === m.potezi.length">Napred</button>
              <input type="range" min="0" [max]="m.potezi.length" [value]="korak()"
                (input)="idi(+$any($event.target).value)" aria-label="Potez" />
            </div>
          }
        </div>

        <div>
          <p class="igraci">
            <span><b class="x">X</b> {{ m.botX.naziv }} <small>{{ m.botX.vlasnik }}{{ elo(1) }}</small></span>
            <span><b class="o">O</b> {{ m.botO.naziv }} <small>{{ m.botO.vlasnik }}{{ elo(-1) }}</small></span>
          </p>
          @if (m.potezi.length) {
            <h2>Potezi</h2>
            <ol class="potezi">
              @for (p of m.potezi; track $index) {
                <li [class.sada]="korak() === $index + 1">
                  <button class="tekst" (click)="idi($index + 1)">
                    <b [class.x]="p.znak === 'X'" [class.o]="p.znak === 'O'">{{ p.znak }}</b>
                    {{ m.igra === 'XOX' ? 'polje ' + p.polje : 'kolona ' + (p.polje % 7) }} <small>{{ p.ms }} ms</small>
                  </button>
                </li>
              }
            </ol>
          }
          @for (d of dnevnici(); track d.znak) {
            <h2>Dnevnik bota {{ d.znak }}</h2>
            <pre>{{ d.tekst }}</pre>
          }
        </div>
      </div>
    }
  `,
})
export class MecStrana implements OnInit, OnDestroy {
  readonly id = input.required<string>();

  private readonly api = inject(Api);
  private tajmer?: ReturnType<typeof setTimeout>;
  private ugasena = false;

  protected readonly mec = signal<Mec | null>(null);
  protected readonly greska = signal('');
  protected readonly korak = signal(0);
  protected readonly svira = signal(false);
  protected readonly prikazani = computed(() => this.mec()?.potezi.slice(0, this.korak()) ?? []);
  private readonly naKraju = computed(() => this.korak() === this.mec()?.potezi.length);

  protected readonly naslov = computed(() => {
    const m = this.mec()!;
    if (uToku(m)) return 'Meč se igra';
    if (m.status === 'GRESKA') return 'Meč nije odigran';
    // Ishod se otkriva tek na kraju replay-a.
    if (!this.naKraju()) return `${m.botX.naziv} protiv ${m.botO.naziv}`;
    if (!m.pobednik) return 'Nerešeno';
    return `Pobednik je ${m.pobednik === 'X' ? m.botX.naziv : m.botO.naziv}`;
  });

  protected readonly opis = computed(() => {
    const m = this.mec()!;
    if (uToku(m)) return 'Botovi se pokreću, obično traje nekoliko sekundi.';
    if (m.status === 'GRESKA') return m.razlog;
    return this.naKraju() ? m.razlog : `Potez ${this.korak()} od ${m.potezi.length}`;
  });

  protected readonly dnevnici = computed(() => {
    const m = this.mec();
    return [{ znak: 'X', tekst: m?.dnevnikX }, { znak: 'O', tekst: m?.dnevnikO }].filter((d) => d.tekst);
  });

  ngOnInit() {
    return this.ucitaj();
  }

  ngOnDestroy() {
    this.ugasena = true;
    clearTimeout(this.tajmer);
  }

  /** Promena rejtinga odaje ishod, pa se prikazuje tek na kraju replay-a. */
  protected elo(smer: 1 | -1) {
    const promena = this.mec()?.eloPromena;
    if (promena == null || !this.naKraju()) return '';
    const n = promena * smer;
    return `, ELO ${n > 0 ? '+' : ''}${n}`;
  }

  protected idi(korak: number) {
    this.svira.set(false);
    clearTimeout(this.tajmer);
    this.korak.set(korak);
  }

  protected pusti() {
    if (this.svira()) return this.idi(this.korak());
    if (this.naKraju()) this.korak.set(0);
    this.svira.set(true);
    this.sledeci();
  }

  private sledeci() {
    this.tajmer = setTimeout(() => {
      this.korak.update((k) => k + 1);
      if (this.naKraju()) this.svira.set(false);
      else this.sledeci();
    }, 700);
  }

  private async ucitaj() {
    try {
      const mec = await this.api.mec(Number(this.id()));
      if (this.ugasena) return;
      this.greska.set('');
      this.mec.set(mec);
      if (uToku(mec)) this.tajmer = setTimeout(() => this.ucitaj(), 1000);
      else if (mec.potezi.length) this.pusti();
    } catch (greska) {
      this.greska.set(poruka(greska));
    }
  }
}
