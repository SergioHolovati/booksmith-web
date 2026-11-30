import { AppearanceField, AppearanceValue } from '../../core/models/api.models';

/**
 * Leitura dos valores de um campo definido por dados (montador de personagem, construtor de universo, fichas do
 * mundo). Fica em shared porque o campo genérico (builder-field) e as features usam; features dependem de shared,
 * nunca o contrário.
 */

/** Valor que não é uma das opções do campo: texto livre ("Outro"). */
export function isCustom(field: AppearanceField, value: unknown): value is string {
  return typeof value === 'string' && value !== '' && !(field.options ?? []).some((o) => o.value === value);
}

/** O valor de um campo de escolha múltipla como lista (vazia se ainda não foi preenchido). */
export function asList(value: AppearanceValue | undefined): string[] {
  return Array.isArray(value) ? value : [];
}

/**
 * Altura digitada ("1,78", "1.8 m", "2") no formato guardado ("1.78m"); null se não for uma medida em metros de
 * 0,20 a 9,99. É a mesma regra da API.
 */
export function parseMeters(text: string): string | null {
  const match = /^\s*(\d)(?:[.,](\d{1,2}))?\s*(?:m|metros?)?\s*$/i.exec(text);
  if (!match) {
    return null;
  }
  const cents = ((match[2] ?? '') + '00').slice(0, 2);
  const value = `${match[1]}.${cents}`;
  return Number(value) < 0.2 ? null : `${value}m`;
}

/** "1.78m" como a pessoa lê: "1,78 m". */
export function formatMeters(stored: string): string {
  const match = /^(\d)\.(\d{2})m$/.exec(stored);
  return match ? `${match[1]},${match[2]} m` : stored;
}
