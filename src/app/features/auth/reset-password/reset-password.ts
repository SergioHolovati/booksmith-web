import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { problemMessage } from '../../../core/api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { PASSWORD_PATTERN, passwordChecks } from '../password-rules';
import { I18n } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';
import { BrandLogoComponent } from '../../../shared/brand-logo/brand-logo';

@Component({
  selector: 'app-reset-password',
  imports: [BrandLogoComponent, TPipe, FormsModule, RouterLink, ButtonModule, InputTextModule, MessageModule],
  template: `
    <div class="auth-page">
      <div class="forge-glow"></div>
      <div class="auth-card">
        <div class="brand">
          <app-brand-logo class="brand-icon" />
          <h1 class="brand-title">{{ 'auth.reset.title' | t }}</h1>
        </div>

        @if (!token()) {
          <p-message severity="error" [text]="'auth.reset.invalidLink' | t" />
        } @else {
          @if (message(); as text) {
            <p-message severity="error" [text]="text" />
          }
          <form class="form" (ngSubmit)="submit()">
            <div class="field">
              <label for="password">{{ 'auth.reset.newPassword' | t }}</label>
              <input id="password" name="password" type="password" pInputText autocomplete="new-password"
                [(ngModel)]="password" />
              <div class="password-rules">
                @for (rule of checks(); track rule.label) {
                  <span [class.ok]="rule.ok">
                    <i class="pi" [class.pi-check]="rule.ok" [class.pi-circle]="!rule.ok"></i> {{ rule.label | t }}
                  </span>
                }
              </div>
            </div>
            <p-button [label]="'auth.reset.submit' | t" type="submit" styleClass="full-width" [loading]="loading()"
              [disabled]="!valid()" />
          </form>
        }

        <div class="footer-link"><a routerLink="/forgot-password">{{ 'auth.reset.another' | t }}</a></div>
      </div>
    </div>
  `,
  styleUrl: '../auth-page.scss',
})
export class ResetPasswordComponent {
  private readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(MessageService);

  /** ?token= do link enviado por e-mail */
  readonly token = input<string>();

  password = '';
  readonly loading = signal(false);
  readonly message = signal<string | null>(null);

  checks() {
    return passwordChecks(this.password);
  }

  valid(): boolean {
    return PASSWORD_PATTERN.test(this.password);
  }

  async submit(): Promise<void> {
    const token = this.token();
    if (!token || !this.valid()) {
      return;
    }
    this.loading.set(true);
    this.message.set(null);
    try {
      await this.auth.resetPassword(token, this.password);
      this.toast.add({ severity: 'success', summary: this.i18n.t('auth.reset.changed'), detail: this.i18n.t('auth.reset.changedDetail') });
      await this.router.navigate(['/login']);
    } catch (error) {
      this.message.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
