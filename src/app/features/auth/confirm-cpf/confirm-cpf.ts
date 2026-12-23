import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { problemMessage } from '../../../core/api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { cpfDigits, formatCpf, validCpf } from '../../../core/util/cpf';
import { I18n } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';
import { BrandLogoComponent } from '../../../shared/brand-logo/brand-logo';

/**
 * Informar o CPF (`/confirmar-cpf`), opcional desde 23/12/2026: aberto pelo Perfil (ou quando o pagamento pede).
 * O servidor confere na Receita com a data de nascimento da conta. Sem CPF, a Estante mostra só obras Livre.
 */
@Component({
  selector: 'app-confirm-cpf',
  imports: [BrandLogoComponent, TPipe, FormsModule, ButtonModule, InputTextModule, MessageModule],
  template: `
    <div class="auth-page">
      <div class="forge-glow"></div>
      <div class="auth-card">
        <div class="brand">
          <app-brand-logo class="brand-icon" />
          <h1 class="brand-title">{{ 'auth.confirmCpf.title' | t }}</h1>
          <p class="brand-subtitle">{{ 'auth.confirmCpf.subtitle' | t }}</p>
        </div>

        @if (message(); as text) {
          <p-message severity="error" [text]="text" />
        }

        <form class="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="cpf">{{ 'auth.register.cpf' | t }}</label>
            <input id="cpf" name="cpf" pInputText inputmode="numeric" autocomplete="off" placeholder="000.000.000-00"
              maxlength="14" [ngModel]="cpf()" (ngModelChange)="cpf.set(format($event))" data-confirm-cpf />
            <small class="field-hint">{{ 'auth.confirmCpf.hint' | t }}</small>
            @if (cpf().length === 14 && !valid()) {
              <small class="error-text">{{ 'auth.register.cpfError' | t }}</small>
            }
          </div>
          <p-button [label]="'common.confirm' | t" type="submit" styleClass="full-width" [loading]="loading()" [disabled]="!valid()"
            data-confirm-cpf-submit />
        </form>
        <p class="small muted note">{{ 'account.confirmCpf.contactBooksmithComBr' | t: { p0: ('auth.confirmCpf.wrongBirthDate' | t) } }}</p>

        <div class="footer-link"><button type="button" class="link-button" (click)="later()" data-confirm-cpf-later>{{ 'auth.confirmCpf.agoraNao' | t }}</button></div>
      </div>
    </div>
  `,
  styleUrl: '../auth-page.scss',
  styles: `
    .link-button { background: none; border: 0; color: var(--bs-ember); font: inherit; cursor: pointer;
      min-height: var(--bs-touch); }
    .note { margin: 1rem 0 0; text-align: center; }
  `,
})
export class ConfirmCpfComponent {
  private readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly cpf = signal('');
  readonly loading = signal(false);
  readonly message = signal<string | null>(null);

  readonly format = formatCpf;

  valid(): boolean {
    return validCpf(this.cpf());
  }

  async submit(): Promise<void> {
    if (!this.valid()) {
      return;
    }
    this.loading.set(true);
    this.message.set(null);
    try {
      await this.auth.attachDocument(cpfDigits(this.cpf()));
      await this.router.navigate(['/profile'], { replaceUrl: true });
    } catch (error) {
      this.message.set(problemMessage(error, this.i18n.t('auth.confirmCpf.failed')));
    } finally {
      this.loading.set(false);
    }
  }

  /** Volta de onde veio (o CPF é opcional). */
  later(): void {
    if (history.length > 1) {
      history.back();
    } else {
      void this.router.navigate(['/home']);
    }
  }
}
