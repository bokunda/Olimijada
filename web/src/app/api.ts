import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';

export type Znak = 'X' | 'O';
export type Jezik = 'JS' | 'PYTHON';

export interface Bot {
  id: number;
  naziv: string;
  jezik: Jezik;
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
  potezi: { znak: Znak; polje: number; ms: number }[];
  dnevnikX: string | null;
  dnevnikO: string | null;
}

export interface Pristup {
  username: string;
  lozinka: string;
  pozivnica?: string;
}

export const uToku = (mec: MecUkratko) => mec.status === 'CEKA' || mec.status === 'U_TOKU';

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
  readonly korisnik = signal<string | null | undefined>(undefined);

  async proveriSesiju(): Promise<boolean> {
    if (this.korisnik() === undefined) {
      try {
        this.korisnik.set((await this.cekaj(this.http.get<{ username: string }>('/api/auth/ja'))).username);
      } catch {
        this.korisnik.set(null);
      }
    }
    return !!this.korisnik();
  }

  async pristupi(podaci: Pristup) {
    const putanja = podaci.pozivnica === undefined ? 'prijava' : 'registracija';
    const { username } = await this.cekaj(this.http.post<{ username: string }>(`/api/auth/${putanja}`, podaci));
    this.korisnik.set(username);
  }

  async odjava() {
    await this.cekaj(this.http.post('/api/auth/odjava', {}));
    this.korisnik.set(null);
  }

  botovi = () => this.cekaj(this.http.get<Bot[]>('/api/botovi'));
  dodajBota = (bot: { naziv: string; jezik: Jezik; kod: string }) =>
    this.cekaj(this.http.post<{ id: number }>('/api/botovi', bot));
  obrisiBota = (id: number) => this.cekaj(this.http.delete(`/api/botovi/${id}`));

  mecevi = () => this.cekaj(this.http.get<MecUkratko[]>('/api/mecevi'));
  mec = (id: number) => this.cekaj(this.http.get<Mec>(`/api/mecevi/${id}`));
  zakazi = (botX: number, botO: number) =>
    this.cekaj(this.http.post<{ id: number }>('/api/mecevi', { botX, botO }));

  private cekaj = <T>(zahtev: Observable<T>) => firstValueFrom(zahtev);
}
