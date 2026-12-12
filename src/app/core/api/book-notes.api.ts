import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** De onde veio a nota: o autor ou uma resposta da IA guardada na hora. */
export type BookNoteSource = 'author' | 'ask' | 'review' | 'ideas';

export interface BookNote {
  id: string;
  bookId: string;
  source: BookNoteSource;
  title: string | null;
  body: string;
  chapterId: string | null;
  pinned: boolean;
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
  create(bookId: string, title: string | null, body: string, chapterId: string | null = null): Observable<BookNote> {
    return this.http.post<BookNote>(`${this.base}/books/${bookId}/notes`, chapterId ? { title, body, chapterId } : { title, body });
  }

  /** Campos ausentes ficam como estão. */
  update(id: string, change: { title?: string | null; body?: string; pinned?: boolean }): Observable<BookNote> {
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
