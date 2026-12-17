import { defaultCopies } from './book-group';

describe('faz parte de', () => {
  it('vêm marcadas para levar junto só as fichas que aparecem no livro', () => {
    expect(defaultCopies(null)).toEqual([]);
    expect(defaultCopies({
      universeId: 'u', kind: 'series', name: 'Trilogia', otherBooks: [{ id: 'b2', title: 'Volume 2' }],
      sheets: [
        { id: 'lia', kind: 'character', name: 'Lia', appears: true },
        { id: 'kael', kind: 'character', name: 'Kael', appears: false },
      ],
    })).toEqual(['lia']);
  });
});
