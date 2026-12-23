export type Znak = 'X' | 'O';
export type Tabla = readonly (Znak | null)[];

/** X, O, NERESENO ili null dok igra traje. */
export type Ishod = Znak | 'NERESENO' | null;

/** Igra na tabli u kojoj igraci naizmenicno zauzimaju po jedno polje, a X pocinje. */
export interface Igra {
  kolona: number;
  redova: number;
  /** Polje koje potez zauzima, ili null ako potez nije dozvoljen. */
  polje(tabla: Tabla, potez: number): number | null;
  linije: number[][];
}

function linije(kolona: number, redova: number, duzina: number): number[][] {
  const sve: number[][] = [];
  for (let red = 0; red < redova; red++) {
    for (let kol = 0; kol < kolona; kol++) {
      for (const [dr, dk] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const krajRed = red + dr * (duzina - 1);
        const krajKol = kol + dk * (duzina - 1);
        if (krajRed >= redova || krajKol < 0 || krajKol >= kolona) continue;
        sve.push(Array.from({ length: duzina }, (_, i) => (red + dr * i) * kolona + kol + dk * i));
      }
    }
  }
  return sve;
}

export const IGRE = {
  XOX: {
    kolona: 3,
    redova: 3,
    linije: linije(3, 3, 3),
    polje: (tabla, potez) => (tabla[potez] === null ? potez : null),
  },
  CETIRI_U_NIZU: {
    kolona: 7,
    redova: 6,
    linije: linije(7, 6, 4),
    polje(tabla, potez) {
      if (!Number.isInteger(potez) || potez < 0 || potez > 6) return null;
      for (let polje = 35 + potez; polje >= 0; polje -= 7) if (tabla[polje] === null) return polje;
      return null;
    },
  },
} satisfies Record<string, Igra>;

export type ImeIgre = keyof typeof IGRE;

export const praznaTabla = (igra: Igra): Tabla => Array<Znak | null>(igra.kolona * igra.redova).fill(null);

export const naPotezu = (tabla: Tabla): Znak => (tabla.filter(Boolean).length % 2 === 0 ? 'X' : 'O');

export function ishod(igra: Igra, tabla: Tabla): Ishod {
  for (const linija of igra.linije) {
    const znak = tabla[linija[0]];
    if (znak && linija.every((polje) => tabla[polje] === znak)) return znak;
  }
  return tabla.every(Boolean) ? 'NERESENO' : null;
}

export function odigraj(igra: Igra, tabla: Tabla, potez: number): { tabla: Tabla; polje: number } | null {
  const polje = igra.polje(tabla, potez);
  if (polje === null || ishod(igra, tabla) !== null) return null;
  return { tabla: tabla.with(polje, naPotezu(tabla)), polje };
}
