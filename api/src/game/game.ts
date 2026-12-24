export type Mark = 'X' | 'O';
export type Board = readonly (Mark | null)[];

/** X, O, DRAW, or null while the game is still on. */
export type Outcome = Mark | 'DRAW' | null;

export interface GameRules {
  columns: number;
  rows: number;
  start: Board;
  /** Why a player wins. */
  reason: 'LINE' | 'MORE_DISCS';
  /** Every move the player may make. A player without one is skipped. */
  moves(board: Board, mark: Mark): number[];
  /** Applies a legal move and says which cell it claimed. */
  apply(board: Board, mark: Mark, move: number): { board: Board; cell: number };
  outcome(board: Board): Outcome;
}

/** `turn` is null when the game is over. */
export interface Position {
  board: Board;
  turn: Mark | null;
}

export const other = (mark: Mark): Mark => (mark === 'X' ? 'O' : 'X');

const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];

function lines(columns: number, rows: number, length: number): number[][] {
  const all: number[][] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      // Half of the directions is enough, the others give the same lines backwards.
      for (const [dr, dc] of DIRECTIONS.slice(0, 4)) {
        const lastRow = row + dr * (length - 1);
        const lastColumn = column + dc * (length - 1);
        if (lastRow >= rows || lastColumn < 0 || lastColumn >= columns) continue;
        all.push(Array.from({ length }, (_, i) => (row + dr * i) * columns + column + dc * i));
      }
    }
  }
  return all;
}

/** A game won by the first complete line. A move claims a cell and nothing else changes. */
function lineGame(
  columns: number,
  rows: number,
  length: number,
  moves: (board: Board) => number[],
  cellOf: (board: Board, move: number) => number,
): GameRules & { lines: number[][] } {
  const all = lines(columns, rows, length);
  return {
    columns,
    rows,
    lines: all,
    start: Array<null>(columns * rows).fill(null),
    reason: 'LINE',
    moves,
    apply(board, mark, move) {
      const cell = cellOf(board, move);
      return { board: board.with(cell, mark), cell };
    },
    outcome(board) {
      for (const line of all) {
        const mark = board[line[0]];
        if (mark && line.every((cell) => board[cell] === mark)) return mark;
      }
      return board.every(Boolean) ? 'DRAW' : null;
    },
  };
}

const SIZE = 8;

/** The opponent's discs that the move encloses. Without any, the move is illegal. */
function flipped(board: Board, mark: Mark, cell: number): number[] {
  const all: number[] = [];
  for (const [dr, dc] of DIRECTIONS) {
    const line: number[] = [];
    let row = Math.floor(cell / SIZE) + dr;
    let column = (cell % SIZE) + dc;
    const inside = () => row >= 0 && row < SIZE && column >= 0 && column < SIZE;
    while (inside() && board[row * SIZE + column] === other(mark)) {
      line.push(row * SIZE + column);
      row += dr;
      column += dc;
    }
    if (inside() && board[row * SIZE + column] === mark) all.push(...line);
  }
  return all;
}

const indexes = (board: Board) => board.map((_, cell) => cell);

const REVERSI: GameRules = {
  columns: SIZE,
  rows: SIZE,
  start: Array<Mark | null>(SIZE * SIZE).fill(null).with(27, 'O').with(28, 'X').with(35, 'X').with(36, 'O'),
  reason: 'MORE_DISCS',
  moves: (board, mark) => indexes(board).filter((cell) => board[cell] === null && flipped(board, mark, cell).length > 0),
  apply(board, mark, cell) {
    const next = [...board];
    for (const claimed of [cell, ...flipped(board, mark, cell)]) next[claimed] = mark;
    return { board: next, cell };
  },
  outcome(board) {
    if (REVERSI.moves(board, 'X').length || REVERSI.moves(board, 'O').length) return null;
    const difference = board.reduce((sum, mark) => sum + (mark === 'X' ? 1 : mark === 'O' ? -1 : 0), 0);
    return difference > 0 ? 'X' : difference < 0 ? 'O' : 'DRAW';
  },
};

export const GAMES = {
  TIC_TAC_TOE: lineGame(3, 3, 3, (board) => indexes(board).filter((cell) => board[cell] === null), (_, move) => move),
  CONNECT_FOUR: lineGame(
    7, 6, 4,
    (board) => [0, 1, 2, 3, 4, 5, 6].filter((column) => board[column] === null),
    (board, column) => {
      let cell = 35 + column;
      while (board[cell] !== null) cell -= 7;
      return cell;
    },
  ),
  REVERSI,
} satisfies Record<string, GameRules>;

export type GameName = keyof typeof GAMES;

/** X goes first in every game. */
export const start = (game: GameRules): Position => ({ board: game.start, turn: 'X' });

/** The next position, or null if the move is illegal. */
export function play(game: GameRules, { board, turn }: Position, move: number): (Position & { cell: number }) | null {
  if (turn === null || !game.moves(board, turn).includes(move)) return null;
  const next = game.apply(board, turn, move);
  if (game.outcome(next.board) !== null) return { ...next, turn: null };
  return { ...next, turn: game.moves(next.board, other(turn)).length ? other(turn) : turn };
}
