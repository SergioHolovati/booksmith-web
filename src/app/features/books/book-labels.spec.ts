import { GENRE_FAMILIES, GENRE_LABEL, castLabel, hasCast, hasPlotIdeas, hasPlotTools, isPoetry, timelineLabel } from './book-labels';

describe('tipos de livro', () => {
  it('cada tipo está em uma família, e só uma', () => {
    const listed = GENRE_FAMILIES.flatMap((f) => f.genres);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual(Object.keys(GENRE_LABEL).sort());
  });

  it('a vida real chama os personagens de pessoas e a linha do tempo de cronologia', () => {
    expect(castLabel('BIOGRAPHY')).toBe('Pessoas');
    expect(timelineLabel('MEMOIR')).toBe('Cronologia');
    expect(castLabel('FICTION')).toBe('Personagens');
  });

  it('poema e receita não têm personagens; as ideias de enredo são só da ficção', () => {
    expect(hasCast('POETRY')).toBe(false);
    expect(hasCast('RECIPES')).toBe(false);
    expect(hasPlotTools('BIOGRAPHY')).toBe(true);
    expect(hasPlotIdeas('BIOGRAPHY')).toBe(false);
    expect(hasPlotIdeas('FICTION')).toBe(true);
    expect(isPoetry('CORDEL')).toBe(true);
  });
});
