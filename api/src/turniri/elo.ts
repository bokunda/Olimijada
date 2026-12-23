export const POCETNI_ELO = 1000;
const K = 32;

/** Koliko poena dobija X, a gubi O. Rezultat: 1 pobeda X, 0.5 nereseno, 0 pobeda O. */
export function promenaElo(eloX: number, eloO: number, rezultat: 0 | 0.5 | 1): number {
  const ocekivano = 1 / (1 + 10 ** ((eloO - eloX) / 400));
  return Math.round(K * (rezultat - ocekivano));
}
