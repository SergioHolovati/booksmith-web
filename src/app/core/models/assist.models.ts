/** IA: sugestões, revisão, perguntas, textos do livro e ilustrações. */

// ===== Sugestões de IA (§4.11) =====

export type SuggestionKind = 'universe' | 'character' | 'plot' | 'book';
export type SuggestionMode = 'ideas' | 'questions';
export type PlotField = 'next' | 'conflict' | 'twist' | 'subplot' | 'ending';

/** Se a IA está ligada, qual e quanto ainda dá para pedir hoje. `local`: o texto não sai do computador. */
export interface AssistStatus {
  enabled: boolean;
  provider: string;
  model: string;
  local: boolean;
  /** Usos na janela do plano. */
  dailyLimit: number;
  remaining: number;
  /** A janela: 24 horas nos planos pagos, 168 (7 dias) no Grátis. */
  windowHours: number;
  /** Ferramentas dos planos pagos: pontuar o ditado, fotos do caderno, linha do tempo com IA, agrupamentos, Drive. */
  writerTools?: boolean;
  /** Capa com IA a partir de um capítulo (só Autor). */
  aiCover?: boolean;
}

/** Uma linha do que está na tela, mandada como contexto ("Personalidade: curiosa"). */
export interface ContextLine {
  label: string;
  text: string;
}

export interface SuggestionRequest {
  kind: SuggestionKind;
  mode?: SuggestionMode;
  universeId?: string | null;
  bookId?: string | null;
  field: string;
  fieldLabel?: string;
  /** O que o campo pede, como a tela explica. */
  fieldHelp?: string;
  /** Personagem da ficha aberta: as relações dele vêm primeiro no contexto. */
  characterId?: string | null;
  current?: string;
  context?: ContextLine[];
  hint?: string;
}

export interface Suggestion {
  title: string;
  text: string;
}

export interface SuggestionResult {
  suggestions: Suggestion[];
  provider: string;
  model: string;
  local: boolean;
  remaining: number;
}

// ===== Revisão do capítulo pela IA (§4.11) =====

/** `proofread` é do app: o corretor sem IA do editor (LanguageTool), sem passar pela revisão do servidor. */
export type ReviewCheck = 'format' | 'proofread' | 'spelling' | 'style' | 'holes' | 'continuity' | 'improvements'
  | 'rewrite' | (string & {});

export interface ReviewRequest {
  bookId: string;
  chapterId: string;
  /** `chapter`: "Reescrever o capítulo inteiro" (planos pagos, IA mais precisa). */
  check: ReviewCheck | 'chapter';
  /** Onde começa a parte pedida (`nextBlock` da resposta anterior); vazio = a primeira. */
  fromBlock?: string | null;
  /** A revisão com IA aberta (`startReview`); a formatação não precisa. */
  runId?: string | null;
  /** Só no "Melhorar o capítulo": como o autor quer o texto ("mais enxuto", "mais tensão"). */
  request?: string | null;
  /** Só no "Reescrever o capítulo inteiro": o tom, o que acrescentar e onde, e outras orientações. */
  tone?: string | null;
  additions?: string | null;
  notes?: string | null;
}

/**
 * Antes de abrir: as revisões com a IA mais precisa e as reescritas inteiras que restam nos últimos 7 dias (limite 0 =
 * o plano não tem; 999 = sem limite) e as palavras escritas pelo autor no capítulo.
 */
export interface ReviewAllowance {
  preciseRemaining: number;
  preciseLimit: number;
  chapterRemaining: number;
  chapterLimit: number;
  ownWords: number;
  minOwnWords: number;
}

/** Abrir a revisão com IA gasta um uso da cota; as chamadas seguintes levam o `runId`. */
export interface ReviewStart {
  runId: string;
  remaining: number;
  /** Furos e continuidade (ou a reescrita inteira) com a IA mais precisa. */
  precise?: boolean;
  preciseRemaining?: number;
}

/** Um apontamento: o trecho (se houver), o problema e a sugestão. */
export interface ReviewItem {
  blockId: string | null;
  quote: string | null;
  problem: string;
  suggestion: string;
  /** A sugestão substitui o trecho direto: o app oferece "Corrigir". */
  fix: boolean;
  /** A regra da formatação (dialogue, capital, honorific, tag); vazio nas revisões da IA. */
  kind?: string | null;
}

export interface ReviewResult {
  findings: ReviewItem[];
  nextBlock: string | null;
  part: number;
  parts: number;
  remaining: number;
  provider: string;
  model: string;
  local: boolean;
  /** Na reescrita inteira: o capítulo novo, um parágrafo por item. */
  paragraphs?: string[];
  /** Na reescrita inteira: o que mudou. */
  summary?: string | null;
}

/** "Pergunte ao seu livro" (§4.5). */
export interface AskRequest {
  bookId: string;
  question: string;
}

/** Um trecho do livro que sustenta a resposta, já conferido no texto: abre o editor no parágrafo. */
export interface AskCitation {
  chapterId: string;
  chapter: number;
  chapterTitle: string | null;
  blockId: string;
  quote: string;
}

export interface AskResult {
  answer: string;
  citations: AskCitation[];
  provider: string;
  model: string;
  local: boolean;
  remaining: number;
}

/** Revisão dos textos do livro (sinopse, "sobre o autor", fichas) contra a história. */
export interface BookTextItem {
  /** synopsis, about ou character. */
  source: 'synopsis' | 'about' | 'character';
  /** A ficha, quando é de personagem. */
  id: string | null;
  /** "Sinopse", "Ficha de Lia · Medos". */
  label: string;
  quote: string;
  context: string;
  problem: string;
  suggestion: string;
  /** spelling, grammar, format, name (sem IA) ou fact (IA). */
  kind: string;
  /** O texto onde está (synopsis, about, c:<ficha>:<campo>), para corrigir. */
  key: string;
  /** Onde o trecho começa no texto. */
  offset: number;
  /** A sugestão pode substituir o trecho ("Corrigir"); os fatos da IA só apontam. */
  fix: boolean;
  /** Vale para todas as ocorrências no texto (nomes). */
  all: boolean;
}

/** Uma correção marcada: o servidor confere o trecho no texto atual antes de trocar. */
export interface BookTextFix {
  key: string;
  offset: number;
  quote: string;
  suggestion: string;
  all: boolean;
}

export interface BookTextsApplied {
  applied: number;
  /** Trechos que já tinham mudado. */
  skipped: number;
}

export interface BookTextsResult {
  items: BookTextItem[];
  texts: number;
  provider: string;
  model: string;
  local: boolean;
  remaining: number;
}

/** Ilustrações com IA: se está ligado e quantas restam nos últimos 7 dias. */
export interface IllustrationStatus {
  enabled: boolean;
  weeklyLimit: number;
  remaining: number;
  /** Quando volta a haver vaga, se o limite acabou. */
  nextAt: string | null;
}

export type IllustrationKind = 'portrait' | 'scene' | 'cover';

export interface IllustrationStyle {
  art: string;
  color: boolean;
  palette: string;
  detail: string;
  background: string;
}

export interface IllustrationRequest extends IllustrationStyle {
  kind: IllustrationKind;
  universeId: string;
  characterId?: string | null;
  characterIds?: string[];
  scene?: string | null;
  format?: string | null;
  framing?: string | null;
  expression?: string | null;
  extra?: string | null;
  setAsPortrait?: boolean;
  /** Cena: o lugar do universo onde ela acontece. */
  placeId?: string | null;
  timeOfDay?: string | null;
  mood?: string | null;
  shot?: string | null;
  /** Capa: o livro e o que ela mostra (em branco: sai da sinopse, de quem e de onde). */
  bookId?: string | null;
  subject?: string | null;
  /** Ajuste: a imagem atual (vai como referência) e o que mudar nela; sem o que mudar, gera do zero. */
  editImageId?: string | null;
  change?: string | null;
  /** Retrato: a imagem de exemplo do autor (da galeria do universo), que o desenho segue sem virar o retrato. */
  referenceImageIds?: string[] | null;
}

export interface IllustrationResult {
  imageId: string;
  url: string;
  caption: string;
  /** Virou o retrato do personagem. */
  portrait: boolean;
  remaining: number;
}

/** Temas de capa sugeridos a partir de um capítulo. */
export interface CoverIdeas {
  themes: { title: string; text: string }[];
  remaining: number;
}
