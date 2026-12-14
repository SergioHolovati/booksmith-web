import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { MfaApi } from '../../../core/api/mfa.api';
import { ProfileApi } from '../../../core/api/profile.api';
import { problemMessage, problemOf } from '../../../core/api/problem';
import { AuthService, startGoogle } from '../../../core/auth/auth.service';
import { Profile } from '../../../core/models/api.models';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

/** O que a volta do Google ({@code /profile?google=}) quer dizer. */
export const LINK_RESULTS: Record<string, { severity: 'success' | 'warn' | 'error'; text: string }> = {
  linked: { severity: 'success', text: translate('account.googleAccount.prontoAgoraVoceTambem') },
  in_use: { severity: 'error', text: translate('account.googleAccount.essaContaGoogleJa') },
  expired: { severity: 'warn', text: translate('account.googleAccount.oPedidoVenceuAntes') },
  email_not_verified: { severity: 'error', text: translate('account.googleAccount.oEMailDessa') },
};

/**
 * Cartão "Entrar com Google" no perfil: mostra se a conta está ligada (e a qual conta Google), liga pelo Google
 * (vale para quem se cadastrou com e-mail e senha, mesmo com outra conta Google; com a verificação em duas etapas,
 * pede um código antes) e desliga (só com senha). Conta só do Google pode criar uma senha pelo link do e-mail.
 */
@Component({
  selector: 'app-google-account',
  imports: [TPipe, FormsModule, ButtonModule, ConfirmDialogModule, InputTextModule, MessageModule],
  providers: [ConfirmationService],
  template: `
    <section class="glass-card google-account" data-google-account>
      <div class="head">
        <i class="pi pi-google" aria-hidden="true"></i>
        <div>
          <h3>{{ 'account.googleAccount.entrarComGoogle' | t }}</h3>
          @if (user().googleLinked) {
            <p class="muted small" data-google-status>
              {{ 'account.googleAccount.ligado' | t: { p0: (user().googleEmail ? ('account.googleAccount.aConta' | t) + user().googleEmail : '') } }}
            </p>
          } @else {
            <p class="muted small" data-google-status>{{ 'account.googleAccount.naoLigadoLiguePara' | t }}</p>
          }
        </div>
      </div>

      @if (result(); as r) {
        <p-message [severity]="r.severity" [text]="r.text" styleClass="block-message" data-google-result />
      }
      @if (error(); as text) {
        <p-message severity="error" [text]="text" styleClass="block-message" />
      }
      @if (notice(); as text) {
        <p-message severity="success" [text]="text" styleClass="block-message" data-google-notice />
      }

      @if (user().googleLinked) {
        @if (user().hasPassword) {
          <p-button [label]="'account.googleAccount.desligarDoGoogle' | t" severity="secondary" [outlined]="true" [loading]="busy()"
            (onClick)="confirmUnlink()" />
        } @else {
          <p class="muted small">{{ 'account.googleAccount.suaContaSoEntra' | t }}</p>
          <p-button [label]="'account.googleAccount.criarSenha' | t" icon="pi pi-key" severity="secondary" [outlined]="true" [loading]="busy()"
            (onClick)="createPassword()" />
        }
      } @else if (askCode()) {
        <p class="small">{{ 'account.googleAccount.paraLigarOutroJeito' | t }}</p>
        <p-button [label]="'account.googleAccount.enviarCodigoPorE' | t" icon="pi pi-envelope" [text]="true" (onClick)="sendCode()" />
        <div class="field">
          <label for="google-link-code" class="field-label">{{ 'account.googleAccount.codigo' | t }}</label>
          <input id="google-link-code" pInputText inputmode="numeric" autocomplete="one-time-code" maxlength="7"
            [(ngModel)]="code" />
        </div>
        <div class="row">
          <p-button [label]="'account.googleAccount.cancelar' | t" severity="secondary" [text]="true" (onClick)="askCode.set(false)" />
          <p-button [label]="'account.googleAccount.continuarNoGoogle' | t" icon="pi pi-google" [loading]="busy()" [disabled]="!code.trim()"
            (onClick)="link()" />
        </div>
      } @else {
        <p-button [label]="'account.googleAccount.ligarAoGoogle' | t" icon="pi pi-google" [loading]="busy()" (onClick)="link()" />
      }
    </section>
    <p-confirmdialog [style]="{ width: 'min(420px, calc(100vw - 32px))' }" />
  `,
  styles: `
    .google-account { display: flex; flex-direction: column; gap: .75rem; padding: 1rem; margin-bottom: 1rem; }
    .head { display: flex; gap: .75rem; align-items: flex-start; }
    .head .pi { font-size: 1.3rem; margin-top: .2rem; color: var(--bs-ember); }
    h3 { margin: 0; }
    p { margin: .2rem 0 0; overflow-wrap: anywhere; }
    p-button { align-self: flex-start; }
    .field { display: flex; flex-direction: column; gap: .3rem; }
    .row { display: flex; gap: .5rem; flex-wrap: wrap; }
  `,
})
export class GoogleAccountComponent {
  private readonly api = inject(ProfileApi);
  private readonly mfa = inject(MfaApi);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmationService);

  readonly user = input.required<Profile['user']>();
  /** ?google= da volta do Google */
  readonly outcome = input<string | undefined>();
  readonly changed = output<void>();

  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  /** Com a verificação em duas etapas, ligar o Google pede um código. */
  readonly askCode = signal(false);
  code = '';
  readonly result = computed(() => {
    const code = this.outcome();
    return code ? (LINK_RESULTS[code] ?? LINK_RESULTS['expired']) : null;
  });

  /** Pede o tíquete (com o código, se a conta tem MFA) e vai ao Google; a volta cai em /profile?google=... */
  async link(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const code = this.askCode() ? this.code.trim() : null;
      const { ticket } = await firstValueFrom(this.api.startGoogleLink(code));
      // No app Android, abre no navegador do celular e volta ao app (startGoogle)
      await startGoogle(new URLSearchParams({ link: ticket }));
      this.busy.set(false); // no app, a página fica (o Google abriu no navegador do celular)
      this.busy.set(false); // no app, a página fica (o Google abriu no navegador)
    } catch (error) {
      if (problemOf(error)?.code === 'mfa_code_invalid' && !this.askCode()) {
        this.askCode.set(true);
      } else {
        this.error.set(problemMessage(error, translate('account.googleAccount.naoFoiPossivelLigar')));
      }
      this.busy.set(false);
    }
  }

  async sendCode(): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.mfa.sendCode());
      this.notice.set(translate('account.googleAccount.enviamosUmCodigoPara', { p0: this.user().email }));
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.googleAccount.naoFoiPossivelEnviar')));
    }
  }

  /** Conta só do Google: o link de criar senha vai para o e-mail da conta (o mesmo de "Esqueceu a senha?"). */
  async createPassword(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.forgotPassword(this.user().email);
      this.notice.set(translate('account.googleAccount.mandamosParaUmLink', { p0: this.user().email }));
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.googleAccount.naoFoiPossivelEnviar2')));
    } finally {
      this.busy.set(false);
    }
  }

  confirmUnlink(): void {
    this.confirm.confirm({
      header: translate('account.googleAccount.desligarDoGoogle2'),
      message: translate('account.googleAccount.voceVaiEntrarSo'),
      acceptLabel: translate('account.googleAccount.desligar'),
      rejectLabel: translate('account.googleAccount.cancelar'),
      accept: () => void this.unlink(),
    });
  }

  private async unlink(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.unlinkGoogle());
      this.changed.emit();
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.googleAccount.naoFoiPossivelDesligar')));
    } finally {
      this.busy.set(false);
    }
  }
}
