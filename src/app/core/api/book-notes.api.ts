import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** De onde veio a nota: o autor ou uma resposta da IA guardada na hora. */
export type BookNoteSource = 'author' | 'ask' | 'review' | 'ideas';

/**
 * Plot em aberto: ponta solta ou contradição de propósito, que a história ainda vai resolver (a IA não aponta como
 * furo). Resolvido: volta a valer na avaliação. Nulo: nota comum.
 */
export type BookNotePlot = 'open' | 'resolved' | null;

export interface BookNote {
  id: string;
  bookId: string;
  source: BookNoteSource;
  title: string | null;
  body: string;
  chapterId: string | null;
  pinned: boolean;
  plot?: BookNotePlot;
  createdAt: string;
  updatedAt: string;
}

/** As notas do livro: as do autor e as respostas da IA sobre o texto. */
@Injectable({ providedIn: 'root' })
export class BookNotesApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  list(bookId: string): Observable<BookNote[]> {
    return this.http.get<BookNote[]>(`${this.base}/books/${bookId}/notes`);
  }

  /** `chapterId`: o capítulo onde a nota foi escrita (a nota continua sendo do livro). */
  create(bookId: string, title: string | null, body: string, chapterId: string | null = null,
    plot: 'open' | null = null): Observable<BookNote> {
    return this.http.post<BookNote>(`${this.base}/books/${bookId}/notes`,
      { title, body, ...(chapterId ? { chapterId } : {}), ...(plot ? { plot } : {}) });
  }

  /** Campos ausentes ficam como estão. */
  update(id: string, change: { title?: string | null; body?: string; pinned?: boolean;
    plot?: 'open' | 'resolved' | 'none' }): Observable<BookNote> {
    return this.http.patch<BookNote>(`${this.base}/book-notes/${id}`, change);
  }

  /** Apaga todas as notas da IA do livro (as do autor ficam). */
  deleteAi(bookId: string): Observable<{ deleted: number }> {
    return this.http.delete<{ deleted: number }>(`${this.base}/books/${bookId}/notes/ai`);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/book-notes/${id}`);
  }
}
