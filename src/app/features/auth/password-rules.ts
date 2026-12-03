import type { TranslationKey } from '../../core/i18n/types';

/** Mesma regra do backend (AuthDtos.PASSWORD_PATTERN). */
export const PASSWORD_PATTERN = /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[@#$%^&+=!])(?=\S+$).{8,}$/;

/** Cada regra com a chave do texto (`auth.password.*`) e se a senha já cumpre. */
export function passwordChecks(value: string): { label: TranslationKey; ok: boolean }[] {
  return [
    { label: 'auth.password.length', ok: value.length >= 8 },
    { label: 'auth.password.upper', ok: /[A-Z]/.test(value) },
    { label: 'auth.password.lower', ok: /[a-z]/.test(value) },
    { label: 'auth.password.number', ok: /[0-9]/.test(value) },
    { label: 'auth.password.special', ok: /[@#$%^&+=!]/.test(value) },
  ];
}
