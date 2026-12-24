import { Component, inject, type OnInit, signal } from '@angular/core';
import { type AdminUser, Api, errorKey, type ErrorKey } from '../api';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-admin-users',
  template: `
    <div class="page">
      <section class="card">
        <h1>{{ t().admin.users }}</h1>
        <p>{{ t().admin.blockHint }}</p>
        @if (error(); as key) { <p class="error" role="alert">{{ t().errors[key] }}</p> }
        @if (reset(); as it) {
          <p class="success" role="status">{{ t().admin.newPassword(it.username) }} <code>{{ it.password }}</code></p>
        }
        <div class="scroll">
          <table>
            <thead><tr><th>{{ t().admin.user }}</th><th class="number">{{ t().admin.bots }}</th><th>{{ t().admin.status }}</th><th></th></tr></thead>
            <tbody>
              @for (user of users(); track user.id) {
                <tr>
                  <td>{{ user.username }}</td><td class="number">{{ user.botCount }}</td>
                  <td>{{ user.isAdmin ? t().admin.administrator : user.isBanned ? t().admin.blocked : t().admin.active }}</td>
                  <td class="number">
                    @if (!user.isAdmin) {
                      @if (resetting() === user.id) {
                        <button class="text-button danger" (click)="resetPassword(user)">{{ t().admin.confirmReset }}</button>
                      } @else {
                        <button class="text-button" (click)="resetting.set(user.id)" [attr.aria-label]="t().admin.resetPassword + ' ' + user.username">{{ t().admin.resetPassword }}</button>
                      }
                      @let label = user.isBanned ? t().admin.unblock : t().admin.block;
                      <button class="text-button" [class.danger]="!user.isBanned" (click)="toggle(user)" [attr.aria-label]="label + ' ' + user.username">{{ label }}</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class AdminUsersPage implements OnInit {
  private readonly api = inject(Api);
  protected readonly t = inject(I18n).t;
  protected readonly users = signal<AdminUser[]>([]);
  protected readonly error = signal<ErrorKey | null>(null);

  protected readonly resetting = signal<number | null>(null);
  protected readonly reset = signal<{ username: string; password: string } | null>(null);

  ngOnInit() {
    return this.attempt(async () => {});
  }

  protected toggle(user: AdminUser) {
    return this.attempt(() => this.api.setBanned(user.id, !user.isBanned));
  }

  protected resetPassword({ id, username }: AdminUser) {
    this.resetting.set(null);
    return this.attempt(async () => this.reset.set({ username, ...(await this.api.resetPassword(id)) }));
  }

  private async attempt(action: () => Promise<unknown>) {
    try {
      await action();
      this.users.set(await this.api.users());
      this.error.set(null);
    } catch (error) {
      this.error.set(errorKey(error));
    }
  }
}
