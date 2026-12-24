import type { JSONContent } from '@tiptap/core';
import type { BookGenre, BookLanguage, PageDesign } from './book.models';

/** Capítulo: o texto, o salvamento e as versões. */

export interface Chapter {
  id: string;
  bookId: string;
  title: string;
  position: number;
  language: BookLanguage;
  content: JSONContent;
  wordCount: number;
  contentHash: string;
  version: number;
  updatedAt: string;
  genre: BookGenre;
  page: PageDesign;
  /** Livro de páginas: o editor mostra o desenho da página. */
  pictureBook: boolean;
  /** Forma do poema (id do catálogo do tipo); null = sem forma. */
  form?: string | null;
  /** O plano do capítulo (o que deve acontecer nele); null = sem plano. */
  plan?: string | null;
}

export type VersionReason = 'AUTOMATIC' | 'MANUAL' | 'BEFORE_RESTORE';

export interface ChapterVersionSummary {
  id: string;
  chapterVersion: number;
  reason: VersionReason;
  label: string | null;
  title: string | null;
  wordCount: number;
  createdAt: string;
}

export interface ChapterVersionDetail extends ChapterVersionSummary {
  content: JSONContent;
}

export interface SaveResult {
  version: number;
  wordCount: number;
  contentHash: string;
  updatedAt: string;
}
