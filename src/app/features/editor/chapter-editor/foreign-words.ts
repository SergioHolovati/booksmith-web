import { countWords } from '../../../core/util/word-count';

/**
 * Palavras que entram no capítulo sem o autor escrever: coladas ou aceitas da IA. Vão no próximo salvamento e não
 * contam para liberar o "Reescrever o capítulo inteiro" (pede 1000 palavras escritas por ele).
 */
const pending = new Map<string, number>();

/** Soma palavras de fora ao capítulo; zero ou negativo é ignorado. */
export function addForeignWords(chapterId: string, words: number): void {
  if (words > 0) {
    pending.set(chapterId, (pending.get(chapterId) ?? 0) + Math.round(words));
  }
}

/** As palavras de fora acumuladas desde o último salvamento; zera a conta (devolva com add se o envio falhar). */
export function takeForeignWords(chapterId: string): number {
  const words = pending.get(chapterId) ?? 0;
  pending.delete(chapterId);
  return words;
}

/** Ao trocar um texto por outro aceito da IA, conta só o que cresceu (o resto já era do autor). */
export function grownWords(before: string, after: string): number {
  return Math.max(0, countWords(after) - countWords(before));
}
