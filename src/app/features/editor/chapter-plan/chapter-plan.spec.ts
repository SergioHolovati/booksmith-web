import { describe, expect, it } from 'vitest';

import { MAX_PLAN, normalizePlan } from './chapter-plan';

describe('plano do capítulo', () => {
  it('vazio apaga, espaços saem e o tamanho é limitado', () => {
    expect(normalizePlan('   ')).toBeNull();
    expect(normalizePlan('  Lia descobre o segredo ')).toBe('Lia descobre o segredo');
    expect(normalizePlan('a'.repeat(MAX_PLAN + 10))).toHaveLength(MAX_PLAN);
  });
});
