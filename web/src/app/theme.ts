import { effect, Injectable, signal } from '@angular/core';

export type ThemeName = 'light' | 'dark';

/** public/theme.js applies the saved theme before the first paint; this only changes it. */
@Injectable({ providedIn: 'root' })
export class Theme {
  readonly name = signal<ThemeName>(document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light');

  constructor() {
    effect(() => {
      document.documentElement.dataset['theme'] = this.name();
      localStorage.setItem('theme', this.name());
    });
  }

  toggle() {
    this.name.update((name) => (name === 'dark' ? 'light' : 'dark'));
  }
}
