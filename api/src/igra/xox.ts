export type Znak = 'X' | 'O';
export type Tabla = readonly (Znak | null)[];

/** X, O, NERESENO ili null dok igra traje. */
export type Ishod = Znak | 'NERESENO' | null;

const LINIJE = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export const PRAZNA_TABLA: Tabla = Array<Znak | null>(9).fill(null);

export function naPotezu(tabla: Tabla): Znak {
  return tabla.filter(Boolean).length % 2 === 0 ? 'X' : 'O';
}

export function ishod(tabla: Tabla): Ishod {
  for (const [a, b, c] of LINIJE) {
    const znak = tabla[a];
    if (znak && znak === tabla[b] && znak === tabla[c]) return znak;
  }
  return tabla.every(Boolean) ? 'NERESENO' : null;
}

export function jeDozvoljen(tabla: Tabla, polje: number): boolean {
  return Number.isInteger(polje) && polje >= 0 && polje < 9 && tabla[polje] === null && ishod(tabla) === null;
}

export function odigraj(tabla: Tabla, polje: number): Tabla {
  if (!jeDozvoljen(tabla, polje)) throw new Error(`Nedozvoljen potez: ${polje}`);
  const nova = [...tabla];
  nova[polje] = naPotezu(tabla);
  return nova;
}
