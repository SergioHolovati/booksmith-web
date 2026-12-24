/**
 * Ditado no editor: o autor fala e o texto entra onde está o cursor (reconhecimento de voz do próprio navegador,
 * sem custo e sem mandar áudio ao servidor do Booksmith). A pontuação vem falada ("vírgula", "ponto final", "novo
 * parágrafo"). Onde o navegador não tem reconhecimento de voz, o botão nem aparece.
 */

/** Um pedaço do ditado: texto para inserir ou a quebra de parágrafo. */
export type DictationPiece = { kind: 'text'; text: string } | { kind: 'paragraph' };

interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  isFinal: boolean;
  0: SpeechAlternative;
}
interface SpeechEvent {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechResult };
}
export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function recognitionCtor(): SpeechRecognitionCtor | null {
  const w = globalThis as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** O navegador tem reconhecimento de voz (Chrome, Edge, Safari). */
export function dictationSupported(): boolean {
  return recognitionCtor() !== null;
}

/** A pontuação falada, da expressão mais longa para a mais curta (senão "ponto" pegaria "ponto final"). */
const MARKS: Record<'pt' | 'en', [RegExp, string][]> = {
  pt: [
    [/\b(novo par[aá]grafo|nova linha|pr[oó]ximo par[aá]grafo)\b/giu, '\n'],
    [/\bponto de interroga[cç][aã]o\b/giu, '?'],
    [/\bponto de exclama[cç][aã]o\b/giu, '!'],
    [/\bponto e v[ií]rgula\b/giu, ';'],
    [/\bdois pontos\b/giu, ':'],
    [/\bretic[eê]ncias\b/giu, '…'],
    [/\btrav[eê]ss[aã]o\b/giu, '—'],
    [/\bponto final\b/giu, '.'],
    [/\bv[ií]rgula\b/giu, ','],
  ],
  en: [
    [/\b(new paragraph|new line|next paragraph)\b/giu, '\n'],
    [/\bquestion mark\b/giu, '?'],
    [/\bexclamation (mark|point)\b/giu, '!'],
    [/\bsemicolon\b/giu, ';'],
    [/\bcolon\b/giu, ':'],
    [/\bellipsis\b/giu, '…'],
    [/\b(em )?dash\b/giu, '—'],
    [/\b(full stop|period)\b/giu, '.'],
    [/\bcomma\b/giu, ','],
  ],
};

/**
 * O que foi falado, com a pontuação no lugar e a maiúscula depois de ponto ou no começo do parágrafo.
 *
 * @param before o texto logo antes do cursor (decide o espaço e a maiúscula do começo)
 */
export function dictationPieces(spoken: string, lang: 'pt' | 'en', before: string): DictationPiece[] {
  let text = ` ${spoken.trim()} `;
  for (const [pattern, mark] of MARKS[lang]) {
    text = text.replace(pattern, mark === '\n' ? '\n' : `${mark}`);
  }
  // Sem espaço antes da pontuação; travessão abre fala, então fica com espaço antes
  text = text.replace(/\s+([,.;:!?…])/gu, '$1').replace(/[ \t]*\n[ \t]*/gu, '\n').replace(/[ \t]{2,}/gu, ' ');
  const pieces: DictationPiece[] = [];
  let previous = before;
  text.split('\n').forEach((line, index) => {
    if (index > 0) {
      pieces.push({ kind: 'paragraph' });
      previous = '';
    }
    let chunk = line.trim();
    if (!chunk) {
      return;
    }
    const startsSentence = previous.trim() === '' || /[.!?…]\s*$/u.test(previous);
    chunk = chunk.replace(/([.!?…]\s+)(\p{Ll})/gu, (_m, end: string, letter: string) => end + letter.toUpperCase());
    if (startsSentence) {
      chunk = chunk.replace(/^(\p{Ll})/u, (letter) => letter.toUpperCase());
    }
    const glued = /^[,.;:!?…]/u.test(chunk) || previous === '' || /\s$/u.test(previous);
    chunk = (glued ? '' : ' ') + chunk;
    pieces.push({ kind: 'text', text: chunk });
    previous += chunk;
  });
  return pieces;
}

/**
 * Uma sessão de ditado. Cada frase reconhecida chega em {@code onText}; quando o navegador para sozinho (silêncio
 * longo), {@code onEnd} avisa para o botão voltar ao normal.
 */
export class Dictation {
  private recognition: SpeechRecognitionLike | null = null;

  constructor(
    private readonly lang: 'pt' | 'en',
    private readonly onText: (spoken: string) => void,
    private readonly onEnd: (error: string | null) => void,
  ) {}

  start(): boolean {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      return false;
    }
    const recognition = new Ctor();
    recognition.lang = this.lang === 'en' ? 'en-US' : 'pt-BR';
    recognition.continuous = true;
    recognition.interimResults = false;
    let failure: string | null = null;
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal && result[0].transcript.trim()) {
          this.onText(result[0].transcript);
        }
      }
    };
    recognition.onerror = (event) => {
      failure = event.error;
    };
    recognition.onend = () => {
      this.recognition = null;
      this.onEnd(failure);
    };
    this.recognition = recognition;
    recognition.start();
    return true;
  }

  stop(): void {
    this.recognition?.stop();
  }
}
