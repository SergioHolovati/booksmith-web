/** Importação de arquivo: o plano, as divisões e o sumário. */

/** Como um arquivo importado (.docx, .odt, .md, .txt) foi (ou seria) dividido em capítulos. */
export interface ImportPlan {
  /** STRUCTURED: com a estrutura aprovada; OUTLINE: criado pelo sumário. */
  splitRule: 'HEADINGS' | 'CHAPTER_TITLES' | 'SINGLE' | 'STRUCTURED' | 'OUTLINE' | 'SKELETON';
  /** Nome do livro no começo do arquivo (estilo "Título" do Word ou do LibreOffice, `#` único no Markdown). */
  documentTitle: string | null;
  totalWords: number;
  warnings: string[];
  chapters: ImportedChapter[];
}

/** Tipo de uma divisão na análise da importação; "text" e "remove" deixam de ser divisão. */
export type DivisionKind = 'part' | 'chapter' | 'unnumbered' | 'section' | 'dedication' | 'text' | 'remove';
export type OutlineKind = 'part' | 'chapter' | 'unnumbered' | 'section';

/** Uma divisão encontrada no texto: o parágrafo ({@code index}), o tipo proposto e por quê. */
export interface ImportDivision {
  index: number;
  kind: DivisionKind;
  title: string;
  confidence: 'high' | 'medium' | 'low';
  reasons: string[];
  words: number;
  excerpt: string;
  inOutline: boolean;
}

/** Item do sumário; {@code match}: a divisão do texto com o mesmo título, ou -1 (ainda sem texto). */
export interface OutlineItem {
  kind: OutlineKind;
  title: string;
  match: number;
}

/** A estrutura que o arquivo parece ter, para o escritor revisar antes de importar. */
export interface ImportStructure {
  documentTitle: string | null;
  totalWords: number;
  divisions: ImportDivision[];
  /** O sumário (ou plano de capítulos) encontrado no arquivo; null se não há. */
  outline: { titled: boolean; items: OutlineItem[]; withText: number } | null;
  warnings: string[];
}

/** O que o escritor aprovou. */
export interface StructureRequest {
  divisions: { index: number; kind: DivisionKind; title: string }[];
  useOutline: boolean;
  outline: OutlineItem[];
}

export interface ImportedChapter {
  /** Preenchido só depois da importação. */
  id: string | null;
  title: string;
  wordCount: number;
  excerpt: string;
}

export type ImportMode = 'auto' | 'single';
