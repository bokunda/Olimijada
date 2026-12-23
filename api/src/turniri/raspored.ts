import type { Znak } from '../igra/igra.js';

/**
 * Raspored radi sa rednim brojevima nosilaca (1 = najbolji ELO na pocetku turnira).
 * Sve se izvodi iz odigranih meceva, pa nema posebnog stanja koje moze da se raziđe sa njima.
 */
export interface Dvoboj {
  kolo: number;
  par: number;
  x: number;
  o: number;
}

export interface OdigranDvoboj extends Dvoboj {
  zavrsen: boolean;
  pobednik: Znak | null;
}

/** Dvokruzni sistem: svako sa svakim dvaput, uz zamenu strana. */
export function liga(broj: number): Dvoboj[] {
  const krug: (number | null)[] = Array.from({ length: broj }, (_, i) => i + 1);
  if (broj % 2) krug.push(null);
  const kola = krug.length - 1;
  const dvoboji: Dvoboj[] = [];
  for (let kolo = 1; kolo <= kola; kolo++) {
    for (let par = 0; par < krug.length / 2; par++) {
      const [a, b] = [krug[par], krug[krug.length - 1 - par]];
      if (a === null || b === null) continue;
      const [x, o] = kolo % 2 ? [a, b] : [b, a];
      dvoboji.push({ kolo, par, x, o }, { kolo: kolo + kola, par, x: o, o: x });
    }
    krug.splice(1, 0, krug.pop()!);
  }
  return dvoboji.sort((a, b) => a.kolo - b.kolo || a.par - b.par);
}

export interface RedTabele {
  nosilac: number;
  odigrano: number;
  pobede: number;
  nereseno: number;
  porazi: number;
  bodovi: number;
}

/** Pobeda 3, nereseno 1. Kod istih bodova odlucuju pobede, pa bolji nosilac. */
export function tabela(broj: number, mecevi: OdigranDvoboj[]): RedTabele[] {
  const redovi = Array.from({ length: broj }, (_, i) => ({
    nosilac: i + 1, odigrano: 0, pobede: 0, nereseno: 0, porazi: 0, bodovi: 0,
  }));
  for (const { x, o, zavrsen, pobednik } of mecevi) {
    if (!zavrsen) continue;
    for (const [nosilac, znak] of [[x, 'X'], [o, 'O']] as const) {
      const red = redovi[nosilac - 1];
      red.odigrano++;
      if (pobednik === null) red.nereseno++;
      else if (pobednik === znak) red.pobede++;
      else red.porazi++;
      red.bodovi = red.pobede * 3 + red.nereseno;
    }
  }
  return redovi.sort((a, b) => b.bodovi - a.bodovi || b.pobede - a.pobede || a.nosilac - b.nosilac);
}

/** undefined: jos se ne zna. null: slobodno mesto, protivnik prolazi dalje. */
type Ucesnik = number | null | undefined;

export interface Par {
  kolo: number;
  par: number;
  a: Ucesnik;
  b: Ucesnik;
  poeniA: number;
  poeniB: number;
  pobednik: Ucesnik;
}

/** Redosled u kostru u kom se najbolji nosioci srecu sto kasnije. */
function mesta(velicina: number): number[] {
  let red = [1];
  while (red.length < velicina) {
    const zbir = red.length * 2 + 1;
    red = red.flatMap((n) => [n, zbir - n]);
  }
  return red;
}

/** Svaki par igra dva meca uz zamenu strana. Kod izjednacenja prolazi bolji nosilac. */
export function kup(broj: number, mecevi: OdigranDvoboj[]): Par[][] {
  const velicina = 2 ** Math.ceil(Math.log2(broj));
  let ucesnici: Ucesnik[] = mesta(velicina).map((n) => (n <= broj ? n : null));
  const kola: Par[][] = [];

  for (let kolo = 1; ucesnici.length > 1; kolo++) {
    const parovi: Par[] = [];
    for (let par = 0; par < ucesnici.length / 2; par++) {
      const [a, b] = [ucesnici[par * 2], ucesnici[par * 2 + 1]];
      const odigrani = mecevi.filter((m) => m.kolo === kolo && m.par === par && m.zavrsen);
      const poeni = (n: Ucesnik) =>
        odigrani.reduce((zbir, m) => {
          if (m.pobednik === null) return zbir + 0.5;
          return zbir + ((m.pobednik === 'X' ? m.x : m.o) === n ? 1 : 0);
        }, 0);
      const [poeniA, poeniB] = [poeni(a), poeni(b)];

      let pobednik: Ucesnik;
      if (a === null) pobednik = b;
      else if (b === null) pobednik = a;
      else if (a !== undefined && b !== undefined && odigrani.length === 2) {
        pobednik = poeniA === poeniB ? Math.min(a, b) : poeniA > poeniB ? a : b;
      }
      parovi.push({ kolo, par, a, b, poeniA, poeniB, pobednik });
    }
    kola.push(parovi);
    ucesnici = parovi.map((p) => p.pobednik);
  }
  return kola;
}

export function dvobojiPara({ kolo, par, a, b }: Par): Dvoboj[] {
  return a && b ? [{ kolo, par, x: a, o: b }, { kolo, par, x: b, o: a }] : [];
}
