import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../environments/environment';
import { appLocale } from '../i18n/i18n';
import type { BookGenre, BookTypeInfo, LocalizedText } from '../models/book.models';

/** O texto no idioma do app (pt se faltar o en). */
export function localized(text: Partial<LocalizedText> | null | undefined): string {
  if (!text) {
    return '';
  }
  return (appLocale().startsWith('en') ? text.en : text.pt) ?? text.pt ?? '';
}

/** O plural da unidade do tipo: Poemas, Receitas, Seções, Cordéis; Entries, Stories. */
export function unitPlural(unit: string): string {
  if (appLocale().startsWith('en')) {
    return /[^aeiou]y$/i.test(unit) ? unit.slice(0, -1) + 'ies' : unit + 's';
  }
  if (/ão$/i.test(unit)) {
    return unit.slice(0, -2) + 'ões';
  }
  if (/el$/i.test(unit)) {
    return unit.slice(0, -2) + 'éis';
  }
  return unit + 's';
}

/**
 * O catálogo de tipos de livro (GET /book-types): carregado uma vez por abertura do app e guardado. Enquanto não
 * chega (ou sem rede), as telas usam o que já sabem de `book-labels`.
 */
@Injectable({ providedIn: 'root' })
export class BookTypesApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;
  private loading: Promise<void> | null = null;

  readonly types = signal<BookTypeInfo[] | null>(null);

  ensure(): Promise<void> {
    if (!this.loading) {
      this.loading = firstValueFrom(this.http.get<BookTypeInfo[]>(`${this.base}/book-types`))
        .then((types) => this.types.set(types))
        .catch(() => {
          this.loading = null;
        });
    }
    return this.loading;
  }

  /** O tipo do gênero, se o catálogo já chegou. */
  of(genre: BookGenre | null | undefined): BookTypeInfo | null {
    return this.types()?.find((t) => t.id === (genre ?? 'FICTION')) ?? null;
  }
}
