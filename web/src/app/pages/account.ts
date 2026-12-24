import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorKey, type ErrorKey } from '../api';
import { Avatar } from '../components/avatar';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-account',
  imports: [FormsModule, Avatar],
  template: `
    <section class="card login">
      @if (api.user(); as user) { <h1 class="with-icon"><app-avatar [name]="user.username" />{{ user.username }}</h1> }
      <h2>{{ t().account.changePassword }}</h2>
      <p>{{ t().account.hint }}</p>
      <form (ngSubmit)="submit()">
        <label for="current">{{ t().account.current }}</label>
        <input id="current" name="current" type="password" autocomplete="current-password" required [(ngModel)]="current" />
        <label for="new">{{ t().account.new }}</label>
        <input id="new" name="new" type="password" autocomplete="new-password" required [(ngModel)]="next" />
        <small>{{ t().login.passwordHint }}</small>
        @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
        @if (done()) { <p class="success" role="status">{{ t().account.done }}</p> }
        <button class="button wide" [disabled]="busy()">{{ t().account.changePassword }}</button>
      </form>
    </section>
  `,
})
export class AccountPage {
  protected readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  protected current = '';
  protected next = '';
  protected readonly error = signal<ErrorKey | null>(null);
  protected readonly done = signal(false);
  protected readonly busy = signal(false);

  protected async submit() {
    this.busy.set(true);
    this.error.set(null);
    this.done.set(false);
    try {
      await this.api.changePassword(this.current, this.next);
      this.current = this.next = '';
      this.done.set(true);
    } catch (error) {
      this.error.set(errorKey(error));
    } finally {
      this.busy.set(false);
    }
  }
}
