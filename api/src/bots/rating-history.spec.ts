import { ratingHistory } from './rating-history.js';

describe('ratingHistory', () => {
  const finishedAt = new Date(0);

  it('counts back from the current rating and returns the oldest first', () => {
    const history = ratingHistory(1007, [
      { matchId: 3, finishedAt, change: 12 },
      { matchId: 2, finishedAt, change: -21 },
      { matchId: 1, finishedAt, change: 16 },
    ]);
    expect(history.map(({ matchId, elo }) => [matchId, elo])).toEqual([[1, 1016], [2, 995], [3, 1007]]);
  });

  it('is empty without rated matches', () => {
    expect(ratingHistory(1000, [])).toEqual([]);
  });
});
