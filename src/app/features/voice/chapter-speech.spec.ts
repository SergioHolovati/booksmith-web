import { chapterParagraphs, speakable, speechPieces } from './chapter-speech';

describe('chapterParagraphs', () => {
  it('lê títulos e parágrafos, com menções pelo nome e sem notas de rodapé', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'heading', content: [{ type: 'text', text: 'Pelos olhos de Ana' }] },
        {
          type: 'paragraph',
          content: [
            { type: 'mention', attrs: { label: 'Lia' } },
            { type: 'text', text: ' subiu   a escada.' },
            { type: 'footnote', attrs: { text: 'Nota que não se lê' } },
          ],
        },
        { type: 'paragraph' },
        { type: 'sceneBreak' },
        { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Citação.' }] }] },
      ],
    };
    expect(chapterParagraphs(doc)).toEqual(['Pelos olhos de Ana', 'Lia subiu a escada.', 'Citação.']);
    expect(chapterParagraphs(null)).toEqual([]);
  });
});

describe('speechPieces', () => {
  it('uma fala por frase, sem perder texto', () => {
    expect(speechPieces('Curto.')).toEqual(['Curto.']);
    expect(speechPieces('Ela chegou. Ninguém viu!')).toEqual(['Ela chegou.', 'Ninguém viu!']);
    const long = 'Primeira frase aqui. Segunda frase um pouco maior! Terceira? E a última.';
    const pieces = speechPieces(long, 30);
    expect(pieces.every((p) => p.length <= 30)).toBe(true);
    expect(pieces.join(' ').replace(/\s+/g, ' ')).toBe(long);
  });

  it('frase longa demais é partida nas vírgulas', () => {
    const pieces = speechPieces('um dois três, quatro cinco seis, sete oito nove, dez', 20);
    expect(pieces).toEqual(['um dois três,', 'quatro cinco seis,', 'sete oito nove, dez']);
  });

  it('a fala do texto: travessão, reticências e aspas viram pausa ou saem', () => {
    expect(speakable('— Vamos — disse ela — agora.')).toBe('Vamos, disse ela, agora.');
    expect(speakable('- Oi.')).toBe('Oi.');
    expect(speakable('Ele foi... e voltou… Depois dormiu…')).toBe('Ele foi, e voltou. Depois dormiu.');
    expect(speakable('“Nunca”, respondeu.')).toBe('Nunca, respondeu.');
    expect(speakable('guarda-chuva')).toBe('guarda-chuva');
    expect(speakable('—')).toBe('');
  });
});
