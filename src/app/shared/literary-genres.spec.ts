import { genreLabel, mergeFandoms, toggleGenre } from './literary-genres';

describe('gêneros e fandoms', () => {
  it('marca até 3 gêneros e desmarca ao tocar de novo', () => {
    let chosen = toggleGenre([], 'romance');
    chosen = toggleGenre(chosen, 'horror');
    chosen = toggleGenre(chosen, 'fantasy');
    expect(toggleGenre(chosen, 'drama')).toEqual(['romance', 'horror', 'fantasy']);
    expect(toggleGenre(chosen, 'horror')).toEqual(['romance', 'fantasy']);
  });

  it('dá nome aos gêneros conhecidos e deixa o resto como veio', () => {
    expect(genreLabel('scifi')).toBe('Ficção científica');
    expect(genreLabel('outro')).toBe('outro');
  });

  it('põe os fandoms da Estante antes dos sugeridos, sem repetir', () => {
    expect(mergeFandoms([' harry potter', 'Wicked'], ['Harry Potter', 'Marvel'])).toEqual(['harry potter', 'Wicked', 'Marvel']);
  });
});
