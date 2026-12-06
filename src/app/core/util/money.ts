import { appLocale } from '../i18n/i18n';

/** Centavos em reais, no formato brasileiro ("R$ 1.234,56"). */
export function brl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
}

/** Um número de créditos no formato do idioma ("1.250" ou "1,250"), sem moeda: crédito não é dinheiro. */
export function count(credits: number): string {
  return credits.toLocaleString(appLocale());
}
