import { chapterParagraphs, speechPieces } from './chapter-speech';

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
  it('parágrafo curto fica inteiro; longo é partido nas frases sem perder texto', () => {
    expect(speechPieces('Curto.')).toEqual(['Curto.']);
    const long = 'Primeira frase aqui. Segunda frase um pouco maior! Terceira? E a última.';
    const pieces = speechPieces(long, 30);
    expect(pieces.every((p) => p.length <= 30)).toBe(true);
    expect(pieces.join(' ').replace(/\s+/g, ' ')).toBe(long);
  });

  it('frase longa demais é partida nas vírgulas', () => {
    const pieces = speechPieces('um dois três, quatro cinco seis, sete oito nove, dez', 20);
    expect(pieces).toEqual(['um dois três,', 'quatro cinco seis,', 'sete oito nove, dez']);
  });
});
