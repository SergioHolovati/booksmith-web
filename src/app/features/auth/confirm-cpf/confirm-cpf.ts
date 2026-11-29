import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { problemMessage } from '../../../core/api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { cpfDigits, formatCpf, validCpf } from '../../../core/util/cpf';

/**
 * Informar o CPF (`/confirmar-cpf`): contas criadas antes de 29/11/2026 e as do Google, depois de completar o
 * cadastro. O servidor confere na Receita com a data de nascimento da conta; até informar, o resto do app fica fechado.
 */
@Component({
  selector: 'app-confirm-cpf',
  imports: [FormsModule, ButtonModule, InputTextModule, MessageModule],
  template: `
    <div class="auth-page">
      <div class="forge-glow"></div>
      <div class="auth-card">
        <div class="brand">
          <div class="brand-icon">⚒</div>
          <h1 class="brand-title">Confirme seu CPF</h1>
          <p class="brand-subtitle">Agora pedimos o CPF de todas as contas, para confirmar a idade de quem escreve e lê na
            Estante.</p>
        </div>

        @if (message(); as text) {
          <p-message severity="error" [text]="text" />
        }

        <form class="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="cpf">CPF</label>
            <input id="cpf" name="cpf" pInputText inputmode="numeric" autocomplete="off" placeholder="000.000.000-00"
              maxlength="14" [ngModel]="cpf()" (ngModelChange)="cpf.set(format($event))" data-confirm-cpf />
            <small class="field-hint">Conferimos na Receita Federal com a data de nascimento da sua conta. Ninguém vê o
              seu CPF.</small>
            @if (cpf().length === 14 && !valid()) {
              <small class="error-text">Confira o CPF: os números não formam um CPF válido.</small>
            }
          </div>
          <p-button label="Confirmar" type="submit" styleClass="full-width" [loading]="loading()" [disabled]="!valid()"
            data-confirm-cpf-submit />
        </form>
        <p class="small muted note">Se a data de nascimento da sua conta estiver errada, fale com o suporte pelo e-mail
          contact&#64;booksmith.com.br.</p>

        <div class="footer-link"><button type="button" class="link-button" (click)="leave()">Sair</button></div>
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
      await this.router.navigate(['/home'], { replaceUrl: true });
    } catch (error) {
      this.message.set(problemMessage(error, 'Não foi possível confirmar o CPF.'));
    } finally {
      this.loading.set(false);
    }
  }

  leave(): void {
    void this.auth.logout();
  }
}
