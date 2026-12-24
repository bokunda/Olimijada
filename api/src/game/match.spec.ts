import { GAMES } from './game.js';
import { BotError, type Player, playMatch } from './match.js';

const script = (...moves: number[]): Player => ({ move: async () => moves.shift()! });
const failing = (error: Error): Player => ({ move: async () => { throw error; } });

describe('playMatch', () => {
  it('records moves in order and names the winner', async () => {
    const r = await playMatch(GAMES.TIC_TAC_TOE, { X: script(0, 1, 2), O: script(3, 4) });
    expect(r).toMatchObject({ winner: 'X', reason: 'LINE' });
    expect(r.moves.map((m) => m.mark + m.cell)).toEqual(['X0', 'O3', 'X1', 'O4', 'X2']);
  });

  it('a draw has no winner', async () => {
    const r = await playMatch(GAMES.TIC_TAC_TOE, { X: script(0, 2, 3, 7, 8), O: script(1, 4, 5, 6) });
    expect(r).toMatchObject({ winner: null, reason: 'DRAW' });
  });

  it('claiming a taken cell loses', async () => {
    const r = await playMatch(GAMES.TIC_TAC_TOE, { X: script(0), O: script(0) });
    expect(r).toMatchObject({ winner: 'X', reason: 'ILLEGAL_MOVE', reasonDetail: '0' });
  });

  it('a bot error loses, a platform failure does not', async () => {
    const r = await playMatch(GAMES.TIC_TAC_TOE, { X: failing(new BotError('TIMEOUT')), O: script() });
    expect(r).toMatchObject({ winner: 'O', reason: 'TIMEOUT' });
    await expect(playMatch(GAMES.TIC_TAC_TOE, { X: failing(new Error('docker')), O: script() })).rejects.toThrow('docker');
  });
});
