import { recognitionCtor } from '../editor/chapter-editor/dictation';

/**
 * Escuta uma frase só (o comando): o reconhecimento do navegador para sozinho no silêncio. {@code onHeard} mostra o
 * que está sendo ouvido; {@code onDone} recebe a frase final (vazia se nada foi dito) ou o erro do navegador.
 */
export function listenOnce(
  lang: 'pt' | 'en',
  onHeard: (partial: string) => void,
  onDone: (spoken: string, error: string | null) => void,
): { stop(): void } | null {
  const Ctor = recognitionCtor();
  if (!Ctor) {
    return null;
  }
  const recognition = new Ctor();
  recognition.lang = lang === 'en' ? 'en-US' : 'pt-BR';
  recognition.continuous = false;
  recognition.interimResults = true;
  let heard = '';
  let failure: string | null = null;
  recognition.onresult = (event) => {
    heard = Array.from(event.results, (result) => result[0].transcript).join('').trim();
    onHeard(heard);
  };
  recognition.onerror = (event) => {
    failure = event.error;
  };
  recognition.onend = () => onDone(heard, failure);
  recognition.start();
  return { stop: () => recognition.stop() };
}
