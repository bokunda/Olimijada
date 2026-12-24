import { Component, computed, inject, input } from '@angular/core';
import type { Game, Mark } from '../api';
import { I18n } from '../i18n/i18n';
import { reversiBoard } from '../reversi';

const SHAPES = {
  TIC_TAC_TOE: { columns: 3, rows: 3, length: 3 },
  CONNECT_FOUR: { columns: 7, rows: 6, length: 4 },
  REVERSI: { columns: 8, rows: 8, length: 0 },
} as const;
const CELL = 100;

@Component({
  selector: 'app-board',
  template: `
    @if (game() === 'REVERSI') {
      <p class="discs"><b class="x">X {{ count('X') }}</b> : <b class="o">{{ count('O') }} O</b></p>
    }
    <svg [class.animated]="animated()" [attr.viewBox]="'0 0 ' + width() + ' ' + height()" role="img" [attr.aria-label]="description()">
      @if (game() !== 'CONNECT_FOUR') {
        @if (last() !== null) { <rect x="-50" y="-50" width="100" height="100" [attr.transform]="position(last()!)" class="last-cell" /> }
        <path [attr.d]="grid()" class="grid" />
      }
      @for (mark of cells(); track $index) {
        <g [attr.transform]="position($index)">
          @if (game() === 'CONNECT_FOUR') {
            <circle r="42" class="empty" />
            @if (mark) {
              <g [class.dropped]="$index === last()" [style.--from.px]="dropFrom($index)">
                <circle r="42" [attr.class]="mark" />
                @if ($index === last()) { <circle r="26" class="last-disc" /> }
              </g>
            }
          } @else if (game() === 'REVERSI') {
            @if (mark) {
              <g [class.placed]="$index === last()" [class.turned]="turned().includes($index)">
                <circle r="42" [attr.class]="mark" />
                @if ($index === last()) { <circle r="26" class="last-disc" /> }
              </g>
            }
          } @else if (mark) {
            <image [attr.href]="mark === 'X' ? '/images/games/x.png' : '/images/games/o.png'" x="-85" y="-85" width="170" height="170" [class.placed]="$index === last()" />
          }
        </g>
      }
      @if (winningLine(); as l) {
        <line [attr.x1]="l.x1" [attr.y1]="l.y1" [attr.x2]="l.x2" [attr.y2]="l.y2" class="win" />
      }
    </svg>
  `,
  styles: `
    svg { display: block; width: 100%; }
    .discs { margin: 0 0 8px; color: #212121; font-size: 18px; text-align: center; }
    .discs .x { color: #0072bc; }
    .discs .o { color: #d50000; }
    .grid { fill: none; stroke: #424242; stroke-width: 3; }
    .empty { fill: #d5d5d5; }
    .X { fill: #0072bc; }
    .O { fill: #ff2121; }
    .last-cell { fill: #fff3c4; }
    .last-disc { fill: none; stroke: #fff; stroke-width: 6; }
    @media (prefers-reduced-motion: no-preference) {
      .animated .dropped { animation: drop 0.32s ease-in; }
      .animated .win { animation: appear 0.2s 0.32s backwards; }
      .animated .turned { animation: turn 0.3s ease-out; }
      .animated .placed { animation: place 0.2s ease-out; }
    }
    @keyframes drop { from { transform: translateY(var(--from)); } }
    @keyframes appear { from { opacity: 0; } }
    @keyframes turn { from { transform: scaleX(0); } }
    @keyframes place { from { transform: scale(0.4); opacity: 0; } }
    .win { stroke: #212121; stroke-width: 7; stroke-linecap: round; }
  `,
})
export class Board {
  readonly game = input.required<Game>();
  readonly moves = input.required<{ mark: Mark; cell: number }[]>();
  /** Animates the last move. Off when going back or jumping. */
  readonly animated = input(false);
  private readonly t = inject(I18n).t;

  private readonly shape = computed(() => SHAPES[this.game()]);
  protected readonly width = computed(() => this.shape().columns * CELL);
  protected readonly height = computed(() => this.shape().rows * CELL);

  private readonly reversi = computed(() => reversiBoard(this.moves()));
  protected readonly turned = computed(() => this.reversi().turned);

  protected readonly cells = computed(() => {
    if (this.game() === 'REVERSI') return this.reversi().cells;
    const cells = Array<Mark | null>(this.shape().columns * this.shape().rows).fill(null);
    for (const { mark, cell } of this.moves()) cells[cell] = mark;
    return cells;
  });

  protected readonly last = computed(() => this.moves().at(-1)?.cell ?? null);

  protected readonly grid = computed(() => {
    let d = this.game() === 'REVERSI' ? `M0 0H${this.width()}V${this.height()}H0Z` : '';
    for (let i = 1; i < this.shape().columns; i++) d += `M${i * CELL} 0V${this.height()}`;
    for (let i = 1; i < this.shape().rows; i++) d += `M0 ${i * CELL}H${this.width()}`;
    return d;
  });

  protected readonly winningLine = computed(() => {
    const { columns, rows, length } = this.shape();
    if (!length) return null;
    const cells = this.cells();
    for (let cell = 0; cell < cells.length; cell++) {
      const [row, column] = [Math.floor(cell / columns), cell % columns];
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const [lastRow, lastColumn] = [row + dr * (length - 1), column + dc * (length - 1)];
        if (!cells[cell] || lastRow >= rows || lastColumn < 0 || lastColumn >= columns) continue;
        const step = dr * columns + dc;
        if (!Array.from({ length }, (_, i) => cells[cell + i * step]).every((mark) => mark === cells[cell])) continue;
        const [a, b] = [this.centre(cell), this.centre(cell + step * (length - 1))];
        return { x1: a.x - dc * 38, y1: a.y - dr * 38, x2: b.x + dc * 38, y2: b.y + dr * 38 };
      }
    }
    return null;
  });

  protected readonly description = computed(() => {
    const { board, emptyBoard, onCell } = this.t().match;
    return board(this.cells().flatMap((mark, cell) => (mark ? [onCell(mark, cell)] : [])).join(', ') || emptyBoard);
  });

  protected count = (mark: Mark) => this.cells().filter((cell) => cell === mark).length;

  /** Discs fall from just above the board. */
  protected dropFrom(cell: number) {
    return -(Math.floor(cell / this.shape().columns) + 1) * CELL;
  }

  protected position(cell: number) {
    const { x, y } = this.centre(cell);
    return `translate(${x} ${y})`;
  }

  private centre(cell: number) {
    const { columns } = this.shape();
    return { x: ((cell % columns) + 0.5) * CELL, y: (Math.floor(cell / columns) + 0.5) * CELL };
  }
}
