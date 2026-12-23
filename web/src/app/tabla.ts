import { Component, computed, input } from '@angular/core';
import type { Igra, Znak } from './api';

const OBLIK = {
  XOX: { kolona: 3, redova: 3, niz: 3 },
  CETIRI_U_NIZU: { kolona: 7, redova: 6, niz: 4 },
} as const;
const POLJE = 100;
const IVICA = 10;

/** Tabla na papiru sa kockicama, nacrtana hemijskom. */
@Component({
  selector: 'app-tabla',
  template: `
    <svg [attr.viewBox]="'0 0 ' + sirina() + ' ' + visina()" role="img" [attr.aria-label]="opis()">
      <defs>
        <pattern id="kockice" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="#bcd3f2" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="#fdfefe" />
      <rect width="100%" height="100%" fill="url(#kockice)" />
      <path [attr.d]="mreza()" fill="none" stroke="#2b3345" stroke-width="3.5" stroke-linecap="round" />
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
  readonly igra = input<Igra>('XOX');
  readonly potezi = input.required<{ znak: Znak; polje: number }[]>();

  private readonly oblik = computed(() => OBLIK[this.igra()]);
  protected readonly sirina = computed(() => this.oblik().kolona * POLJE + 2 * IVICA);
  protected readonly visina = computed(() => this.oblik().redova * POLJE + 2 * IVICA);

  protected readonly polja = computed(() => {
    const polja = Array<Znak | null>(this.oblik().kolona * this.oblik().redova).fill(null);
    for (const { znak, polje } of this.potezi()) polja[polje] = znak;
    return polja;
  });

  /** Linije su blago krive, kao da su povučene rukom. */
  protected readonly mreza = computed(() => {
    const { kolona, redova } = this.oblik();
    const [w, h] = [this.sirina(), this.visina()];
    let d = '';
    for (let i = 1; i < kolona; i++) {
      const x = IVICA + i * POLJE;
      const krivina = i % 2 ? 4 : -4;
      d += `M${x} 22Q${x + krivina} ${h / 2} ${x - krivina / 4} ${h - 21}`;
    }
    for (let i = 1; i < redova; i++) {
      const y = IVICA + i * POLJE;
      const krivina = i % 2 ? -4 : 4;
      d += `M22 ${y}Q${w / 2} ${y + krivina} ${w - 21} ${y - krivina / 4}`;
    }
    return d;
  });

  protected readonly linija = computed(() => {
    const { kolona, redova, niz } = this.oblik();
    const polja = this.polja();
    for (let polje = 0; polje < polja.length; polje++) {
      const [red, kol] = [Math.floor(polje / kolona), polje % kolona];
      for (const [dr, dk] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const [krajRed, krajKol] = [red + dr * (niz - 1), kol + dk * (niz - 1)];
        if (!polja[polje] || krajRed >= redova || krajKol < 0 || krajKol >= kolona) continue;
        const korak = dr * kolona + dk;
        if (!Array.from({ length: niz }, (_, i) => polja[polje + i * korak]).every((z) => z === polja[polje])) continue;
        const [a, b] = [this.centar(polje), this.centar(polje + korak * (niz - 1))];
        return { x1: a.x - dk * 38, y1: a.y - dr * 38, x2: b.x + dk * 38, y2: b.y + dr * 38 };
      }
    }
    return null;
  });

  protected readonly opis = computed(() => {
    const zauzeta = this.potezi().map((p) => `${p.znak} na polju ${p.polje}`);
    return `Tabla: ${zauzeta.join(', ') || 'prazna'}`;
  });

  protected mesto(polje: number) {
    const { x, y } = this.centar(polje);
    return `translate(${x} ${y})`;
  }

  private centar(polje: number) {
    const { kolona } = this.oblik();
    return {
      x: IVICA + POLJE / 2 + (polje % kolona) * POLJE,
      y: IVICA + POLJE / 2 + Math.floor(polje / kolona) * POLJE,
    };
  }
}
