import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, errorKey, type ErrorKey } from '../api';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <section class="card login">
      <h1>{{ t().login.welcome }}</h1>
      @if (ended()) { <p class="error" role="alert">{{ t().login.ended }}</p> }
      <div class="tabs">
        <button (click)="show(false)" [attr.aria-pressed]="!signingUp()">{{ t().login.logIn }}</button>
        <button (click)="show(true)" [attr.aria-pressed]="signingUp()">{{ t().login.signUp }}</button>
      </div>
      <form (ngSubmit)="submit()">
        <label for="username">{{ t().login.username }}</label>
        <input id="username" name="username" autocomplete="username" autocapitalize="none" required [(ngModel)]="username" />
        @if (signingUp()) { <small>{{ t().login.usernameHint }}</small> }

        <label for="password">{{ t().login.password }}</label>
        <input id="password" name="password" type="password" required [(ngModel)]="password"
          [autocomplete]="signingUp() ? 'new-password' : 'current-password'" />
        @if (signingUp()) {
          <small>{{ t().login.passwordHint }}</small>
          <label for="invite">{{ t().login.inviteCode }}</label>
          <input id="invite" name="invite" autocomplete="off" required [(ngModel)]="inviteCode" />
        }

        @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
        <button class="button wide" [disabled]="busy()">{{ signingUp() ? t().login.signUp : t().login.logIn }}</button>
      </form>
    </section>
  `,
})
export class LoginPage {
  readonly returnTo = input<string>();
  /** Set when the user was logged out because the session ended. */
  readonly ended = input<string>();

  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly t = inject(I18n).t;

  protected username = '';
  protected password = '';
  protected inviteCode = '';
  protected readonly signingUp = signal(false);
  protected readonly error = signal<ErrorKey | null>(null);
  protected readonly busy = signal(false);

  protected show(signingUp: boolean) {
    this.signingUp.set(signingUp);
    this.error.set(null);
  }

  protected async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      const { username, password, inviteCode } = this;
      await this.api.signIn(this.signingUp() ? { username, password, inviteCode } : { username, password });
      await this.router.navigateByUrl(this.returnTo() ?? '/');
    } catch (error) {
      this.error.set(errorKey(error));
    } finally {
      this.busy.set(false);
    }
  }
}
