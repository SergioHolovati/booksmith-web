import { Component, ElementRef, OnDestroy, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { problemMessage, problemOf } from '../../../core/api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { mfaState } from '../mfa-challenge/mfa-challenge';
import { renderTurnstile } from '../../../core/auth/turnstile';
import { TPipe } from '../../../core/i18n/t.pipe';
import { LanguagePickerComponent } from '../../../core/i18n/language-picker';
import { I18n } from '../../../core/i18n/i18n';
import type { TranslationKey } from '../../../core/i18n/types';
import { BrandLogoComponent } from '../../../shared/brand-logo/brand-logo';

/** O ?error= da volta do Google, pela chave do texto. */
const GOOGLE_ERRORS: Record<string, TranslationKey> = {
  google: 'auth.login.googleErrors.google',
  google_email_not_verified: 'auth.login.googleErrors.emailNotVerified',
  google_invite_required: 'auth.login.googleErrors.inviteRequired',
  google_account_exists: 'auth.login.googleErrors.accountExists',
};

@Component({
  selector: 'app-login',
  imports: [BrandLogoComponent, FormsModule, RouterLink, ButtonModule, InputTextModule, MessageModule, TPipe, LanguagePickerComponent],
  templateUrl: './login.html',
  styleUrl: '../auth-page.scss',
})
export class LoginComponent implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  /** ?error= vindo do fluxo do Google */
  readonly error = input<string>();
  /** ?email= vindo da confirmação do e-mail */
  readonly email = input<string>();
  /** ?motivo= quando o app saiu sozinho: 30 min sem uso (inatividade) ou sessão vencida (sessao) */
  readonly motivo = input<string>();

  address = '';
  password = '';
  readonly loading = signal(false);
  readonly message = signal<string | null>(null);
  /** Depois de 3 senhas erradas, o servidor pede o desafio anti-robô: a chave dele, e o token quando passa. */
  readonly captchaSiteKey = signal<string | null>(null);
  readonly captchaToken = signal<string | null>(null);
  private readonly captchaBox = viewChild<ElementRef<HTMLElement>>('captcha');
  private captchaWidget: { reset: () => void; remove: () => void } | null = null;

  constructor() {
    queueMicrotask(() => {
      this.address = this.email() ?? '';
    });
  }

  endedNotice(): string | null {
    const reason = this.motivo();
    if (reason === 'inatividade') {
      return this.i18n.t('auth.login.saiuPorInatividade');
    }
    return reason === 'sessao' ? this.i18n.t('auth.login.sessaoTerminou') : null;
  }

  googleError(): string | null {
    const code = this.error();
    return code ? this.i18n.t(GOOGLE_ERRORS[code] ?? GOOGLE_ERRORS['google']) : null;
  }

  async loginWithForm(): Promise<void> {
    this.message.set(null);
    this.loading.set(true);
    try {
      await this.auth.login(this.address.trim(), this.password, this.captchaToken() ?? undefined);
      await this.router.navigate(['/home']);
    } catch (error) {
      const problem = problemOf(error);
      // O token do desafio vale uma vez só: a próxima tentativa resolve outro
      this.captchaToken.set(null);
      this.captchaWidget?.reset();
      if (problem?.code === 'captcha_required' && problem.siteKey) {
        this.message.set(problem.detail ?? null);
        await this.showCaptcha(problem.siteKey);
        return;
      }
      if (problem?.code === 'mfa_required') {
        // Senha certa e verificação em duas etapas ligada: a tela do código
        await this.router.navigate(['/verificacao'], { state: mfaState(problem) });
        return;
      }
      if (problem?.code === 'email_not_verified') {
        // Senha certa, e-mail sem confirmar: leva para a tela do código e pede um novo
        await this.router.navigate(['/verificar-email'], { queryParams: { email: this.address.trim(), sent: '0' } });
        return;
      }
      this.message.set(problemMessage(error, this.i18n.t('auth.login.failed')));
    } finally {
      this.loading.set(false);
    }
  }

  private async showCaptcha(siteKey: string): Promise<void> {
    if (this.captchaSiteKey() === siteKey && this.captchaWidget) {
      return;
    }
    this.captchaSiteKey.set(siteKey);
    // Espera o quadro do desafio aparecer na tela
    await new Promise((resolve) => setTimeout(resolve));
    const box = this.captchaBox()?.nativeElement;
    if (!box) {
      return;
    }
    try {
      this.captchaWidget = await renderTurnstile(box, siteKey, (token) => this.captchaToken.set(token));
    } catch {
      this.message.set(this.i18n.t('auth.login.captchaFailed'));
    }
  }

  ngOnDestroy(): void {
    this.captchaWidget?.remove();
  }

  loginWithGoogle(): void {
    this.auth.loginWithGoogle();
  }
}
