import { normalizeSpoken, parseVoiceCommand } from './voice-parse';

const book = { chapters: 10, current: 4 };
const read = (from: number, to: number) => ({ action: 'read', from, to });

describe('parseVoiceCommand', () => {
  it('entende os pedidos de leitura comuns em português', () => {
    expect(parseVoiceCommand('Leia os dois últimos capítulos pra mim', 'pt', book)).toEqual(read(9, 10));
    expect(parseVoiceCommand('leia o último capítulo', 'pt', book)).toEqual(read(10, 10));
    expect(parseVoiceCommand('lê o capítulo três', 'pt', book)).toEqual(read(3, 3));
    expect(parseVoiceCommand('leia o terceiro capítulo', 'pt', book)).toEqual(read(3, 3));
    expect(parseVoiceCommand('leia os capítulos 2 a 5', 'pt', book)).toEqual(read(2, 5));
    expect(parseVoiceCommand('leia do capítulo 7 em diante', 'pt', book)).toEqual(read(7, 10));
    expect(parseVoiceCommand('leia a partir do capítulo 8', 'pt', book)).toEqual(read(8, 10));
    expect(parseVoiceCommand('leia os 3 primeiros capítulos', 'pt', book)).toEqual(read(1, 3));
    expect(parseVoiceCommand('leia o livro todo', 'pt', book)).toEqual(read(1, 10));
    expect(parseVoiceCommand('leia este capítulo', 'pt', book)).toEqual(read(4, 4));
    expect(parseVoiceCommand('leia pra mim', 'pt', book)).toEqual(read(4, 4));
    expect(parseVoiceCommand('leia', 'pt', { chapters: 3, current: null })).toEqual(read(1, 1));
  });

  it('controles da leitura e abrir capítulo', () => {
    expect(parseVoiceCommand('Pare de ler.', 'pt', book)?.action).toBe('stop');
    expect(parseVoiceCommand('pausa', 'pt', book)?.action).toBe('pause');
    expect(parseVoiceCommand('continua', 'pt', book)?.action).toBe('resume');
    expect(parseVoiceCommand('próximo capítulo', 'pt', book)?.action).toBe('next');
    expect(parseVoiceCommand('volta um capítulo', 'pt', book)?.action).toBe('previous');
    expect(parseVoiceCommand('abre o capítulo 6', 'pt', book)).toEqual({ action: 'open', from: 6, to: 6 });
  });

  it('em inglês', () => {
    expect(parseVoiceCommand('Read the last two chapters', 'en', book)).toEqual(read(9, 10));
    expect(parseVoiceCommand('read chapter 2', 'en', book)).toEqual(read(2, 2));
    expect(parseVoiceCommand('read chapters 2 to 4', 'en', book)).toEqual(read(2, 4));
    expect(parseVoiceCommand('read from chapter 9', 'en', book)).toEqual(read(9, 10));
    expect(parseVoiceCommand('read the whole book', 'en', book)).toEqual(read(1, 10));
    expect(parseVoiceCommand('stop', 'en', book)?.action).toBe('stop');
    expect(parseVoiceCommand('open chapter 3', 'en', book)).toEqual({ action: 'open', from: 3, to: 3 });
  });

  it('capítulo que não existe ou frase livre ficam para a IA (null)', () => {
    expect(parseVoiceCommand('leia o capítulo 12', 'pt', book)).toBeNull();
    expect(parseVoiceCommand('leia os capítulos 5 a 2', 'pt', book)).toBeNull();
    expect(parseVoiceCommand('lê pra mim aquele capítulo do farol', 'pt', book)).toBeNull();
    expect(parseVoiceCommand('apague o capítulo 2', 'pt', book)).toBeNull();
    expect(parseVoiceCommand('', 'pt', book)).toBeNull();
    expect(parseVoiceCommand('leia o capítulo 1', 'pt', { chapters: 0, current: null })).toBeNull();
  });
});

describe('normalizeSpoken', () => {
  it('tira acento e pontuação e troca números por extenso e ordinais', () => {
    expect(normalizeSpoken('Leia o 2º capítulo, por favor!')).toBe('leia o 2 capitulo por favor');
    expect(normalizeSpoken('Três ÚLTIMOS')).toBe('3 ultimos');
    expect(normalizeSpoken('capítulos 3 a 5')).toBe('capitulos 3 a 5');
  });
});
