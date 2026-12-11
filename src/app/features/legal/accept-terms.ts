import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';

import { problemMessage } from '../../core/api/problem';
import { AuthService } from '../../core/auth/auth.service';
import { I18n } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { BrandLogoComponent } from '../../shared/brand-logo/brand-logo';

/**
 * Versão nova dos termos (`/aceitar-termos`): quem já tem conta aceita antes de voltar a usar o app. Até aceitar, o
 * servidor responde 403 `terms_outdated` em tudo que não for esta tela.
 */
@Component({
  selector: 'app-accept-terms',
  imports: [BrandLogoComponent, TPipe, FormsModule, RouterLink, ButtonModule, MessageModule],
  template: `
    <div class="auth-page">
      <div class="forge-glow"></div>
      <div class="auth-card">
        <div class="brand">
          <app-brand-logo class="brand-icon" />
          <h1 class="brand-title">{{ 'auth.acceptTerms.title' | t }}</h1>
          <p class="brand-subtitle">{{ 'auth.acceptTerms.subtitle' | t }}</p>
        </div>

        @if (message(); as text) {
          <p-message severity="error" [text]="text" />
        }

        <p class="small">{{ 'auth.acceptTerms.version' | t: { version: version() ?? '…' } }}
          <a routerLink="/termos" target="_blank">{{ 'auth.acceptTerms.terms' | t }}</a> {{ 'auth.acceptTerms.and' | t }}
          <a routerLink="/privacidade" target="_blank">{{ 'auth.acceptTerms.privacy' | t }}</a>.</p>

        <label class="consent">
          <input id="acceptTerms" name="acceptTerms" type="checkbox" [(ngModel)]="accepted" />
          <span>{{ 'auth.acceptTerms.consent' | t }}</span>
        </label>

        <p-button [label]="'auth.acceptTerms.submit' | t" styleClass="full-width" [loading]="loading()" [disabled]="!accepted"
          (onClick)="accept()" />

        <div class="footer-link"><button type="button" class="link-button" (click)="leave()">{{ 'common.signOut' | t }}</button></div>
      </div>
    </div>
  `,
  styleUrl: '../auth/auth-page.scss',
  styles: `
    .link-button { background: none; border: 0; color: var(--bs-ember); font: inherit; cursor: pointer;
      min-height: var(--bs-touch); }
    a { color: var(--bs-ember); }
  `,
})
export class AcceptTermsComponent {
  private readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  accepted = false;
  readonly loading = signal(false);
  readonly message = signal<string | null>(null);
  readonly version = signal<string | null>(null);

  constructor() {
    void this.auth.config().then((config) => this.version.set(config.termsVersion)).catch(() => undefined);
  }

  async accept(): Promise<void> {
    this.loading.set(true);
    this.message.set(null);
    try {
      await this.auth.acceptTerms();
      await this.router.navigate(['/home'], { replaceUrl: true });
    } catch (error) {
      this.message.set(problemMessage(error, this.i18n.t('auth.acceptTerms.failed')));
    } finally {
      this.loading.set(false);
    }
  }

  leave(): void {
    void this.auth.logout();
  }
}
