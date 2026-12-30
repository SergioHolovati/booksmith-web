import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** O kit da marca do livro: o que diz, em poucas palavras, quem é o livro. */
export interface BrandKit {
  logline: string;
  shortSynopsis: string;
  longSynopsis: string;
  slogan: string;
  hooks: string[];
  audience: string;
  comparables: string[];
  tone: string;
  /** Cores em #rrggbb. */
  palette: string[];
}

export type Store = 'amazon' | 'clube' | 'uiclap' | 'google' | 'kobo' | 'apple' | 'estante' | 'site' | 'other';

export interface StoreLink {
  store: Store;
  /** Só em "site" e "other". */
  label: string | null;
  url: string;
}

export interface MarketingPage {
  slug: string;
  published: boolean;
  links: StoreLink[];
  views: number;
  clicks: Partial<Record<Store, number>>;
}

export type PostKind = 'image' | 'carousel' | 'video' | 'quote' | 'behind';

export interface MarketingPost {
  id: string;
  day: number;
  kind: PostKind;
  idea: string;
  caption: string;
  hashtags: string[];
  time: string | null;
  posted: boolean;
}

export interface MarketingState {
  kit: BrandKit | null;
  page: MarketingPage | null;
  posts: MarketingPost[];
  suggestedSlug: string;
}

export interface PublicBookPage {
  slug: string;
  title: string;
  coverUrl: string | null;
  logline: string;
  slogan: string;
  longSynopsis: string;
  hooks: string[];
  comparables: string[];
  palette: string[];
  links: StoreLink[];
}

/** Limites que o servidor confere (o app avisa antes). */
export const KIT_LIMITS = { line: 300, short: 700, long: 2000, slogan: 120, hooks: 5, comparables: 5 } as const;
export const MAX_LINKS = 8;
export const STORES: Store[] = ['amazon', 'clube', 'uiclap', 'google', 'kobo', 'apple', 'estante', 'site', 'other'];
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/;

export const EMPTY_KIT: BrandKit = {
  logline: '',
  shortSynopsis: '',
  longSynopsis: '',
  slogan: '',
  hooks: [],
  audience: '',
  comparables: [],
  tone: '',
  palette: [],
};

/** Marketing do livro: kit da marca, página pública e calendário de posts. */
@Injectable({ providedIn: 'root' })
export class MarketingApi {
  private readonly http = inject(HttpClient);

  private base(bookId: string): string {
    return `${environment.apiBaseUrl}/books/${bookId}/marketing`;
  }

  access(): Observable<{ enabled: boolean }> {
    return this.http.get<{ enabled: boolean }>(`${environment.apiBaseUrl}/marketing/access`);
  }

  get(bookId: string): Observable<MarketingState> {
    return this.http.get<MarketingState>(this.base(bookId));
  }

  generateKit(bookId: string, wishes: string): Observable<BrandKit> {
    return this.http.post<BrandKit>(`${this.base(bookId)}/kit/generate`, { wishes });
  }

  saveKit(bookId: string, kit: BrandKit): Observable<BrandKit> {
    return this.http.put<BrandKit>(`${this.base(bookId)}/kit`, kit);
  }

  savePage(bookId: string, slug: string, links: StoreLink[], published: boolean): Observable<MarketingPage> {
    return this.http.put<MarketingPage>(`${this.base(bookId)}/page`, { slug, links, published });
  }

  calendar(bookId: string, days: number): Observable<MarketingPost[]> {
    return this.http.post<MarketingPost[]>(`${this.base(bookId)}/calendar`, { days });
  }

  clearCalendar(bookId: string): Observable<void> {
    return this.http.delete<void>(`${this.base(bookId)}/calendar`);
  }

  setPosted(bookId: string, postId: string, posted: boolean): Observable<MarketingPost> {
    return this.http.put<MarketingPost>(`${this.base(bookId)}/posts/${postId}/posted`, { posted });
  }

  publicPage(slug: string): Observable<PublicBookPage> {
    return this.http.get<PublicBookPage>(`${environment.apiBaseUrl}/marketing/pages/${encodeURIComponent(slug)}`);
  }

  click(slug: string, store: Store): Observable<void> {
    return this.http.get<void>(`${environment.apiBaseUrl}/marketing/pages/${encodeURIComponent(slug)}/click`, {
      params: { store },
    });
  }
}

/** A legenda com as hashtags, pronta para colar. */
export function postText(post: Pick<MarketingPost, 'caption' | 'hashtags'>): string {
  const tags = post.hashtags.map((t) => `#${t}`).join(' ');
  return tags ? `${post.caption}\n\n${tags}` : post.caption;
}

/** O endereço da página pública do livro. */
export function pageUrl(origin: string, slug: string): string {
  return `${origin}/l/${slug}`;
}
