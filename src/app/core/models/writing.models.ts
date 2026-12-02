/** Escrita: meta diária, menções, notas do autor e corretor. */

// ===== Meta diária =====

export interface WritingDay {
  /** "2026-11-10". */
  day: string;
  words: number;
}

export interface WritingStats {
  /** Saldo de palavras de hoje (no fuso do aparelho). */
  today: number;
  /** Meta diária; null sem meta. */
  goal: number | null;
  /** Dias seguidos com a meta batida (sem meta, com qualquer escrita). Continua viva até o fim de hoje. */
  streak: number;
  goalReached: boolean;
  /** Últimos 30 dias, do mais antigo a hoje. */
  history: WritingDay[];
}

// ===== Menções (@) =====

/** Um capítulo que menciona um personagem, lugar ou ficha do mundo. */
export interface MentionedIn {
  bookId: string;
  bookTitle: string;
  chapterId: string;
  chapterTitle: string | null;
  position: number;
  /** Quantas vezes o capítulo menciona. */
  count: number;
}

// ===== Notas do autor =====

export interface ChapterNote {
  /** Também é o threadId da marca no trecho. */
  id: string;
  chapterId: string;
  body: string;
  /** O trecho quando a nota foi criada (o atual vem do texto). */
  quote: string | null;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
}

// ===== Corretor =====

export interface ProofreadIssue {
  /** Posição no texto do parágrafo (com a menção valendo o nome). */
  offset: number;
  length: number;
  /** spelling (ortografia), grammar (gramática) ou style (estilo). */
  type: 'spelling' | 'grammar' | 'style';
  message: string;
  shortMessage: string;
  /** Até 5 sugestões. */
  replacements: string[];
  ruleId: string;
}

export interface ProofreadBlock {
  id: string;
  issues: ProofreadIssue[];
}
