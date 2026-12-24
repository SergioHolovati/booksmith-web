import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export type Rating = 'L' | '10' | '12' | '14' | '16' | '18';
export type AiUse = 'none' | 'assisted' | 'generated';
export type WorkStatus = 'ongoing' | 'complete' | 'hiatus';
export type Visibility = 'public' | 'unlisted' | 'private';
export type ReportReason = 'plagiarism' | 'rating' | 'hate' | 'sexual' | 'minor_safety' | 'spam' | 'other';

/** Uma obra na vitrine, na biblioteca e na página do autor. */
export interface WorkCard {
  id: string;
  slug: string;
  title: string;
  synopsis: string | null;
  coverUrl: string | null;
  genre: string;
  fanfic: boolean;
  fandom: string | null;
  rating: Rating;
  warnings: string[];
  tags: string[];
  aiUse: AiUse;
  status: WorkStatus;
  authorId: string;
  authorName: string;
  chapters: number;
  words: number;
  likes: number;
  updatedAt: string;
  literaryGenres?: string[];
  /** Leitura beta: só os convidados do autor leem. */
  beta?: boolean;
}

/** Um fandom com obras na vitrine. */
export interface ShelfFandom {
  name: string;
  works: number;
}

/** O que é da pessoa logada nesta obra; `lastChapter` 0 = ainda não leu. */
export interface ReaderState {
  mine: boolean;
  followingAuthor: boolean;
  inLibrary: boolean;
  lastChapter: number;
  progress: number;
}

/** Um capítulo na agenda da Estante: sai sozinho na hora marcada. {@code failedDetail}: por que não saiu. */
export interface ScheduledChapter {
  chapterId: string;
  position: number;
  title: string;
  releaseAt: string;
  failedCode: string | null;
  failedDetail: string | null;
}

export interface WorkDetail {
  work: WorkCard;
  /** Data do próximo capítulo agendado (só a data; nulo sem agenda). */
  nextChapterAt?: string | null;
  chapters: { number: number; title: string; words: number; updatedAt: string }[];
  /** null quando não há login. */
  reader: ReaderState | null;
  /** O ornamento de canto da diagramação do livro; null na obra publicada antes dele. */
  ornament?: string | null;
}

export interface ChapterView {
  workSlug: string;
  workTitle: string;
  authorId: string;
  authorName: string;
  rating: Rating;
  warnings: string[];
  number: number;
  total: number;
  title: string;
  /** Gerado no servidor só com os nós do editor e o texto escapado. */
  html: string;
  words: number;
  updatedAt: string;
  likes: number;
  liked: boolean;
  comments: number;
  /** O ornamento de canto da diagramação do livro; null na obra publicada antes dele. */
  ornament?: string | null;
  /** A obra está em leitura beta: nada de compartilhar trechos. */
  beta?: boolean;
}

export interface ShelfComment {
  id: string;
  authorId: string;
  /** null = quem comentou não tem perfil de autor ("Leitor"). */
  authorName: string | null;
  body: string;
  createdAt: string;
  mine: boolean;
  /** O parágrafo comentado (classe blk-<blockId> no texto); null = comentário do capítulo. */
  blockId: string | null;
}

export interface AuthorPage {
  id: string;
  name: string;
  followers: number;
  following: boolean;
  works: WorkCard[];
  /** Meses em que o autor completou o desafio de escrita ("2027-01"), do mais novo. */
  challenges?: string[];
}

export interface BrowseFilter {
  q?: string;
  genre?: string;
  fanfic?: boolean;
  tag?: string;
  maxRating?: Rating;
  status?: WorkStatus;
  page?: number;
  /** Esconde obras com qualquer uma destas tags. */
  excludeTags?: string[];
  /** recent (padrão) ou popular (mais curtidas na semana). */
  /** popular: curtidas da semana; read/liked: rankings dos últimos 30 dias; new: estreias. */
  sort?: 'recent' | 'popular' | 'read' | 'liked' | 'new';
  /** Só deste fandom (sem diferença de maiúsculas). */
  fandom?: string;
  /** Só deste gênero literário. */
  literaryGenre?: string;
}

/** Como o livro está na Estante (painel do autor). */
export interface Publication {
  workId: string;
  slug: string;
  rating: Rating;
  warnings: string[];
  tags: string[];
  aiUse: AiUse;
  status: WorkStatus;
  visibility: Visibility;
  publishedAt: string;
  updatedAt: string;
  removedAt: string | null;
  removedReason: string | null;
  chapters: { chapterId: string; position: number; title: string; words: number; edition: number; updatedAt: string }[];
}

/** Um comentário de leitor, para o autor: o capítulo e, se for de um parágrafo, o começo do trecho. */
/** Leitura beta, para o autor: o token do link ativo (null = desligado) e quem entrou. */
export interface BetaState {
  token: string | null;
  readers: { id: string; name: string | null; joinedAt: string }[];
  max: number;
}

/** O convite, antes de aceitar. {@code slug} vem só para quem já entrou (ou para o autor). */
export interface BetaInvite {
  title: string;
  authorName: string | null;
  coverUrl: string | null;
  chapters: number;
  accepted: boolean;
  mine: boolean;
  slug: string | null;
}

/** Um capítulo publicado nas estatísticas do autor. */
export interface ChapterStat {
  number: number;
  sourceChapterId: string;
  title: string;
  /** Aberturas (uma por pessoa e dia) desde a publicação. */
  readers: number;
  readers7d: number;
  /** Leitores com conta cujo ponto de leitura está neste capítulo ou depois. */
  reached: number;
  /** Leitores com conta parados aqui há mais de 14 dias (nunca o último capítulo). */
  stopped: number;
  likes: number;
  comments: number;
}

export interface WorkStats {
  readers: number;
  readers7d: number;
  library: number;
  followers: number;
  chapters: ChapterStat[];
  /** Últimos 30 dias, do mais recente para trás, só os dias com leitura. */
  days: { day: string; readers: number }[];
}

export interface ReaderComment {
  id: string;
  chapterNumber: number;
  /** O capítulo no editor. */
  sourceChapterId: string;
  chapterTitle: string;
  blockId: string | null;
  quote: string | null;
  /** null = leitor sem nome de autor. */
  authorName: string | null;
  body: string;
  createdAt: string;
  /** Chegou depois da última vez que o autor abriu os comentários. */
  fresh: boolean;
}

/** Avisos por e-mail: capítulo novo de quem a pessoa segue; comentários novos nas obras dela. */
export interface ShelfPreferences {
  chapterEmails: boolean;
  commentEmails: boolean;
}

export interface PublishRequest {
  rating: Rating;
  warnings: string[];
  tags: string[];
  aiUse: AiUse;
  status: WorkStatus;
  visibility: Visibility;
  /** null = todos os capítulos. */
  chapterIds: string[] | null;
  /** O autor discorda da classificação indicada pela revisão automática: publica com ela e pede revisão da equipe. */
  contestRating?: boolean;
}

/** A revisão automática indicou uma classificação maior (422 shelf_rating_too_low). */
export interface RatingSuggestion {
  suggestedRating: Rating;
  reasons: string[];
  warnings: string[];
}

@Injectable({ providedIn: 'root' })
export class ShelfApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/shelf`;

  browse(filter: BrowseFilter): Observable<WorkCard[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filter)) {
      if (Array.isArray(value)) {
        if (value.length > 0) {
          params = params.set(key, value.join(','));
        }
      } else if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<WorkCard[]>(`${this.base}/works`, { params });
  }

  /** Os fandoms com obras na vitrine, os mais escritos primeiro. */
  fandoms(): Observable<ShelfFandom[]> {
    return this.http.get<ShelfFandom[]>(`${this.base}/fandoms`);
  }

  work(slug: string): Observable<WorkDetail> {
    return this.http.get<WorkDetail>(`${this.base}/works/${encodeURIComponent(slug)}`);
  }

  /** Glossário sem spoilers: personagens e lugares que já apareceram até o capítulo {@code upTo}. */
  glossary(slug: string, upTo: number): Observable<GlossaryEntry[]> {
    return this.http.get<GlossaryEntry[]>(`${this.base}/works/${encodeURIComponent(slug)}/glossary`, { params: { upTo } });
  }

  /** O glossário da obra no painel do autor, com as entradas escondidas. */
  authorGlossary(bookId: string): Observable<AuthorGlossaryEntry[]> {
    return this.http.get<AuthorGlossaryEntry[]>(`${environment.apiBaseUrl}/books/${bookId}/publication/glossary`);
  }

  setGlossaryHidden(bookId: string, entityId: string, hidden: boolean): Observable<AuthorGlossaryEntry[]> {
    return this.http.put<AuthorGlossaryEntry[]>(
      `${environment.apiBaseUrl}/books/${bookId}/publication/glossary/${entityId}`, { hidden });
  }

  chapter(slug: string, number: number): Observable<ChapterView> {
    return this.http.get<ChapterView>(`${this.base}/works/${encodeURIComponent(slug)}/chapters/${number}`);
  }

  comments(slug: string, number: number): Observable<ShelfComment[]> {
    return this.http.get<ShelfComment[]>(`${this.base}/works/${encodeURIComponent(slug)}/chapters/${number}/comments`);
  }

  comment(slug: string, number: number, body: string, blockId: string | null = null): Observable<ShelfComment> {
    return this.http.post<ShelfComment>(`${this.base}/works/${encodeURIComponent(slug)}/chapters/${number}/comments`,
      { body, blockId });
  }

  deleteComment(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/comments/${id}`);
  }

  like(slug: string, number: number, liked: boolean): Observable<void> {
    const url = `${this.base}/works/${encodeURIComponent(slug)}/chapters/${number}/like`;
    return liked ? this.http.put<void>(url, {}) : this.http.delete<void>(url);
  }

  progress(slug: string, chapter: number, progress: number): Observable<void> {
    return this.http.put<void>(`${this.base}/works/${encodeURIComponent(slug)}/progress`, { chapter, progress });
  }

  library(slug: string, add: boolean): Observable<void> {
    const url = `${this.base}/library/${encodeURIComponent(slug)}`;
    return add ? this.http.put<void>(url, {}) : this.http.delete<void>(url);
  }

  myLibrary(): Observable<WorkCard[]> {
    return this.http.get<WorkCard[]>(`${this.base}/me/library`);
  }

  preferences(): Observable<ShelfPreferences> {
    return this.http.get<ShelfPreferences>(`${this.base}/me/preferences`);
  }

  /** Só muda o que vier no pedido. */
  savePreferences(changes: Partial<ShelfPreferences>): Observable<ShelfPreferences> {
    return this.http.put<ShelfPreferences>(`${this.base}/me/preferences`, changes);
  }

  following(): Observable<WorkCard[]> {
    return this.http.get<WorkCard[]>(`${this.base}/me/following`);
  }

  author(id: string): Observable<AuthorPage> {
    return this.http.get<AuthorPage>(`${this.base}/authors/${id}`);
  }

  follow(authorId: string, follow: boolean): Observable<void> {
    const url = `${this.base}/authors/${authorId}/follow`;
    return follow ? this.http.put<void>(url, {}) : this.http.delete<void>(url);
  }

  report(targetType: 'work' | 'comment', targetId: string, reason: ReportReason, details: string): Observable<void> {
    return this.http.post<void>(`${this.base}/reports`, { targetType, targetId, reason, details });
  }

  // ===== Autor =====

  /** null (204) = ainda não publicado. */
  publication(bookId: string): Observable<Publication | null> {
    return this.http.get<Publication | null>(`${environment.apiBaseUrl}/books/${bookId}/publication`);
  }

  publish(bookId: string, request: PublishRequest): Observable<Publication> {
    return this.http.put<Publication>(`${environment.apiBaseUrl}/books/${bookId}/publication`, request);
  }

  schedule(bookId: string): Observable<ScheduledChapter[]> {
    return this.http.get<ScheduledChapter[]>(`${environment.apiBaseUrl}/books/${bookId}/publication/schedule`);
  }

  /** Troca a agenda inteira. */
  setSchedule(bookId: string, items: { chapterId: string; releaseAt: string }[]): Observable<ScheduledChapter[]> {
    return this.http.put<ScheduledChapter[]>(`${environment.apiBaseUrl}/books/${bookId}/publication/schedule`, { items });
  }

  cancelScheduled(bookId: string, chapterId: string): Observable<ScheduledChapter[]> {
    return this.http.delete<ScheduledChapter[]>(`${environment.apiBaseUrl}/books/${bookId}/publication/schedule/${chapterId}`);
  }

  betaState(bookId: string): Observable<BetaState> {
    return this.http.get<BetaState>(`${environment.apiBaseUrl}/books/${bookId}/publication/beta`);
  }

  /** Gera um link novo; o anterior para de funcionar. */
  newBetaLink(bookId: string): Observable<BetaState> {
    return this.http.post<BetaState>(`${environment.apiBaseUrl}/books/${bookId}/publication/beta/link`, null);
  }

  disableBetaLink(bookId: string): Observable<BetaState> {
    return this.http.delete<BetaState>(`${environment.apiBaseUrl}/books/${bookId}/publication/beta/link`);
  }

  removeBetaReader(bookId: string, readerId: string): Observable<BetaState> {
    return this.http.delete<BetaState>(`${environment.apiBaseUrl}/books/${bookId}/publication/beta/readers/${readerId}`);
  }

  betaInvite(token: string): Observable<BetaInvite> {
    return this.http.get<BetaInvite>(`${this.base}/invites/${encodeURIComponent(token)}`);
  }

  acceptBetaInvite(token: string): Observable<{ slug: string }> {
    return this.http.post<{ slug: string }>(`${this.base}/invites/${encodeURIComponent(token)}/accept`, null);
  }

  /** Leituras por capítulo para o autor; null (204) = o livro não está na Estante. */
  workStats(bookId: string): Observable<WorkStats | null> {
    return this.http.get<WorkStats | null>(`${environment.apiBaseUrl}/books/${bookId}/publication/stats`);
  }

  /** Com {@code chapterId} (capítulo do editor), só os comentários desse capítulo. */
  readerComments(bookId: string, chapterId?: string): Observable<ReaderComment[]> {
    const params: Record<string, string> = chapterId ? { chapter: chapterId } : {};
    return this.http.get<ReaderComment[]>(`${environment.apiBaseUrl}/books/${bookId}/publication/comments`, { params });
  }

  /** Quantos comentários chegaram desde a última vez que o autor abriu. */
  unseenComments(bookId: string): Observable<{ count: number }> {
    return this.http.get<{ count: number }>(`${environment.apiBaseUrl}/books/${bookId}/publication/comments/unseen`);
  }

  markCommentsSeen(bookId: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/books/${bookId}/publication/comments/seen`, null);
  }

  unpublish(bookId: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiBaseUrl}/books/${bookId}/publication`);
  }

  unpublishChapter(bookId: string, chapterId: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiBaseUrl}/books/${bookId}/publication/chapters/${chapterId}`);
  }
}

/** Uma entrada do glossário sem spoilers: o capítulo e a frase da primeira aparição. */
export interface GlossaryEntry {
  id: string;
  kind: 'character' | 'place';
  name: string;
  chapter: number;
  chapterTitle: string;
  excerpt: string;
}

export interface AuthorGlossaryEntry {
  id: string;
  kind: 'character' | 'place';
  name: string;
  chapter: number;
  excerpt: string;
  hidden: boolean;
}
