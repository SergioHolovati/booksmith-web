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

/** O que um leitor disse do livro (o autor escreve). */
export interface Praise {
  text: string;
  name: string | null;
}

export interface MarketingPage {
  slug: string;
  published: boolean;
  links: StoreLink[];
  views: number;
  clicks: Partial<Record<Store, number>>;
  /** O primeiro capítulo aparece na página. */
  sample: boolean;
  praise: Praise[];
  /** O "me avise do lançamento" na página. */
  leadsOpen: boolean;
  /** Quantos pediram aviso. */
  leads: number;
}

export interface PageChange {
  slug: string;
  links: StoreLink[];
  published: boolean;
  sample: boolean;
  praise: Praise[];
  leadsOpen: boolean;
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
  /** A frase da imagem do post; null = a ideia do post. */
  cardText: string | null;
}

/** Os textos do lançamento (a IA monta, o autor edita). */
export interface LaunchTexts {
  storeDescription: string;
  keywords: string[];
  categories: string[];
  pressRelease: string;
  influencerMessage: string;
  readerMessage: string;
}

export interface LaunchPlan {
  /** yyyy-MM-dd */
  launchDate: string | null;
  texts: LaunchTexts | null;
  /** Os códigos das tarefas feitas ({@link LAUNCH_TASKS}). */
  done: string[];
}

export interface Lead {
  id: string;
  email: string;
  createdAt: string;
}

export interface MarketingState {
  kit: BrandKit | null;
  page: MarketingPage | null;
  posts: MarketingPost[];
  suggestedSlug: string;
  launch: LaunchPlan;
  /** O "me avise do lançamento" está ligado neste servidor. */
  leadsEnabled: boolean;
  /** Para a imagem dos posts. */
  coverUrl: string | null;
  title: string;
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
  praise: Praise[];
  /** Só enquanto o lançamento não chegou (yyyy-MM-dd). */
  launchDate: string | null;
  sample: boolean;
  sampleTitle: string | null;
  leadsOpen: boolean;
}

export interface BookSample {
  bookTitle: string;
  chapterTitle: string;
  paragraphs: string[];
}

/** Limites que o servidor confere (o app avisa antes). */
export const KIT_LIMITS = { line: 300, short: 700, long: 2000, slogan: 120, hooks: 5, comparables: 5 } as const;
export const MAX_LINKS = 8;
export const STORES: Store[] = ['amazon', 'clube', 'uiclap', 'google', 'kobo', 'apple', 'estante', 'site', 'other'];
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/;
export const PRAISE_LIMITS = { count: 3, text: 300, name: 60 } as const;
export const CARD_TEXT_MAX = 160;
export const LAUNCH_LIMITS = { description: 4000, keywords: 7, keyword: 50, categories: 3, release: 5000, message: 1500 } as const;

/** As fases do lançamento e as tarefas de cada uma (o texto vem do dicionário: marketing.lancamento.tarefas.<código>). */
export const LAUNCH_PHASES = [
  { phase: 'antes', tasks: ['revisao', 'capa', 'isbn', 'ficha', 'kit', 'pagina', 'descricao', 'leitores-beta', 'calendario', 'influenciadores'] },
  { phase: 'semana', tasks: ['loja', 'links', 'aviso-leitores', 'post-lancamento', 'release', 'skoob', 'familia'] },
  { phase: 'depois', tasks: ['avaliacoes', 'resposta', 'novidades', 'segundo-calendario', 'proximo-livro'] },
] as const;
export const LAUNCH_TASKS: string[] = LAUNCH_PHASES.flatMap((p) => [...p.tasks]);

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

  savePage(bookId: string, change: PageChange): Observable<MarketingPage> {
    return this.http.put<MarketingPage>(`${this.base(bookId)}/page`, change);
  }

  leads(bookId: string): Observable<Lead[]> {
    return this.http.get<Lead[]>(`${this.base(bookId)}/leads`);
  }

  removeLead(bookId: string, leadId: string): Observable<void> {
    return this.http.delete<void>(`${this.base(bookId)}/leads/${leadId}`);
  }

  saveLaunch(bookId: string, launchDate: string | null, done: string[]): Observable<LaunchPlan> {
    return this.http.put<LaunchPlan>(`${this.base(bookId)}/launch`, { launchDate, done });
  }

  generateLaunch(bookId: string): Observable<LaunchTexts> {
    return this.http.post<LaunchTexts>(`${this.base(bookId)}/launch/generate`, {});
  }

  saveLaunchTexts(bookId: string, texts: LaunchTexts): Observable<LaunchTexts> {
    return this.http.put<LaunchTexts>(`${this.base(bookId)}/launch/texts`, texts);
  }

  saveCardText(bookId: string, postId: string, text: string): Observable<MarketingPost> {
    return this.http.put<MarketingPost>(`${this.base(bookId)}/posts/${postId}/card`, { text });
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

  sample(slug: string): Observable<BookSample> {
    return this.http.get<BookSample>(`${environment.apiBaseUrl}/marketing/pages/${encodeURIComponent(slug)}/sample`);
  }

  /** "Me avise do lançamento". {@code website} é o campo-isca (fica vazio). */
  lead(slug: string, email: string, consent: boolean, website: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/marketing/pages/${encodeURIComponent(slug)}/leads`, {
      email,
      consent,
      website,
    });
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

/** Os dias que faltam até o lançamento (0 = hoje; negativo = já passou). */
export function daysUntil(date: string, today = new Date()): number {
  const [y, m, d] = date.split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - now) / 86_400_000);
}

/** A descrição da loja em HTML simples (a Amazon aceita parágrafos e negrito): um parágrafo por bloco. */
export function storeHtml(description: string): string {
  const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return description
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p)
    .map((p) => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

/**
 * A lista de quem pediu aviso, em CSV (abre na planilha). O que começa com = + - @ ganha um apóstrofo na frente: a
 * planilha não roda fórmula vinda de quem preencheu.
 */
export function leadsCsv(leads: Lead[]): string {
  const cell = (raw: string) => {
    const t = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return ['email,data', ...leads.map((l) => `${cell(l.email)},${l.createdAt.slice(0, 10)}`)].join('\n');
}
