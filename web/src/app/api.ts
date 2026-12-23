import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';

export type Znak = 'X' | 'O';
export type Igra = 'XOX' | 'CETIRI_U_NIZU';
export type Jezik = 'JS' | 'PYTHON';

export const NAZIV_IGRE: Record<Igra, string> = { XOX: 'Iks-oks', CETIRI_U_NIZU: 'Četiri u nizu' };

/** Igra iz adrese (?igra=...). */
export const igraIzAdrese = (vrednost?: string): Igra => (vrednost === 'CETIRI_U_NIZU' ? vrednost : 'XOX');

export interface Korisnik {
  username: string;
  admin: boolean;
}

export interface Bot {
  id: number;
  naziv: string;
  igra: Igra;
  jezik: Jezik;
  elo: number;
  vlasnik: string;
  moj: boolean;
}

export interface BotUMecu {
  id: number;
  naziv: string;
  vlasnik: string;
}

export interface MecUkratko {
  id: number;
  status: 'CEKA' | 'U_TOKU' | 'ZAVRSEN' | 'GRESKA';
  pobednik: Znak | null;
  razlog: string | null;
  kreiran: string;
  botX: BotUMecu;
  botO: BotUMecu;
}

export interface Mec extends MecUkratko {
  igra: Igra;
  turnir: { id: number; naziv: string } | null;
  eloPromena: number | null;
  potezi: { znak: Znak; polje: number; ms: number }[];
  dnevnikX: string | null;
  dnevnikO: string | null;
}

export interface RedRanga extends Omit<Bot, 'igra' | 'jezik'> {
  pobede: number;
  nereseno: number;
  porazi: number;
}

export type TipTurnira = 'LIGA' | 'KUP';

export interface TurnirUkratko {
  id: number;
  naziv: string;
  igra: Igra;
  tip: TipTurnira;
  status: 'PRIJAVE' | 'U_TOKU' | 'ZAVRSEN' | 'OTKAZAN';
  prijava: number;
}

export interface MecTurnira {
  id: number;
  kolo: number;
  par: number;
  status: MecUkratko['status'];
  pobednik: Znak | null;
  botXId: number;
  botOId: number;
}

/** a, b i pobednik su redni brojevi nosilaca: null je slobodno mesto, a bez vrednosti se još ne zna. */
export interface ParKupa {
  kolo: number;
  par: number;
  a?: number | null;
  b?: number | null;
  poeniA: number;
  poeniB: number;
  pobednik?: number | null;
}

export interface Turnir extends Omit<TurnirUkratko, 'prijava'> {
  pobednikId: number | null;
  ucesnici: { botId: number; nosilac: number | null; naziv: string; elo: number; vlasnik: string; moj: boolean }[];
  mecevi: MecTurnira[];
  tabela:
    | { nosilac: number; odigrano: number; pobede: number; nereseno: number; porazi: number; bodovi: number }[]
    | null;
  kola: ParKupa[][] | null;
}

export interface KorisnikZaAdmina extends Korisnik {
  id: number;
  banovan: boolean;
  botova: number;
}

export interface Pristup {
  username: string;
  lozinka: string;
  pozivnica?: string;
}

export const uToku = (mec: Pick<MecUkratko, 'status'>) => mec.status === 'CEKA' || mec.status === 'U_TOKU';

export function poruka(greska: unknown): string {
  if (greska instanceof HttpErrorResponse) {
    if (greska.status === 429) return 'Previše pokušaja. Sačekaj minut.';
    const tekst = greska.error?.message;
    if (greska.status < 500 && tekst) return Array.isArray(tekst) ? tekst[0] : tekst;
  }
  return 'Server ne odgovara. Pokušaj ponovo.';
}

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  /** undefined dok ne proverimo sesiju, null kad niko nije prijavljen. */
  readonly korisnik = signal<Korisnik | null | undefined>(undefined);

  async proveriSesiju(): Promise<boolean> {
    if (this.korisnik() === undefined) {
      try {
        this.korisnik.set(await this.cekaj(this.http.get<Korisnik>('/api/auth/ja')));
      } catch {
        this.korisnik.set(null);
      }
    }
    return !!this.korisnik();
  }

  async pristupi(podaci: Pristup) {
    const putanja = podaci.pozivnica === undefined ? 'prijava' : 'registracija';
    this.korisnik.set(await this.cekaj(this.http.post<Korisnik>(`/api/auth/${putanja}`, podaci)));
  }

  async odjava() {
    await this.cekaj(this.http.post('/api/auth/odjava', {}));
    this.korisnik.set(null);
  }

  botovi = () => this.cekaj(this.http.get<Bot[]>('/api/botovi'));
  dodajBota = (bot: { naziv: string; igra: Igra; jezik: Jezik; kod: string }) =>
    this.cekaj(this.http.post<{ id: number }>('/api/botovi', bot));
  obrisiBota = (id: number) => this.cekaj(this.http.delete(`/api/botovi/${id}`));

  mecevi = (igra: Igra) => this.cekaj(this.http.get<MecUkratko[]>('/api/mecevi', { params: { igra } }));
  mec = (id: number) => this.cekaj(this.http.get<Mec>(`/api/mecevi/${id}`));
  zakazi = (botX: number, botO: number) =>
    this.cekaj(this.http.post<{ id: number }>('/api/mecevi', { botX, botO }));

  rang = (igra: Igra) => this.cekaj(this.http.get<RedRanga[]>('/api/rang', { params: { igra } }));

  turniri = () => this.cekaj(this.http.get<TurnirUkratko[]>('/api/turniri'));
  turnir = (id: number) => this.cekaj(this.http.get<Turnir>(`/api/turniri/${id}`));
  prijaviBota = (id: number, botId: number) => this.cekaj(this.http.post(`/api/turniri/${id}/prijave`, { botId }));
  odjaviBota = (id: number, botId: number) => this.cekaj(this.http.delete(`/api/turniri/${id}/prijave/${botId}`));

  // Samo za administratore
  napraviTurnir = (turnir: { naziv: string; igra: Igra; tip: TipTurnira }) =>
    this.cekaj(this.http.post<{ id: number }>('/api/turniri', turnir));
  upravljaj = (id: number, radnja: 'pokreni' | 'otkazi' | 'ponovi') =>
    this.cekaj(this.http.post(`/api/turniri/${id}/${radnja}`, {}));
  korisnici = () => this.cekaj(this.http.get<KorisnikZaAdmina[]>('/api/admin/korisnici'));
  blokada = (id: number, banovan: boolean) =>
    this.cekaj(this.http.post(`/api/admin/korisnici/${id}/blokada`, { banovan }));

  private cekaj = <T>(zahtev: Observable<T>) => firstValueFrom(zahtev);
}
