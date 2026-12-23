import { Component, computed, input } from '@angular/core';
import type { Znak } from './api';

const LINIJE = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const NAZIV = { X: 'X', O: 'O' } as const;

/** Tabla na papiru sa kockicama, nacrtana hemijskom. */
@Component({
  selector: 'app-tabla',
  template: `
    <svg viewBox="0 0 320 320" role="img" [attr.aria-label]="opis()">
      <defs>
        <pattern id="kockice" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="#bcd3f2" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="320" height="320" fill="#fdfefe" />
      <rect width="320" height="320" fill="url(#kockice)" />
      <g fill="none" stroke="#2b3345" stroke-width="3.5" stroke-linecap="round">
        <path d="M110 22Q113 150 109 298M211 24Q207 170 210 300M22 110Q160 106 299 111M21 209Q150 213 300 208" />
      </g>
      @for (znak of polja(); track $index) {
        @if (znak) {
          <g [attr.transform]="mesto($index)" class="znak" [class.x]="znak === 'X'">
            @if (znak === 'X') {
              <path d="M-27 -28Q2 -3 28 27" /><path d="M27 -29Q-4 4 -28 28" />
            } @else {
              <path d="M8 -31C-22 -36 -36 -12 -31 8S0 36 19 25S36 -16 17 -27Q6 -33 -5 -29" />
            }
          </g>
        }
      }
      @if (linija(); as l) {
        <line [attr.x1]="l.x1" [attr.y1]="l.y1" [attr.x2]="l.x2" [attr.y2]="l.y2" class="pobeda" />
      }
    </svg>
  `,
  styles: `
    svg { display: block; width: 100%; box-shadow: 0 1px 0 #9fb4d6, 0 10px 24px #14265c26; }
    .znak path { fill: none; stroke: #cf2430; stroke-width: 7; stroke-linecap: round; stroke-dasharray: 230; animation: crtaj 0.3s ease-out; }
    .znak.x path { stroke: #1f47c4; }
    .pobeda { stroke: #2b3345; stroke-width: 6; stroke-linecap: round; opacity: 0.75; }
    @keyframes crtaj { from { stroke-dashoffset: 230; } }
    @media (prefers-reduced-motion: reduce) { .znak path { animation: none; } }
  `,
})
export class Tabla {
  readonly potezi = input.required<{ znak: Znak; polje: number }[]>();

  protected readonly polja = computed(() => {
    const polja = Array<Znak | null>(9).fill(null);
    for (const { znak, polje } of this.potezi()) polja[polje] = znak;
    return polja;
  });

  protected readonly linija = computed(() => {
    const p = this.polja();
    const trojka = LINIJE.find(([a, b, c]) => p[a] && p[a] === p[b] && p[a] === p[c]);
    if (!trojka) return null;
    const [a, c] = [this.centar(trojka[0]), this.centar(trojka[2])];
    const [dx, dy] = [Math.sign(c.x - a.x) * 38, Math.sign(c.y - a.y) * 38];
    return { x1: a.x - dx, y1: a.y - dy, x2: c.x + dx, y2: c.y + dy };
  });

  protected readonly opis = computed(
    () => 'Tabla: ' + this.polja().map((z, i) => `${i} ${z ? NAZIV[z] : 'prazno'}`).join(', '),
  );

  protected mesto(polje: number) {
    const { x, y } = this.centar(polje);
    return `translate(${x} ${y})`;
  }

  private centar(polje: number) {
    return { x: 60 + (polje % 3) * 100, y: 60 + Math.floor(polje / 3) * 100 };
  }
}
