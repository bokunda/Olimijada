import { ishod, jeDozvoljen, naPotezu, odigraj, PRAZNA_TABLA, type Tabla, type Znak } from './xox.js';

export interface Igrac {
  /** Vraca polje 0-8. Baca GreskaBota kada bot ne odgovori ispravno. */
  potez(tabla: Tabla, ja: Znak): Promise<number>;
}

/** Krivica bota: gubi mec. Svaka druga greska je kvar platforme. */
export class GreskaBota extends Error {}

export interface OdigranPotez {
  znak: Znak;
  polje: number;
  ms: number;
}

export interface Rezultat {
  pobednik: Znak | null;
  razlog: string;
  potezi: OdigranPotez[];
}

export async function odigrajMec(igraci: Record<Znak, Igrac>): Promise<Rezultat> {
  let tabla = PRAZNA_TABLA;
  const potezi: OdigranPotez[] = [];

  while (ishod(tabla) === null) {
    const znak = naPotezu(tabla);
    const protivnik: Znak = znak === 'X' ? 'O' : 'X';
    const pocetak = performance.now();
    let polje: number;
    try {
      polje = await igraci[znak].potez(tabla, znak);
    } catch (greska) {
      if (greska instanceof GreskaBota) {
        return { pobednik: protivnik, razlog: `${znak}: ${greska.message}`, potezi };
      }
      throw greska;
    }
    if (!jeDozvoljen(tabla, polje)) {
      return { pobednik: protivnik, razlog: `${znak}: nedozvoljen potez (${polje})`, potezi };
    }
    tabla = odigraj(tabla, polje);
    potezi.push({ znak, polje, ms: Math.round(performance.now() - pocetak) });
  }

  const kraj = ishod(tabla);
  return kraj === 'NERESENO'
    ? { pobednik: null, razlog: 'Nerešeno', potezi }
    : { pobednik: kraj, razlog: 'Tri u nizu', potezi };
}
