import { describe, expect, it } from 'vitest';

import { AppearanceFormDefinition, CharacterSuggestion } from '../../../core/models/api.models';
import { applyFieldValues } from '../appearance-ai';
import { sheetOf } from './character-suggestions';

const suggestion: CharacterSuggestion = {
  name: 'Celeste',
  aliases: ['Dona Celeste'],
  role: 'supporting',
  age: 'uns 70 anos',
  occupation: '',
  summary: 'Vizinha da padaria, sabe de tudo.',
  appearance: [
    { field: 'hairColor', value: 'Grisalho' },
    { field: 'apparentAge', value: 'Velhinha' },
    { field: 'height', value: '1,58' },
    { field: 'wings', value: 'azuis' },
  ],
  mentions: 3,
};

const form: AppearanceFormDefinition = {
  id: 'character-appearance',
  version: 2,
  tabs: [{
    key: 'base', label: 'Base', fields: [
      { key: 'hairColor', label: 'Cor do cabelo', type: 'color', allowCustom: true, options: [{ value: 'gray', label: 'Grisalho' }] },
      { key: 'apparentAge', label: 'Idade aparente', type: 'choice', options: [{ value: 'elderly', label: 'Idoso' }] },
      { key: 'height', label: 'Altura', type: 'meters' },
    ],
  }],
};

describe('sugestão de personagem vira ficha', () => {
  it('papel, idade e o resumo nas anotações; ocupação vazia fica de fora', () => {
    expect(sheetOf(suggestion)).toEqual({
      role: 'supporting',
      age: 'uns 70 anos',
      notes: 'Do livro (sugestão da IA): Vizinha da padaria, sabe de tudo.',
    });
  });

  it('a aparência só leva o que bate com o formulário', () => {
    expect(applyFieldValues(form, {}, suggestion.appearance)).toEqual({ hairColor: 'gray', height: '1.58m' });
  });
});
