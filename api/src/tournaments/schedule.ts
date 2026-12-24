import type { Mark } from '../game/game.js';

/**
 * The schedule works with seeds (1 = highest rating when the tournament starts).
 * Everything is derived from the played matches, so there is no separate state that could disagree with them.
 */
export interface Pairing {
  round: number;
  pairing: number;
  x: number;
  o: number;
}

export interface ScheduledMatch extends Pairing {
  finished: boolean;
  winner: Mark | null;
}

/** Double round robin: everyone plays everyone twice, swapping sides. */
export function leaguePairings(size: number): Pairing[] {
  const circle: (number | null)[] = Array.from({ length: size }, (_, i) => i + 1);
  if (size % 2) circle.push(null);
  const rounds = circle.length - 1;
  const all: Pairing[] = [];
  for (let round = 1; round <= rounds; round++) {
    for (let pairing = 0; pairing < circle.length / 2; pairing++) {
      const [a, b] = [circle[pairing], circle[circle.length - 1 - pairing]];
      if (a === null || b === null) continue;
      const [x, o] = round % 2 ? [a, b] : [b, a];
      all.push({ round, pairing, x, o }, { round: round + rounds, pairing, x: o, o: x });
    }
    circle.splice(1, 0, circle.pop()!);
  }
  return all.sort((a, b) => a.round - b.round || a.pairing - b.pairing);
}

export interface StandingsRow {
  seed: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
}

/** A win is 3 points, a draw 1. Ties are broken by wins, then by the better seed. */
export function standings(size: number, matches: ScheduledMatch[]): StandingsRow[] {
  const rows = Array.from({ length: size }, (_, i) => ({
    seed: i + 1, played: 0, wins: 0, draws: 0, losses: 0, points: 0,
  }));
  for (const { x, o, finished, winner } of matches) {
    if (!finished) continue;
    for (const [seed, mark] of [[x, 'X'], [o, 'O']] as const) {
      const row = rows[seed - 1];
      row.played++;
      if (winner === null) row.draws++;
      else if (winner === mark) row.wins++;
      else row.losses++;
      row.points = row.wins * 3 + row.draws;
    }
  }
  return rows.sort((a, b) => b.points - a.points || b.wins - a.wins || a.seed - b.seed);
}

/** undefined: not known yet. null: a bye, the opponent goes through. */
type Slot = number | null | undefined;

export interface CupTie {
  round: number;
  pairing: number;
  a: Slot;
  b: Slot;
  scoreA: number;
  scoreB: number;
  winner: Slot;
}

/** Bracket order in which the best seeds meet as late as possible. */
function bracketOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const sum = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, sum - seed]);
  }
  return order;
}

/** Each tie is two matches with sides swapped. If they are level, the better seed goes through. */
export function cupRounds(size: number, matches: ScheduledMatch[]): CupTie[][] {
  const bracketSize = 2 ** Math.ceil(Math.log2(size));
  let slots: Slot[] = bracketOrder(bracketSize).map((seed) => (seed <= size ? seed : null));
  const rounds: CupTie[][] = [];

  for (let round = 1; slots.length > 1; round++) {
    const ties: CupTie[] = [];
    for (let pairing = 0; pairing < slots.length / 2; pairing++) {
      const [a, b] = [slots[pairing * 2], slots[pairing * 2 + 1]];
      const played = matches.filter((m) => m.round === round && m.pairing === pairing && m.finished);
      const score = (seed: Slot) =>
        played.reduce((sum, m) => {
          if (m.winner === null) return sum + 0.5;
          return sum + ((m.winner === 'X' ? m.x : m.o) === seed ? 1 : 0);
        }, 0);
      const [scoreA, scoreB] = [score(a), score(b)];

      let winner: Slot;
      if (a === null) winner = b;
      else if (b === null) winner = a;
      else if (a !== undefined && b !== undefined && played.length === 2) {
        winner = scoreA === scoreB ? Math.min(a, b) : scoreA > scoreB ? a : b;
      }
      ties.push({ round, pairing, a, b, scoreA, scoreB, winner });
    }
    rounds.push(ties);
    slots = ties.map((tie) => tie.winner);
  }
  return rounds;
}

export function tiePairings({ round, pairing, a, b }: CupTie): Pairing[] {
  return a && b ? [{ round, pairing, x: a, o: b }, { round, pairing, x: b, o: a }] : [];
}
