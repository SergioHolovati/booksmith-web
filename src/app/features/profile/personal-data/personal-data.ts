import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { firstValueFrom } from 'rxjs';

import { ProfileApi } from '../../../core/api/profile.api';
import { problemMessage } from '../../../core/api/problem';
import { Profile } from '../../../core/models/api.models';
import { TPipe } from '../../../core/i18n/t.pipe';
import { translate } from '../../../core/i18n/i18n';

/** A mesma regra do servidor: 8+ caracteres, maiúscula, minúscula, número e um de @#$%^&+=!, sem espaço. */
export const PASSWORD_RULE = /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[@#$%^&+=!])(?=\S+$).{8,}$/;

/** "1990-05-31" → "31/05/1990" (sem fuso: a data de nascimento é só a data). */
export function birthDateLabel(date: string | null): string {
  if (!date) {
    return '—';
  }
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Dados pessoais da conta logada (12/12/2026): nome, e-mail, data de nascimento e o CPF com o meio escondido, e a
 * troca de senha. Trocar o e-mail ou o CPF é pelo suporte.
 */
@Component({
  selector: 'app-personal-data',
  imports: [TPipe, FormsModule, RouterLink, ButtonModule, InputTextModule],
  templateUrl: './personal-data.html',
  styleUrl: './personal-data.scss',
})
export class PersonalDataComponent {
  private readonly api = inject(ProfileApi);
  private readonly toast = inject(MessageService);

  readonly user = input.required<Profile['user']>();

  readonly changing = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  current = '';
  next = '';
  repeat = '';

  readonly birthDateLabel = birthDateLabel;

  open(): void {
    this.current = this.next = this.repeat = '';
    this.error.set(null);
    this.changing.set(true);
  }

  cancel(): void {
    this.changing.set(false);
    this.error.set(null);
  }

  async save(): Promise<void> {
    this.error.set(null);
    if (!this.current || !this.next) {
      this.error.set(translate('account.personalData.preenchaAsSenhas'));
      return;
    }
    if (!PASSWORD_RULE.test(this.next)) {
      this.error.set(translate('account.personalData.regraDaSenha'));
      return;
    }
    if (this.next !== this.repeat) {
      this.error.set(translate('account.personalData.senhasDiferentes'));
      return;
    }
    this.saving.set(true);
    try {
      const result = await firstValueFrom(this.api.changePassword(this.current, this.next));
      this.changing.set(false);
      this.current = this.next = this.repeat = '';
      this.toast.add({
        severity: 'success',
        summary: translate('account.personalData.senhaTrocada'),
        detail: result.endedSessions > 0
          ? translate('account.personalData.outrosAparelhosSairam', { p0: result.endedSessions })
          : undefined,
      });
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.personalData.naoFoiPossivelTrocar')));
    } finally {
      this.saving.set(false);
    }
  }
}
