import { eloChange } from './elo.js';
import { cupRounds, leaguePairings, type Pairing, type ScheduledMatch, standings, tiePairings } from './schedule.js';

const betterSeedWins = (p: Pairing): ScheduledMatch => ({ ...p, finished: true, winner: p.x < p.o ? 'X' : 'O' });
const drawn = (p: Pairing): ScheduledMatch => ({ ...p, finished: true, winner: null });

/** Plays a cup to the end, the way the service does. */
function playCup(size: number, play: (p: Pairing) => ScheduledMatch) {
  const matches: ScheduledMatch[] = [];
  for (let i = 0; i < 10; i++) {
    const next = cupRounds(size, matches).flat()
      .filter((tie) => !matches.some((m) => m.round === tie.round && m.pairing === tie.pairing))
      .flatMap(tiePairings);
    if (!next.length) break;
    matches.push(...next.map(play));
  }
  return { matches, rounds: cupRounds(size, matches) };
}

describe('league', () => {
  it.each([2, 3, 4, 5, 16])('%i bots: everyone plays everyone on both sides', (size) => {
    const pairings = leaguePairings(size);
    expect(pairings).toHaveLength(size * (size - 1));
    expect(new Set(pairings.map((p) => `${p.x}-${p.o}`)).size).toBe(size * (size - 1));
    expect(pairings.every((p) => p.x !== p.o)).toBe(true);
    for (const round of new Set(pairings.map((p) => p.round))) {
      const playing = pairings.filter((p) => p.round === round).flatMap((p) => [p.x, p.o]);
      expect(new Set(playing).size).toBe(playing.length);
    }
  });

  it('standings add up points and skip unfinished matches', () => {
    const [first, second] = standings(3, [
      { round: 1, pairing: 0, x: 2, o: 1, finished: true, winner: 'X' },
      { round: 1, pairing: 0, x: 1, o: 3, finished: true, winner: null },
      { round: 1, pairing: 0, x: 3, o: 2, finished: false, winner: null },
    ]);
    expect(first).toMatchObject({ seed: 2, points: 3, played: 1 });
    expect(second).toMatchObject({ seed: 1, points: 1, draws: 1, losses: 1 });
  });
});

describe('cup', () => {
  it.each([2, 3, 5, 6, 8, 11, 16])('%i bots: the first seed wins', (size) => {
    const { matches, rounds } = playCup(size, betterSeedWins);
    expect(matches).toHaveLength((size - 1) * 2);
    expect(rounds.at(-1)).toHaveLength(1);
    expect(rounds.at(-1)![0]).toMatchObject({ a: 1, b: 2, winner: 1 });
  });

  it('the best seeds get the byes', () => {
    const byes = cupRounds(5, [])[0].filter((tie) => tie.a === null || tie.b === null).map((tie) => tie.winner);
    expect(byes.sort()).toEqual([1, 2, 3]);
  });

  it('the better seed goes through a level tie', () => {
    expect(playCup(4, drawn).rounds.at(-1)![0].winner).toBe(1);
  });

  it('a tie has no winner after only one match', () => {
    const [first] = tiePairings(cupRounds(2, [])[0][0]);
    expect(cupRounds(2, [betterSeedWins(first)])[0][0].winner).toBeUndefined();
  });
});

it('ELO: equal bots trade 16 points, an upset is worth more', () => {
  expect(eloChange(1000, 1000, 1)).toBe(16);
  expect(Math.abs(eloChange(1000, 1000, 0.5))).toBe(0);
  expect(eloChange(1000, 1400, 1)).toBe(29);
  expect(eloChange(1400, 1000, 1)).toBe(3);
});
