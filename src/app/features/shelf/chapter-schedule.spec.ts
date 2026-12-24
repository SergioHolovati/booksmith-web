import { describe, expect, it } from 'vitest';

import { cadence, toLocalInput } from './chapter-schedule';

describe('agenda da Estante', () => {
  const chapters = [
    { id: 'c3', position: 3, title: 'Três' },
    { id: 'c2', position: 2, title: 'Dois' },
  ];

  it('o ritmo põe um capítulo a cada N dias, na ordem do livro, na hora escolhida', () => {
    const now = new Date(2026, 11, 24, 8, 0);
    expect(cadence(chapters, 7, '19:30', '2026-12-24', now)).toEqual({
      c2: '2026-12-24T19:30',
      c3: '2026-12-31T19:30',
    });
  });

  it('se a hora de hoje já passou, começa no dia seguinte', () => {
    const now = new Date(2026, 11, 24, 20, 0);
    expect(cadence(chapters, 1, '19:00', '2026-12-24', now)).toEqual({
      c2: '2026-12-25T19:00',
      c3: '2026-12-26T19:00',
    });
  });

  it('o campo do formulário fica na hora do aparelho', () => {
    expect(toLocalInput(new Date(2026, 0, 5, 7, 3))).toBe('2026-01-05T07:03');
  });
});
