import { en } from './en';
import { translate } from './i18n';
import { pt } from './pt';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

describe('i18n', () => {
  it('o inglês tem exatamente as chaves do português, todas com texto', () => {
    expect(keys(en).sort()).toEqual(keys(pt).sort());
    for (const key of keys(en)) {
      const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], en);
      expect(typeof value === 'number' || (Array.isArray(value) ? value.length > 0 : String(value).trim() !== ''), key)
        .toBe(true);
    }
  });

  it('põe os valores no lugar de {nome} e mantém o que não veio', () => {
    expect(translate('home.greeting', { name: 'Lia' })).toBe('Olá, Lia');
    expect(translate('home.goal.dayWords', { day: 'seg' })).toBe('seg: {words} palavras');
  });
});
