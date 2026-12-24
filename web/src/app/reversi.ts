import type { Mark } from './api';

const SIZE = 8;
type Cells = (Mark | null)[];

/** Places a disc and turns the ones it encloses, the same way the server does. Returns the turned cells. */
function place(cells: Cells, mark: Mark, cell: number): number[] {
  const turned: number[] = [];
  for (const dr of [-1, 0, 1]) {
    for (const dc of [-1, 0, 1]) {
      const line: number[] = [];
      let [row, column] = [Math.floor(cell / SIZE) + dr, (cell % SIZE) + dc];
      const at = () => (row >= 0 && row < SIZE && column >= 0 && column < SIZE ? cells[row * SIZE + column] : null);
      while ((dr || dc) && at() && at() !== mark) {
        line.push(row * SIZE + column);
        row += dr;
        column += dc;
      }
      if (at() === mark) turned.push(...line);
    }
  }
  for (const claimed of [cell, ...turned]) cells[claimed] = mark;
  return turned;
}

/** The board after the given moves, and the discs turned by the last one. */
export function reversiBoard(moves: { mark: Mark; cell: number }[]): { cells: Cells; turned: number[] } {
  const cells: Cells = Array<Mark | null>(SIZE * SIZE).fill(null);
  cells[27] = cells[36] = 'O';
  cells[28] = cells[35] = 'X';
  let turned: number[] = [];
  for (const { mark, cell } of moves) turned = place(cells, mark, cell);
  return { cells, turned };
}
