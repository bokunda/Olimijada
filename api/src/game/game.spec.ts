import { type Board, GAMES, type GameRules, play, type Position, start } from './game.js';

const { TIC_TAC_TOE, CONNECT_FOUR, REVERSI } = GAMES;
const playAll = (game: GameRules, moves: number[]) =>
  moves.reduce<Position>((position, move) => play(game, position, move)!, start(game));

describe('tic-tac-toe', () => {
  it('has 8 lines and X goes first', () => {
    expect(TIC_TAC_TOE.lines).toHaveLength(8);
    expect(start(TIC_TAC_TOE).turn).toBe('X');
    expect(playAll(TIC_TAC_TOE, [4]).turn).toBe('O');
  });

  it.each([
    ['row', [0, 3, 1, 4, 2], 'X'],
    ['column', [0, 1, 3, 4, 8, 7], 'O'],
    ['diagonal', [0, 1, 4, 2, 8], 'X'],
    ['win with the last move', [0, 1, 2, 3, 4, 5, 7, 6, 8], 'X'],
    ['draw', [0, 1, 2, 4, 3, 5, 7, 6, 8], 'DRAW'],
    ['unfinished', [0, 1], null],
  ])('outcome: %s', (_, moves, expected) => {
    expect(TIC_TAC_TOE.outcome(playAll(TIC_TAC_TOE, moves).board)).toBe(expected);
  });

  it.each([-1, 9, 1.5, NaN, 0])('rejects move %s when 0 is taken', (move) => {
    expect(play(TIC_TAC_TOE, playAll(TIC_TAC_TOE, [0]), move)).toBeNull();
  });

  it('rejects moves after the end', () => {
    expect(play(TIC_TAC_TOE, playAll(TIC_TAC_TOE, [0, 3, 1, 4, 2]), 8)).toBeNull();
  });
});

describe('connect four', () => {
  it('has 69 lines and discs fall to the bottom', () => {
    expect(CONNECT_FOUR.lines).toHaveLength(69);
    const first = play(CONNECT_FOUR, start(CONNECT_FOUR), 3)!;
    expect(first.cell).toBe(38);
    expect(play(CONNECT_FOUR, first, 3)!.cell).toBe(31);
  });

  it.each([
    ['vertical', [0, 1, 0, 1, 0, 1, 0], 'X'],
    ['horizontal', [0, 0, 1, 1, 2, 2, 3], 'X'],
    ['rising diagonal', [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], 'X'],
    ['falling diagonal', [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3], 'X'],
    ['no wrapping over the edge of a row', [4, 4, 5, 5, 6, 6, 0], null],
  ])('outcome: %s', (_, moves, expected) => {
    expect(CONNECT_FOUR.outcome(playAll(CONNECT_FOUR, moves).board)).toBe(expected);
  });

  it.each([-1, 7, 0.5, NaN, 0])('rejects column %s when 0 is full', (column) => {
    expect(play(CONNECT_FOUR, playAll(CONNECT_FOUR, [0, 0, 0, 0, 0, 0]), column)).toBeNull();
  });
});

describe('reversi', () => {
  const fill = (cells: Record<number, 'X' | 'O'>): Board => REVERSI.start.map((_, i) => cells[i] ?? null);

  it('starts with four discs and four moves for X', () => {
    expect(REVERSI.moves(REVERSI.start, 'X')).toEqual([19, 26, 37, 44]);
  });

  it('a move turns the enclosed discs', () => {
    const { board, turn } = play(REVERSI, start(REVERSI), 19)!;
    expect([19, 27, 35].map((cell) => board[cell])).toEqual(['X', 'X', 'X']);
    expect(turn).toBe('O');
  });

  it('turns discs in several directions at once and does not wrap over an edge', () => {
    const board = fill({ 1: 'O', 2: 'X', 9: 'O', 18: 'X', 8: 'O', 16: 'X', 7: 'O', 6: 'X' });
    expect(play(REVERSI, { board, turn: 'X' }, 0)!.board.slice(0, 10)).toEqual(
      ['X', 'X', 'X', null, null, null, 'X', 'O', 'X', 'X'],
    );
    expect(REVERSI.moves(fill({ 7: 'O', 6: 'X' }), 'X')).toEqual([]);
  });

  it.each([-1, 64, 0, 27, 20, NaN])('rejects move %s', (move) => {
    expect(play(REVERSI, start(REVERSI), move)).toBeNull();
  });

  it('skips a player who cannot move', () => {
    // After X takes 2, O has no move, but X can still take 58.
    const board = fill({ 0: 'X', 1: 'O', 56: 'X', 57: 'O' });
    expect(play(REVERSI, { board, turn: 'X' }, 2)!.turn).toBe('X');
  });

  it('ends when nobody can move, and more discs win', () => {
    expect(play(REVERSI, { board: fill({ 0: 'X', 1: 'O' }), turn: 'X' }, 2)!.turn).toBeNull();
    expect(REVERSI.outcome(fill({ 0: 'X', 1: 'X', 63: 'O' }))).toBe('X');
    expect(REVERSI.outcome(fill({ 0: 'O', 1: 'O', 63: 'X' }))).toBe('O');
    expect(REVERSI.outcome(fill({ 0: 'X', 63: 'O' }))).toBe('DRAW');
  });

  it('always finishes within 60 moves', () => {
    let position = start(REVERSI);
    let count = 0;
    while (position.turn) {
      position = play(REVERSI, position, REVERSI.moves(position.board, position.turn).at(-1)!)!;
      count++;
    }
    expect(count).toBeLessThanOrEqual(60);
    expect(REVERSI.outcome(position.board)).not.toBeNull();
  });
});
