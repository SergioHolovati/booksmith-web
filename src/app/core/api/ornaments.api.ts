import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AssistApi } from './assist.api';

/** Um ornamento de canto da biblioteca: `mine` = criado nesta conta; `house` = da biblioteca da casa. */
export interface LibraryOrnament {
  id: string;
  name: string;
  /** O que o desenho quer lembrar do livro (vazio nos da casa, que são de outros autores). */
  motif: string;
  house: boolean;
  mine: boolean;
  createdAt: string;
}

export interface OrnamentLibrary {
  mine: LibraryOrnament[];
  house: LibraryOrnament[];
}

export interface OrnamentDesign {
  id: string;
  name: string;
  motif: string;
}

export interface OrnamentDesigns {
  designs: OrnamentDesign[];
  remaining: number;
}

/** A biblioteca de ornamentos de canto e a criação com IA a partir do livro (planos pagos). */
@Injectable({ providedIn: 'root' })
export class OrnamentsApi {
  private readonly http = inject(HttpClient);
  private readonly assist = inject(AssistApi);
  private readonly base = environment.apiBaseUrl;

  library(): Observable<OrnamentLibrary> {
    return this.http.get<OrnamentLibrary>(`${this.base}/ornaments`);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/ornaments/${id}`);
  }

  /** Lê o livro e desenha até três ornamentos no tema dele; já entram em "Meus ornamentos". */
  generate(bookId: string): Observable<OrnamentDesigns> {
    return this.http.post<OrnamentDesigns>(`${this.base}/assist/ornaments`, { bookId }).pipe(
      tap((result) => this.assist.status.update((s) => (s ? { ...s, remaining: result.remaining } : s))),
    );
  }
}
