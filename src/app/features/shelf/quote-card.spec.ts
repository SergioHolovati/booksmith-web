import { cardFileName, cardLink, cardQuote, fitQuote, wrapLines } from './quote-card';

/** Cada caractere mede 10 px por ponto de tamanho / 10 (tamanho 40 → 40 px por caractere). */
const measure = (s: string) => s.length * 10;

describe('quote card', () => {
  it('cleans the quote and cuts long ones at a whole word', () => {
    expect(cardQuote('  “O mar   devolveu\n o caderno.”  ')).toBe('O mar devolveu o caderno.');
    const long = cardQuote('palavra '.repeat(60), 50);
    expect(long.length).toBeLessThanOrEqual(50);
    expect(long.endsWith('palavra…')).toBe(true);
  });

  it('wraps words without breaking them', () => {
    expect(wrapLines('um dois tres quatro', 90, measure)).toEqual(['um dois', 'tres', 'quatro']);
    expect(wrapLines('palavragrande', 50, measure)).toEqual(['palavragrande']);
  });

  it('picks the biggest size that fits the height', () => {
    const sized = (s: string, size: number) => s.length * size * 0.5;
    const short = fitQuote('Curto.', 900, 600, sized);
    expect(short.size).toBe(76);
    const long = fitQuote('texto longo '.repeat(40), 900, 600, sized);
    expect(long.size).toBeLessThan(76);
    expect(long.lines.length * long.size * 1.4).toBeLessThanOrEqual(600);
  });

  it('links to the chapter with the card origin', () => {
    expect(cardLink('https://booksmith.com.br/', 'o-farol-abc123', 3))
      .toBe('https://booksmith.com.br/estante/obra/o-farol-abc123/3?utm_source=card&utm_campaign=citacao&utm_content=o-farol-abc123');
  });

  it('names the file after the title', () => {
    expect(cardFileName('A Guardiã do Farol!')).toBe('a-guardia-do-farol-booksmith.png');
    expect(cardFileName('???')).toBe('trecho-booksmith.png');
  });
});
