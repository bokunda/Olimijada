const K = 32;

/** Points X gains and O loses. Score: 1 X wins, 0.5 draw, 0 O wins. */
export function eloChange(eloX: number, eloO: number, score: 0 | 0.5 | 1): number {
  const expected = 1 / (1 + 10 ** ((eloO - eloX) / 400));
  return Math.round(K * (score - expected));
}
