import { describe, expect, it } from 'vitest';

import { cardColors, cardTextOf, contrast } from './post-card';

describe('post-card', () => {
  it('usa a cor mais escura da marca de fundo e a que mais aparece de destaque', () => {
    const colors = cardColors(['#f2e6d0', '#1a1410', '#c0392b', '#3a3a3a']);
    expect(colors.bg).toBe('#1a1410');
    expect(colors.accent).toBe('#f2e6d0');
    expect(contrast(colors.text, colors.bg)).toBeGreaterThan(7);
  });

  it('sem cor escura na marca, o fundo fica quase preto; sem paleta, as cores do app', () => {
    expect(cardColors(['#ffcc00', '#88ccff']).bg).toBe('#0d0b0a');
    expect(cardColors([]).accent).toBe('#ea9846');
    expect(cardColors(['não é cor']).bg).toBe('#0d0b0a');
  });

  it('o texto da imagem é a frase do post ou, sem ela, a ideia', () => {
    expect(cardTextOf({ cardText: '  Uma   frase ', idea: 'Ideia' })).toBe('Uma frase');
    expect(cardTextOf({ cardText: null, idea: 'A capa\nem close' })).toBe('A capa em close');
    expect(cardTextOf({ cardText: 'x'.repeat(300), idea: '' })).toHaveLength(160);
  });
});
