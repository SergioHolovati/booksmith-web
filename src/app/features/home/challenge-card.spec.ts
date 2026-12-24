import { describe, expect, it } from 'vitest';

import { challengeProgress, monthName } from './challenge-card';

describe('desafio de escrita', () => {
  it('o nome do mês sai no idioma do app, sem andar por causa do fuso', () => {
    expect(monthName('2027-01', 'pt-BR')).toBe('janeiro');
    expect(monthName('2027-12', 'en-US')).toBe('December');
  });

  it('o progresso para em 100% e sem meta é zero', () => {
    expect(challengeProgress({ words: 2500, goal: 10000 })).toBe(25);
    expect(challengeProgress({ words: 12000, goal: 10000 })).toBe(100);
    expect(challengeProgress({ words: 500, goal: null })).toBe(0);
  });
});
