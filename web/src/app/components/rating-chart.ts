import { Component, computed, ElementRef, inject, input, type OnDestroy, signal } from '@angular/core';
import type { RatingPoint } from '../api';
import { I18n } from '../i18n/i18n';

const HEIGHT = 220;
const PLOT = { left: 44, right: 52, top: 14, bottom: 14 };

/** The rating after every rated match. Pointer or arrow keys show one match; the same numbers are in the table. */
@Component({
  selector: 'app-rating-chart',
  template: `
    <div class="plot">
      <svg [attr.width]="width()" [attr.height]="height" tabindex="0" role="img" [attr.aria-label]="summary()"
        (pointermove)="point($event)" (pointerleave)="active.set(null)" (blur)="active.set(null)"
        (keydown.arrowleft)="step(-1, $event)" (keydown.arrowright)="step(1, $event)">
        @for (tick of ticks(); track tick) {
          <line [attr.x1]="left" [attr.x2]="width() - right" [attr.y1]="y(tick)" [attr.y2]="y(tick)" class="grid" />
          <text [attr.x]="left - 8" [attr.y]="y(tick) + 4" text-anchor="end">{{ tick }}</text>
        }
        <path [attr.d]="path()" class="line" />
        @if (current(); as p) {
          <line [attr.x1]="p.x" [attr.x2]="p.x" y1="4" [attr.y2]="height - 4" class="crosshair" />
          <circle [attr.cx]="p.x" [attr.cy]="p.y" r="5" class="dot" />
        }
        @let end = last();
        <circle [attr.cx]="end.x" [attr.cy]="end.y" r="5" class="dot" />
        <text [attr.x]="end.x + 10" [attr.y]="end.y + 5" class="value">{{ end.elo }}</text>
      </svg>
      @if (current(); as p) {
        <div class="tip" role="status" [style.left.px]="tipLeft(p.x)">
          <b>ELO {{ p.elo }}</b> ({{ signed(p.change) }})<br />{{ i18n.date().format(date(p.finishedAt)) }}
        </div>
      }
    </div>
    <details>
      <summary>{{ t().bot.asTable }}</summary>
      <div class="table">
        <table>
          <thead><tr><th>{{ t().bot.date }}</th><th class="number">{{ t().bot.change }}</th><th class="number">ELO</th></tr></thead>
          <tbody>
            @for (p of newestFirst(); track p.matchId) {
              <tr><td>{{ i18n.date().format(date(p.finishedAt)) }}</td><td class="number">{{ signed(p.change) }}</td><td class="number">{{ p.elo }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </details>
  `,
  styles: `
    :host { display: block; }
    .plot { position: relative; }
    svg { display: block; touch-action: pan-y; }
    text { fill: var(--muted); font-size: 12px; }
    .value { fill: var(--text); font-size: 14px; font-weight: 700; }
    .grid { stroke: var(--line); }
    .crosshair { stroke: var(--muted); }
    .line { fill: none; stroke: var(--chart); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
    .dot { fill: var(--chart); stroke: var(--surface); stroke-width: 2; }
    .tip { position: absolute; top: 0; width: 130px; padding: 6px 8px; background: var(--surface); box-shadow: var(--raised); font-size: 13px; pointer-events: none; }
    summary { padding: 10px 0; color: var(--muted); cursor: pointer; }
    .table { max-height: 260px; overflow: auto; }
  `,
})
export class RatingChart implements OnDestroy {
  readonly history = input.required<RatingPoint[]>();
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly height = HEIGHT;
  protected readonly left = PLOT.left;
  protected readonly right = PLOT.right;
  protected readonly width = signal(600);
  protected readonly active = signal<number | null>(null);

  // Text would shrink with a scaled drawing, so the chart is drawn at its real width.
  private readonly observer = new ResizeObserver(([entry]) => this.width.set(Math.round(entry.contentRect.width)));

  private readonly range = computed(() => {
    const values = this.history().flatMap((p) => [p.elo, p.elo - p.change]);
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const step = [10, 20, 50, 100, 200, 500].find((s) => (high - low) / s <= 4) ?? 1000;
    const min = Math.floor(low / step) * step;
    return { min, max: Math.max(Math.ceil(high / step) * step, min + step), step };
  });
  protected readonly ticks = computed(() => {
    const { min, max, step } = this.range();
    return Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);
  });
  private readonly points = computed(() => this.history().map((p, i) => ({ ...p, x: this.x(i + 1), y: this.y(p.elo) })));
  protected readonly last = computed(() => this.points().at(-1)!);
  protected readonly current = computed(() => {
    const active = this.active();
    return active === null ? null : this.points()[active];
  });
  protected readonly path = computed(() => {
    const [first] = this.history();
    const start = `M${this.x(0)} ${this.y(first.elo - first.change)}`;
    return start + this.points().map(({ x, y }) => `L${x} ${y}`).join('');
  });
  protected readonly newestFirst = computed(() => [...this.history()].reverse());
  protected readonly summary = computed(() => {
    const values = this.history().map((p) => p.elo);
    return this.t().bot.chart(values.length, Math.min(...values), Math.max(...values), values.at(-1)!);
  });

  constructor() {
    this.observer.observe(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement);
  }

  ngOnDestroy() {
    this.observer.disconnect();
  }

  protected y(elo: number) {
    const { min, max } = this.range();
    return HEIGHT - PLOT.bottom - ((elo - min) / (max - min)) * (HEIGHT - PLOT.top - PLOT.bottom);
  }

  protected point(event: PointerEvent) {
    const count = this.history().length;
    const share = (event.offsetX - PLOT.left) / (this.width() - PLOT.left - PLOT.right);
    this.active.set(Math.min(Math.max(Math.round(share * count) - 1, 0), count - 1));
  }

  protected step(by: number, event: Event) {
    event.preventDefault();
    const count = this.history().length;
    this.active.update((active) => Math.min(Math.max((active ?? count) + by, 0), count - 1));
  }

  protected tipLeft(x: number) {
    return x > this.width() / 2 ? x - 142 : x + 12;
  }

  protected signed = (change: number) => (change > 0 ? `+${change}` : `${change}`);
  protected date = (iso: string) => new Date(iso);

  private x(index: number) {
    return PLOT.left + (index / this.history().length) * (this.width() - PLOT.left - PLOT.right);
  }
}
