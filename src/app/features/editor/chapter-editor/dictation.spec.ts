import { dictationPieces } from './dictation';

describe('dictationPieces', () => {
  it('turns spoken punctuation into marks and capitalizes new sentences', () => {
    expect(dictationPieces('ela abriu a porta vírgula olhou o mar ponto final depois saiu', 'pt', '')).toEqual([
      { kind: 'text', text: 'Ela abriu a porta, olhou o mar. Depois saiu' },
    ]);
  });

  it('continues the sentence with a space when the cursor is after a word', () => {
    expect(dictationPieces('e voltou ponto de interrogação', 'pt', 'Ela saiu')).toEqual([
      { kind: 'text', text: ' e voltou?' },
    ]);
  });

  it('breaks paragraphs on "novo parágrafo"', () => {
    expect(dictationPieces('fim ponto final novo parágrafo outro dia', 'pt', 'Era o')).toEqual([
      { kind: 'text', text: ' fim.' },
      { kind: 'paragraph' },
      { kind: 'text', text: 'Outro dia' },
    ]);
  });

  it('understands English punctuation', () => {
    expect(dictationPieces('she left comma slowly period', 'en', '')).toEqual([
      { kind: 'text', text: 'She left, slowly.' },
    ]);
  });
});
