import { type Igra, ishod, naPotezu, odigraj, praznaTabla, type Tabla, type Znak } from './igra.js';

export interface Igrac {
  /** Vraca potez. Baca GreskaBota kada bot ne odgovori ispravno. */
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

export async function odigrajMec(igra: Igra, igraci: Record<Znak, Igrac>): Promise<Rezultat> {
  let tabla = praznaTabla(igra);
  const potezi: OdigranPotez[] = [];

  while (ishod(igra, tabla) === null) {
    const znak = naPotezu(tabla);
    const porazZbog = (razlog: string): Rezultat => ({
      pobednik: znak === 'X' ? 'O' : 'X',
      razlog: `${znak}: ${razlog}`,
      potezi,
    });
    const pocetak = performance.now();
    let potez: number;
    try {
      potez = await igraci[znak].potez(tabla, znak);
    } catch (greska) {
      if (greska instanceof GreskaBota) return porazZbog(greska.message);
      throw greska;
    }
    const odigran = odigraj(igra, tabla, potez);
    if (!odigran) return porazZbog(`nedozvoljen potez (${potez})`);
    tabla = odigran.tabla;
    potezi.push({ znak, polje: odigran.polje, ms: Math.round(performance.now() - pocetak) });
  }

  const kraj = ishod(igra, tabla);
  return kraj === 'NERESENO'
    ? { pobednik: null, razlog: 'Nerešeno', potezi }
    : { pobednik: kraj, razlog: `${igra.linije[0].length === 3 ? 'Tri' : 'Četiri'} u nizu`, potezi };
}
