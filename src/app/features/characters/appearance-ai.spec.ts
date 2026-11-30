import { describe, expect, it } from 'vitest';

import { AppearanceFormDefinition } from '../../core/models/api.models';
import { parseMeters } from '../../shared/builder/field-values';
import { aiPrompt, applyAiAnswer } from './appearance-ai';

const form: AppearanceFormDefinition = {
  id: 'character-appearance',
  version: 2,
  tabs: [
    {
      key: 'base',
      label: 'Base',
      fields: [
        { key: 'species', label: 'Espécie', type: 'choice', allowCustom: true, options: [{ value: 'human', label: 'Humano' }, { value: 'elf', label: 'Elfo' }] },
        { key: 'apparentAge', label: 'Idade aparente', type: 'choice', options: [{ value: 'adult', label: 'Adulto' }] },
        { key: 'height', label: 'Altura', type: 'meters' },
        { key: 'shoulders', label: 'Ombros', type: 'choice', allowCustom: true, options: [{ value: 'broad', label: 'Largos' }] },
      ],
    },
    {
      key: 'face',
      label: 'Rosto',
      fields: [
        { key: 'marks', label: 'Marcas', type: 'multi', options: [{ value: 'freckles', label: 'Sardas' }, { value: 'scar', label: 'Cicatriz' }] },
        { key: 'notes', label: 'Detalhe', type: 'text' },
      ],
    },
    {
      key: 'mind',
      label: 'Jeito',
      group: 'personality',
      fields: [
        { key: 'introExtro', label: 'Energia social', type: 'scale', min: 1, max: 5, poles: ['Introvertido', 'Extrovertido'] },
        { key: 'notes2', label: 'Detalhe', type: 'text' },
      ],
    },
  ],
};

describe('ficha para outra IA', () => {
  it('lista cada campo com as opções e separa rótulos repetidos pela aba', () => {
    const text = aiPrompt(form, 'Lia');
    expect(text).toContain('"Lia"');
    expect(text).toContain('Espécie: [uma destas: Humano | Elfo (ou escreva com suas palavras)]');
    expect(text).toContain('Altura: [em metros, ex.: 1,78]');
    expect(text).toContain('Rosto › Detalhe:');
    expect(text).toContain('Jeito › Detalhe:');
    expect(text).toContain('Energia social: [um número de 1 a 5 (1 = Introvertido, 5 = Extrovertido)]');
  });

  it('lê a resposta colada, aceita acento e caixa diferentes e lista o que não entrou', () => {
    const answer = [
      '**Espécie:** elfo',
      '- Idade aparente: Adulto.',
      'Altura: 1,82 m',
      'Ombros: largos de nadador',
      'Marcas: sardas, cicatriz',
      'Rosto › Detalhe: pinta no queixo',
      'Energia social: 2',
      'Cor da asa: azul',
      'Idade aparente: [uma destas: Adulto]',
      'Comentário sem dois pontos',
    ].join('\n');
    const result = applyAiAnswer(form, { notes2: 'mantido' }, answer);
    expect(result.values).toEqual({
      species: 'elf',
      apparentAge: 'adult',
      height: '1.82m',
      shoulders: 'largos de nadador',
      marks: ['freckles', 'scar'],
      notes: 'pinta no queixo',
      introExtro: 2,
      notes2: 'mantido',
    });
    expect(result.ignored).toEqual(['Cor da asa: azul']);
  });

  it('opção que não existe num campo sem texto livre não entra', () => {
    const result = applyAiAnswer(form, {}, 'Idade aparente: Ancião\nAltura: alta');
    expect(result.values).toEqual({});
    expect(result.ignored).toHaveLength(2);
  });
});

describe('altura em metros', () => {
  it.each([
    ['1,78', '1.78m'],
    ['1.8 m', '1.80m'],
    ['2', '2.00m'],
    ['0,45 metros', '0.45m'],
  ])('%s vira %s', (typed, stored) => expect(parseMeters(typed)).toBe(stored));

  it.each(['alta', '178', '12', '0,1', '1,789'])('%s não é altura', (typed) => expect(parseMeters(typed)).toBeNull());
});
