import { addForeignWords, grownWords, takeForeignWords } from './foreign-words';

describe('foreign words', () => {
  it('accumulates pasted words until the next save and then resets', () => {
    addForeignWords('c1', 120);
    addForeignWords('c1', 30);
    addForeignWords('c1', 0);
    addForeignWords('c2', 5);

    expect(takeForeignWords('c1')).toBe(150);
    expect(takeForeignWords('c1')).toBe(0);
    expect(takeForeignWords('c2')).toBe(5);
  });

  it('counts only what the AI added when a text is replaced', () => {
    expect(grownWords('Lia abriu a porta.', 'Lia abriu a porta do café devagar.')).toBe(3);
    expect(grownWords('Um texto bem longo aqui.', 'Curto.')).toBe(0);
  });
});
