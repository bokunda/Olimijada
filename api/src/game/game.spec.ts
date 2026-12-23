import { emptyBoard, GAMES, type GameRules, nextMark, outcome, play } from './game.js';

const { TIC_TAC_TOE, CONNECT_FOUR } = GAMES;
const playAll = (game: GameRules, moves: number[]) =>
  moves.reduce((board, move) => play(game, board, move)!.board, emptyBoard(game));

describe('tic-tac-toe', () => {
  it('has 8 lines and X goes first', () => {
    expect(TIC_TAC_TOE.lines).toHaveLength(8);
    expect(nextMark(emptyBoard(TIC_TAC_TOE))).toBe('X');
    expect(nextMark(playAll(TIC_TAC_TOE, [4]))).toBe('O');
  });

  it.each([
    ['row', [0, 3, 1, 4, 2], 'X'],
    ['column', [0, 1, 3, 4, 8, 7], 'O'],
    ['diagonal', [0, 1, 4, 2, 8], 'X'],
    ['win with the last move', [0, 1, 2, 3, 4, 5, 7, 6, 8], 'X'],
    ['draw', [0, 1, 2, 4, 3, 5, 7, 6, 8], 'DRAW'],
    ['unfinished', [0, 1], null],
  ])('outcome: %s', (_, moves, expected) => {
    expect(outcome(TIC_TAC_TOE, playAll(TIC_TAC_TOE, moves))).toBe(expected);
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
    const first = play(CONNECT_FOUR, emptyBoard(CONNECT_FOUR), 3)!;
    expect(first.cell).toBe(38);
    expect(play(CONNECT_FOUR, first.board, 3)!.cell).toBe(31);
  });

  it.each([
    ['vertical', [0, 1, 0, 1, 0, 1, 0], 'X'],
    ['horizontal', [0, 0, 1, 1, 2, 2, 3], 'X'],
    ['rising diagonal', [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], 'X'],
    ['falling diagonal', [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3], 'X'],
    ['no wrapping over the edge of a row', [4, 4, 5, 5, 6, 6, 0], null],
  ])('outcome: %s', (_, moves, expected) => {
    expect(outcome(CONNECT_FOUR, playAll(CONNECT_FOUR, moves))).toBe(expected);
  });

  it.each([-1, 7, 0.5, NaN, 0])('rejects column %s when 0 is full', (column) => {
    expect(play(CONNECT_FOUR, playAll(CONNECT_FOUR, [0, 0, 0, 0, 0, 0]), column)).toBeNull();
  });
});
