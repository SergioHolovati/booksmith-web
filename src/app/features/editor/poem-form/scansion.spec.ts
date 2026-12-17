import { checkPoem, nuclei, poemOf, poeticSyllables, rhymeKey, stressIndex } from './scansion';

describe('escansão', () => {
  it('separa os núcleos com ditongos, hiatos e o u mudo do qu/gu', () => {
    expect(nuclei('palmeiras').length).toBe(3);
    expect(nuclei('coração').length).toBe(3);
    expect(nuclei('rainha').length).toBe(3);
    expect(nuclei('juiz').length).toBe(2);
    expect(nuclei('quero').length).toBe(2);
    expect(nuclei('muito').length).toBe(2);
  });

  it('acha a tônica pelo acento ou pela regra', () => {
    expect(stressIndex('sabiá')).toBe(2);
    expect(stressIndex('casa')).toBe(0);
    expect(stressIndex('amor')).toBe(1);
    expect(stressIndex('lâmpada')).toBe(0);
  });

  it('conta as sílabas poéticas com elisão, até a última tônica', () => {
    expect(poeticSyllables('Amor é fogo que arde sem se ver')).toBe(10);
    expect(poeticSyllables('É ferida que dói, e não se sente;')).toBe(10);
    expect(poeticSyllables('Minha terra tem palmeiras,')).toBe(7);
    expect(poeticSyllables('Onde canta o Sabiá;')).toBe(7);
  });

  it('rima da tônica até o fim, sem acento', () => {
    expect(rhymeKey('o meu amor')).toBe(rhymeKey('a minha dor'));
    expect(rhymeKey('coração')).toBe(rhymeKey('na mão'));
    expect(rhymeKey('palmeiras')).not.toBe(rhymeKey('sabiá'));
  });

  it('confere a sextilha: seis versos de sete sílabas, rimando os pares', () => {
    const poem = [[
      'Minha terra tem palmeiras',
      'onde canta o sabiá',
      'as aves que aqui gorjeiam',
      'não gorjeiam como lá',
      'nosso céu tem mais estrelas',
      'nossas várzeas têm mais flores',
    ]];
    const check = checkPoem(poem, { stanzas: [], stanza: 6, meter: [7], rhyme: ['xAxAxA'] });
    expect(check.stanzas[0].scheme).toBe('xAxAxA');
    expect(check.stanzas[0].verses[3].rhymeOk).toBe(true);
    expect(check.issues).toContainEqual({ kind: 'rhyme', stanza: 1, verse: 6, with: 2, scheme: 'xAxAxA' });
    expect(check.issues.some((i) => i.kind === 'verses')).toBe(false);
  });

  it('o soneto pede quatro estrofes', () => {
    const check = checkPoem([['a', 'b', 'c', 'd']], { stanzas: [4, 4, 3, 3], stanza: 0, meter: [10], rhyme: [] });
    expect(check.issues[0]).toEqual({ kind: 'stanzas', found: 1, expected: 4 });
  });

  it('cada parágrafo é uma estrofe e cada quebra, um verso', () => {
    const poem = poemOf({
      content: [
        { type: 'heading', content: [{ type: 'text', text: 'Título' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'um' }, { type: 'hardBreak' }, { type: 'text', text: 'dois ' }] },
        { type: 'paragraph' },
        { type: 'paragraph', content: [{ type: 'text', text: 'três' }] },
      ],
    });
    expect(poem).toEqual([['um', 'dois'], ['três']]);
  });
});
