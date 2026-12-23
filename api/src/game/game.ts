export type Mark = 'X' | 'O';
export type Board = readonly (Mark | null)[];

/** X, O, DRAW, or null while the game is still on. */
export type Outcome = Mark | 'DRAW' | null;

/** A game in which players take turns claiming one cell of a board. X goes first. */
export interface GameRules {
  columns: number;
  rows: number;
  /** The cell a move claims, or null if the move is illegal. */
  cell(board: Board, move: number): number | null;
  lines: number[][];
}

function lines(columns: number, rows: number, length: number): number[][] {
  const all: number[][] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const lastRow = row + dr * (length - 1);
        const lastColumn = column + dc * (length - 1);
        if (lastRow >= rows || lastColumn < 0 || lastColumn >= columns) continue;
        all.push(Array.from({ length }, (_, i) => (row + dr * i) * columns + column + dc * i));
      }
    }
  }
  return all;
}

export const GAMES = {
  TIC_TAC_TOE: {
    columns: 3,
    rows: 3,
    lines: lines(3, 3, 3),
    cell: (board, move) => (board[move] === null ? move : null),
  },
  CONNECT_FOUR: {
    columns: 7,
    rows: 6,
    lines: lines(7, 6, 4),
    cell(board, move) {
      if (!Number.isInteger(move) || move < 0 || move > 6) return null;
      for (let cell = 35 + move; cell >= 0; cell -= 7) if (board[cell] === null) return cell;
      return null;
    },
  },
} satisfies Record<string, GameRules>;

export type GameName = keyof typeof GAMES;

export const emptyBoard = (game: GameRules): Board => Array<Mark | null>(game.columns * game.rows).fill(null);

export const nextMark = (board: Board): Mark => (board.filter(Boolean).length % 2 === 0 ? 'X' : 'O');

export function outcome(game: GameRules, board: Board): Outcome {
  for (const line of game.lines) {
    const mark = board[line[0]];
    if (mark && line.every((cell) => board[cell] === mark)) return mark;
  }
  return board.every(Boolean) ? 'DRAW' : null;
}

export function play(game: GameRules, board: Board, move: number): { board: Board; cell: number } | null {
  const cell = game.cell(board, move);
  if (cell === null || outcome(game, board) !== null) return null;
  return { board: board.with(cell, nextMark(board)), cell };
}
