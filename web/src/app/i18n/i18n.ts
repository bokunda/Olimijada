import { computed, effect, Injectable, signal } from '@angular/core';
import { en } from './en';
import { sr } from './sr';

/** English defines the shape, so a missing translation is a compile error. */
export type Dictionary = typeof en;
export type Language = 'en' | 'sr';

const DICTIONARIES: Record<Language, Dictionary> = { en, sr };
const LOCALES: Record<Language, string> = { en: 'en-GB', sr: 'sr-Latn-RS' };
const STORAGE_KEY = 'language';

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly language = signal<Language>(localStorage.getItem(STORAGE_KEY) === 'sr' ? 'sr' : 'en');
  readonly t = computed(() => DICTIONARIES[this.language()]);
  readonly date = computed(() => new Intl.DateTimeFormat(LOCALES[this.language()], { dateStyle: 'medium' }));

  readonly dateTime = computed(
    () => new Intl.DateTimeFormat(LOCALES[this.language()], { dateStyle: 'medium', timeStyle: 'short' }),
  );

  private readonly relative = computed(
    () => new Intl.RelativeTimeFormat(LOCALES[this.language()], { numeric: 'auto' }),
  );

  /** "5 minutes ago" up to a week, then the date. */
  ago(iso: string): string {
    const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
    if (minutes < 60) return this.relative().format(-Math.max(minutes, 0), 'minute');
    if (minutes < 24 * 60) return this.relative().format(-Math.floor(minutes / 60), 'hour');
    const days = Math.floor(minutes / (24 * 60));
    return days < 7 ? this.relative().format(-days, 'day') : this.date().format(new Date(iso));
  }

  constructor() {
    effect(() => {
      const language = this.language();
      localStorage.setItem(STORAGE_KEY, language);
      document.documentElement.lang = language === 'sr' ? 'sr-Latn' : 'en';
    });
  }
}
