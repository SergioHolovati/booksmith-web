import { describe, expect, it } from 'vitest';

import { PASSWORD_RULE, birthDateLabel } from './personal-data';

describe('dados pessoais', () => {
  it('mostra a data de nascimento no formato brasileiro', () => {
    expect(birthDateLabel('1990-05-31')).toBe('31/05/1990');
    expect(birthDateLabel(null)).toBe('—');
  });

  it('segue a regra de senha do servidor', () => {
    expect(PASSWORD_RULE.test('Senha@123')).toBe(true);
    expect(PASSWORD_RULE.test('senha123')).toBe(false);
    expect(PASSWORD_RULE.test('Senha @123')).toBe(false);
  });
});
