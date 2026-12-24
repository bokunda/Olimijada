import { Component, computed, inject, input, type OnDestroy, signal } from '@angular/core';
import { I18n } from '../i18n/i18n';

/** When a tournament starts, and how much time is left. */
@Component({
  selector: 'app-countdown',
  template: `
    <span class="icon" aria-hidden="true">schedule</span>
    <time [attr.datetime]="to()">{{ i18n.dateTime().format(date()) }}</time>,
    <b>{{ left() ? t().tournament.startsIn(left()) : t().tournament.startsNow }}</b>
  `,
  styles: `
    .icon { margin-right: 4px; font-size: 18px; vertical-align: -3px; }
    b { font-variant-numeric: tabular-nums; }
  `,
})
export class Countdown implements OnDestroy {
  readonly to = input.required<string>();
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  private readonly now = signal(Date.now());
  private readonly timer = setInterval(() => this.now.set(Date.now()), 1000);

  protected readonly date = computed(() => new Date(this.to()));
  /** The two largest units, such as "2 d 5 h" or "4 min 10 s". Empty when the time has come. */
  protected readonly left = computed(() => {
    const seconds = Math.ceil((this.date().getTime() - this.now()) / 1000);
    if (seconds <= 0) return '';
    const parts = [
      [Math.floor(seconds / 86400), 'd'],
      [Math.floor(seconds / 3600) % 24, 'h'],
      [Math.floor(seconds / 60) % 60, 'min'],
      [seconds % 60, 's'],
    ] as const;
    const first = parts.findIndex(([value]) => value > 0);
    return parts.slice(first, first + 2).map(([value, unit]) => `${value} ${unit}`).join(' ');
  });

  ngOnDestroy() {
    clearInterval(this.timer);
  }
}
