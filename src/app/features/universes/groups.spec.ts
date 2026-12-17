import { groupHasCast, groupHasWorld, groupIcon, isGroup } from './groups';

describe('agrupamentos', () => {
  it('o caderno do livro avulso não é agrupamento', () => {
    expect(isGroup('book')).toBe(false);
    expect(isGroup('collection')).toBe(true);
    expect(isGroup(null)).toBe(false);
  });

  it('a coleção não tem personagens; só o universo tem o construtor do mundo', () => {
    expect(groupHasCast('collection')).toBe(false);
    expect(groupHasCast('series')).toBe(true);
    expect(groupHasWorld('series')).toBe(false);
    expect(groupHasWorld('universe')).toBe(true);
    expect(groupIcon('collection')).toBe('pi-th-large');
  });
});
