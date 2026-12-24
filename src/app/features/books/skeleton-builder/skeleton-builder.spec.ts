import { describe, expect, it } from 'vitest';

import { CHAPTER_COUNTS, chosenChapters, STRUCTURES } from './skeleton-builder';

describe('esqueleto com IA', () => {
  it('cria só os marcados com título ou plano, sem espaços nas pontas', () => {
    expect(chosenChapters([
      { title: ' O farol ', plan: ' Lia acende a luz ', include: true },
      { title: 'Fora', plan: 'x', include: false },
      { title: '  ', plan: ' ', include: true },
      { title: '', plan: 'Só o plano', include: true },
    ])).toEqual([
      { title: 'O farol', plan: 'Lia acende a luz' },
      { title: '', plan: 'Só o plano' },
    ]);
  });

  it('a primeira estrutura deixa a IA escolher e as quantidades ficam entre 3 e 40', () => {
    expect(STRUCTURES[0].key).toBe('books.skeleton.estruturaLivre');
    expect(CHAPTER_COUNTS.every((n) => n >= 3 && n <= 40)).toBe(true);
  });
});
