import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { JSONContent } from '@tiptap/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  AgeRating,
  BookDetail,
  BookGroup,
  GroupKind,
  BookLayout,
  BookPages,
  BookRequest,
  ArtPage,
  ExtraPage,
  BookSummary,
  Chapter,
  ChapterNote,
  ChapterSummary,
  ChapterVersionDetail,
  ChapterVersionSummary,
  CoverDesign,
  CoverPdf,
  ImportMode,
  ImportPlan,
  ImportStructure,
  MentionedIn,
  OutlineItem,
  OutlineKind,
  Page,
  PageDesign,
  PagePreview,
  PdfImport,
  ProofreadBlock,
  Publishing,
  SaveResult,
  StructureRequest,
  TrashItem,
  UniverseMove,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ManuscriptApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  listBooks(page = 0, size = 12): Observable<Page<BookSummary>> {
    return this.http.get<Page<BookSummary>>(`${this.base}/books`, { params: { page, size } });
  }

  getBook(bookId: string): Observable<BookDetail> {
    return this.http.get<BookDetail>(`${this.base}/books/${bookId}`);
  }

  createBook(request: BookRequest): Observable<BookDetail> {
    return this.http.post<BookDetail>(`${this.base}/books`, request);
  }

  updateBook(bookId: string, request: BookRequest): Observable<BookDetail> {
    return this.http.put<BookDetail>(`${this.base}/books/${bookId}`, request);
  }

  /** Só a classificação indicativa (livros criados antes dela). */
  updateAgeRating(bookId: string, ageRating: AgeRating): Observable<BookDetail> {
    return this.http.put<BookDetail>(`${this.base}/books/${bookId}/age-rating`, { ageRating });
  }

  /** Capa feita no editor: a imagem (JPEG) vira a capa do livro e o desenho fica guardado. */
  saveCover(bookId: string, design: CoverDesign, image: string): Observable<{ coverUrl: string; design: CoverDesign }> {
    return this.http.put<{ coverUrl: string; design: CoverDesign }>(`${this.base}/books/${bookId}/cover`, { ...design, image });
  }

  /** Capa feita fora do app, em PDF: a frente vira a capa do livro e o PDF fica para a gráfica. */
  /** @param spec as especificações da capa (tamanho do livro, lombada, sangria), quando o autor informa */
  importCoverPdf(
    bookId: string,
    file: File,
    spec?: { trim: string | null; spineMm: number | null; bleedMm: number | null },
  ): Observable<{ coverUrl: string; coverPdf: CoverPdf }> {
    const form = new FormData();
    form.append('file', file);
    if (spec?.trim) {
      form.append('trim', spec.trim);
    }
    if (typeof spec?.spineMm === 'number') {
      form.append('spineMm', String(spec.spineMm));
    }
    if (typeof spec?.bleedMm === 'number') {
      form.append('bleedMm', String(spec.bleedMm));
    }
    return this.http.post<{ coverUrl: string; coverPdf: CoverPdf }>(`${this.base}/books/${bookId}/cover/pdf`, form);
  }

  removeCoverPdf(bookId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/books/${bookId}/cover/pdf`);
  }

  /** Só o desenho (texto da contracapa, cores), sem trocar a imagem de capa. */
  saveCoverDesign(bookId: string, design: CoverDesign): Observable<CoverDesign> {
    return this.http.put<CoverDesign>(`${this.base}/books/${bookId}/cover/design`, design);
  }

  /** Troca a diagramação do PDF. */
  /** Guia de publicação; 422 {@code publishing_invalid} com ISBN que não confere. */
  updatePublishing(bookId: string, publishing: Publishing): Observable<Publishing> {
    return this.http.put<Publishing>(`${this.base}/books/${bookId}/publishing`, publishing);
  }

  updateLayout(bookId: string, layout: BookLayout): Observable<BookLayout> {
    return this.http.put<BookLayout>(`${this.base}/books/${bookId}/layout`, layout);
  }

  /** Troca as páginas antes e depois da história; campo vazio tira a página do livro. */
  updatePages(bookId: string, pages: BookPages): Observable<BookPages> {
    return this.http.put<BookPages>(`${this.base}/books/${bookId}/pages`, pages);
  }

  /** Leva o livro para outro universo (série); se era o único do universo antigo, tudo vai junto. */
  moveToUniverse(bookId: string, universeId: string): Observable<UniverseMove> {
    return this.http.put<UniverseMove>(`${this.base}/books/${bookId}/universe`, { universeId });
  }

  /** Onde o livro está: avulso (o caderno dele) ou num universo, série ou coleção. */
  bookGroup(bookId: string): Observable<BookGroup> {
    return this.http.get<BookGroup>(`${this.base}/books/${bookId}/group`);
  }

  /** O livro vira um agrupamento novo (`kind` e `name`); se dividia um com outros livros, leva as fichas escolhidas. */
  makeGroup(bookId: string, kind: GroupKind, name: string, copySheets: string[] = []): Observable<BookGroup> {
    return this.http.put<BookGroup>(`${this.base}/books/${bookId}/group`, { action: 'new', kind, name, copySheets });
  }

  /** Entra num universo, série ou coleção que já existe. */
  joinGroup(bookId: string, groupId: string): Observable<BookGroup> {
    return this.http.put<BookGroup>(`${this.base}/books/${bookId}/group`, { action: 'join', groupId });
  }

  /** Volta a ser avulso; com outros livros no agrupamento, leva cópias das fichas escolhidas. */
  leaveGroup(bookId: string, copySheets: string[]): Observable<BookGroup> {
    return this.http.put<BookGroup>(`${this.base}/books/${bookId}/group`, { action: 'leave', copySheets });
  }

  deleteBook(bookId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/books/${bookId}`);
  }

  /**
   * `id`: o id gerado no aparelho (capítulo criado sem internet, ou um envio repetido); o servidor usa esse id e,
   * se o capítulo já existe, devolve o mesmo sem criar outro.
   */
  createChapter(bookId: string, title?: string, id?: string): Observable<Chapter> {
    const body = id ? { title: title ?? null, id } : { title: title ?? null };
    return this.http.post<Chapter>(`${this.base}/books/${bookId}/chapters`, body);
  }

  /** Buscar no livro: por capítulo, quantas vezes e alguns trechos. Sem `chapterIds`, o livro todo. */
  searchBook(bookId: string, query: BookSearchQuery): Observable<BookSearchHit[]> {
    return this.http.post<BookSearchHit[]>(`${this.base}/books/${bookId}/search`, query);
  }

  /** Como o texto aparece escrito e onde mais aparece (títulos, sinopse, notas). */
  searchOverview(bookId: string, query: BookSearchQuery): Observable<BookSearchOverview> {
    return this.http.post<BookSearchOverview>(`${this.base}/books/${bookId}/search/overview`, query);
  }

  /**
   * Trocar no livro; cada capítulo mudado ganha antes uma versão no histórico (para desfazer). `extras`: também nos
   * títulos, sinopse e notas; `linkId`: cada ocorrência vira uma menção "@" a essa ficha.
   */
  replaceInBook(bookId: string, query: BookSearchQuery, replacement: string,
    options: { extras?: boolean; bookTexts?: boolean; linkId?: string | null } = {}): Observable<BookReplaced[]> {
    return this.http.post<BookReplaced[]>(`${this.base}/books/${bookId}/replace`, {
      ...query, replacement, extras: options.extras ?? false, bookTexts: options.bookTexts ?? false,
      linkId: options.linkId ?? null,
    });
  }

  /** Livro ilustrado: as páginas com o desenho e o texto (as miniaturas da tela de organizar). */
  pagePreviews(bookId: string): Observable<PagePreview[]> {
    return this.http.get<PagePreview[]>(`${this.base}/books/${bookId}/page-previews`);
  }

  /** Livro ilustrado: as páginas geradas que o livro tem, na ordem, com o lugar e o fundo de cada uma. */
  extraPages(bookId: string): Observable<(ExtraPage | ArtPage)[]> {
    return this.http.get<(ExtraPage | ArtPage)[]>(`${this.base}/books/${bookId}/extra-pages`);
  }

  /** Troca as páginas geradas e (no livro de texto) as páginas de ilustração; a lista vai inteira. */
  updateExtraPages(bookId: string, pages: (ExtraPage | ArtPage)[]): Observable<(ExtraPage | ArtPage)[]> {
    return this.http.put<(ExtraPage | ArtPage)[]>(`${this.base}/books/${bookId}/extra-pages`, pages);
  }

  reorderChapters(bookId: string, chapterIds: string[]): Observable<ChapterSummary[]> {
    return this.http.put<ChapterSummary[]>(`${this.base}/books/${bookId}/chapters/order`, { chapterIds });
  }

  /** Corretor próprio: os parágrafos que mudaram (id do bloco e texto); devolve os erros de cada um. */
  proofread(chapterId: string, blocks: { id: string; text: string }[]): Observable<{ blocks: ProofreadBlock[] }> {
    return this.http.post<{ blocks: ProofreadBlock[] }>(`${this.base}/chapters/${chapterId}/proofread`, { blocks });
  }

  /** "Adicionar ao dicionário do livro": a palavra deixa de ser marcada como erro. */
  addDictionaryWord(bookId: string, word: string): Observable<string[]> {
    return this.http.post<string[]>(`${this.base}/books/${bookId}/dictionary`, { word });
  }

  /** Notas do autor no capítulo (privadas: não saem no livro exportado). */
  listNotes(chapterId: string): Observable<ChapterNote[]> {
    return this.http.get<ChapterNote[]>(`${this.base}/chapters/${chapterId}/notes`);
  }

  /** `id`: o threadId que o editor pôs na marca do trecho. */
  createNote(chapterId: string, note: { id: string; body: string; quote: string | null }): Observable<ChapterNote> {
    return this.http.post<ChapterNote>(`${this.base}/chapters/${chapterId}/notes`, note);
  }

  updateNote(id: string, change: { body?: string; resolved?: boolean }): Observable<ChapterNote> {
    return this.http.patch<ChapterNote>(`${this.base}/notes/${id}`, change);
  }

  deleteNote(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/notes/${id}`);
  }

  /** Capítulos da pessoa que mencionam este personagem, lugar ou ficha com "@". */
  mentions(entityId: string): Observable<MentionedIn[]> {
    return this.http.get<MentionedIn[]>(`${this.base}/mentions/${entityId}`);
  }

  getChapter(chapterId: string): Observable<Chapter> {
    return this.http.get<Chapter>(`${this.base}/chapters/${chapterId}`);
  }

  /** Autosave com controle de versão: 409 se outro dispositivo salvou antes. */
  saveChapterContent(chapterId: string, version: number, content: JSONContent, foreignWords = 0): Observable<SaveResult> {
    return this.http.put<SaveResult>(
      `${this.base}/chapters/${chapterId}/content`,
      foreignWords > 0 ? { content, foreignWords } : { content },
      { headers: new HttpHeaders({ 'If-Match': `"${version}"` }) },
    );
  }

  /** Começa, renomeia ou (título vazio) tira a parte que este capítulo abre. */
  /** A forma do poema (soneto, sextilha…); null tira. Não muda a versão do capítulo. */
  setChapterForm(chapterId: string, form: string | null): Observable<ChapterSummary> {
    return this.http.put<ChapterSummary>(`${this.base}/chapters/${chapterId}/form`, { form });
  }

  /** O plano do capítulo (o que deve acontecer nele); vazio tira. Não muda a versão do capítulo. */
  setChapterPlan(chapterId: string, plan: string | null): Observable<ChapterSummary> {
    return this.http.put<ChapterSummary>(`${this.base}/chapters/${chapterId}/plan`, { plan });
  }

  /** Cria um capítulo vazio por item do esqueleto aprovado, com o título e o plano, no fim do livro. */
  createSkeleton(bookId: string, chapters: { title: string; plan: string }[]): Observable<ImportPlan> {
    return this.http.post<ImportPlan>(`${this.base}/books/${bookId}/outline/skeleton`, { chapters });
  }

  setChapterPart(chapterId: string, title: string | null): Observable<ChapterSummary> {
    return this.http.put<ChapterSummary>(`${this.base}/chapters/${chapterId}/part`, { title });
  }

  /** O desenho da página no livro ilustrado (infantil). */
  setChapterPage(chapterId: string, page: PageDesign): Observable<ChapterSummary> {
    return this.http.put<ChapterSummary>(`${this.base}/chapters/${chapterId}/page`, page);
  }

  /** Marca ou desmarca o capítulo como concluído (não muda a versão do capítulo). */
  setChapterCompleted(chapterId: string, completed: boolean): Observable<ChapterSummary> {
    return this.http.put<ChapterSummary>(`${this.base}/chapters/${chapterId}/completed`, { completed });
  }

  renameChapter(chapterId: string, title: string): Observable<ChapterSummary> {
    return this.http.patch<ChapterSummary>(`${this.base}/chapters/${chapterId}`, { title });
  }

  deleteChapter(chapterId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/chapters/${chapterId}`);
  }

  // ===== Histórico de versões =====

  listVersions(chapterId: string): Observable<ChapterVersionSummary[]> {
    return this.http.get<ChapterVersionSummary[]>(`${this.base}/chapters/${chapterId}/versions`);
  }

  getVersion(chapterId: string, versionId: string): Observable<ChapterVersionDetail> {
    return this.http.get<ChapterVersionDetail>(`${this.base}/chapters/${chapterId}/versions/${versionId}`);
  }

  saveVersion(chapterId: string, label: string | null): Observable<ChapterVersionSummary> {
    return this.http.post<ChapterVersionSummary>(`${this.base}/chapters/${chapterId}/versions`, { label });
  }

  /** Volta o capítulo para a versão escolhida (If-Match com a versão atual, como o autosave). */
  restoreVersion(chapterId: string, versionId: string, currentVersion: number): Observable<Chapter> {
    return this.http.post<Chapter>(
      `${this.base}/chapters/${chapterId}/versions/${versionId}/restore`,
      {},
      { headers: new HttpHeaders({ 'If-Match': `"${currentVersion}"` }) },
    );
  }

  // ===== Lixeira =====

  listTrash(): Observable<TrashItem[]> {
    return this.http.get<TrashItem[]>(`${this.base}/me/trash`);
  }

  restoreFromTrash(item: Pick<TrashItem, 'type' | 'id'>): Observable<unknown> {
    const kind = item.type === 'BOOK' ? 'books' : 'chapters';
    return this.http.post(`${this.base}/me/trash/${kind}/${item.id}/restore`, {});
  }

  /** A estrutura que o arquivo parece ter (partes, capítulos, subcapítulos, sumário), para revisar. Não grava nada. */
  analyzeImport(bookId: string, file: File): Observable<ImportStructure> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<ImportStructure>(`${this.base}/books/${bookId}/import/analyze`, form);
  }

  /** Importa com a estrutura aprovada pelo escritor. */
  importStructured(bookId: string, file: File, structure: StructureRequest): Observable<ImportPlan> {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('structure', new Blob([JSON.stringify(structure)], { type: 'application/json' }));
    return this.http.post<ImportPlan>(`${this.base}/books/${bookId}/import/structured`, form);
  }

  /** A estrutura que um sumário colado descreve. Não grava nada. */
  previewOutline(bookId: string, text: string): Observable<OutlineItem[]> {
    return this.http.post<OutlineItem[]>(`${this.base}/books/${bookId}/outline/preview`, { text });
  }

  /** Cria os capítulos (vazios, com os subcapítulos como títulos) do sumário aprovado. */
  createFromOutline(bookId: string, items: { kind: OutlineKind; title: string }[]): Observable<ImportPlan> {
    return this.http.post<ImportPlan>(`${this.base}/books/${bookId}/outline`, { items });
  }

  /** Prévia ({@code dryRun}) ou importação de .docx, .odt, .md ou .txt; os capítulos entram no fim do livro. */
  /** O livro pronto em PDF: cada página vira uma página do livro (pode levar alguns minutos). */
  importPdf(bookId: string, file: File): Observable<PdfImport> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<PdfImport>(`${this.base}/books/${bookId}/import/pdf`, form);
  }

  importFile(bookId: string, file: File, mode: ImportMode, dryRun: boolean): Observable<ImportPlan> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<ImportPlan>(`${this.base}/books/${bookId}/import`, form, {
      params: { mode, dryRun },
    });
  }
}

/** O que buscar no livro. */
export interface BookSearchQuery {
  text: string;
  matchCase: boolean;
  wholeWord: boolean;
  /** "Sergio" acha também "Sérgio". */
  ignoreAccents?: boolean;
  chapterIds?: string[];
}

/** Uma forma achada ("Sérgio", "SERGIO") e quantas vezes. */
export interface BookSearchForm {
  text: string;
  count: number;
}

/** Fora do texto: título do capítulo, sinopse, nota do livro ou nota de trecho. */
export interface BookSearchExtra {
  kind: 'title' | 'synopsis' | 'note' | 'chapter-note';
  id: string;
  label: string;
  count: number;
}

export interface BookSearchOverview {
  forms: BookSearchForm[];
  extras: BookSearchExtra[];
}

/** Um capítulo com ocorrências; `mentions`: em menções "@" (não são trocadas: o nome vem da ficha). */
export interface BookSearchHit {
  chapterId: string;
  title: string;
  position: number;
  count: number;
  mentions: number;
  snippets: string[];
}

export interface BookReplaced {
  chapterId: string;
  title: string;
  count: number;
  version: number;
}
