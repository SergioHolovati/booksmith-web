import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { TextareaModule } from 'primeng/textarea';
import { firstValueFrom } from 'rxjs';

import {
  BrandKit,
  EMPTY_KIT,
  KIT_LIMITS,
  MAX_LINKS,
  MarketingApi,
  MarketingPage,
  MarketingPost,
  SLUG_PATTERN,
  STORES,
  Store,
  StoreLink,
  pageUrl,
  postText,
} from '../../core/api/marketing.api';
import { NovelaApi } from '../../core/api/novela.api';
import { problemMessage } from '../../core/api/problem';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

export type MarketingTab = 'kit' | 'pagina' | 'posts' | 'lojas';

/** O kit como o formulário edita: as listas viram texto, uma por linha. */
export interface KitForm {
  logline: string;
  shortSynopsis: string;
  longSynopsis: string;
  slogan: string;
  hooks: string;
  audience: string;
  comparables: string;
  tone: string;
  palette: string[];
}

export function kitToForm(kit: BrandKit): KitForm {
  return { ...kit, hooks: kit.hooks.join('\n'), comparables: kit.comparables.join('\n'), palette: [...kit.palette] };
}

export function formToKit(form: KitForm): BrandKit {
  const lines = (text: string, max: number) =>
    text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l)
      .slice(0, max);
  return {
    logline: form.logline.trim(),
    shortSynopsis: form.shortSynopsis.trim(),
    longSynopsis: form.longSynopsis.trim(),
    slogan: form.slogan.trim(),
    hooks: lines(form.hooks, KIT_LIMITS.hooks),
    audience: form.audience.trim(),
    comparables: lines(form.comparables, KIT_LIMITS.comparables),
    tone: form.tone.trim(),
    palette: form.palette.filter((c) => /^#[0-9a-f]{6}$/i.test(c)),
  };
}

/** Compartilha pelo celular (folha do sistema); sem ela, copia. Devolve se copiou. */
export async function shareOrCopy(text: string, url?: string): Promise<'shared' | 'copied' | 'failed'> {
  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share(url ? { text, url } : { text });
      return 'shared';
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') {
        return 'shared';
      }
    }
  }
  try {
    await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/**
 * Divulgar o livro (`/books/:id/divulgar`): o kit da marca (a IA monta, o autor edita), a página pública do livro
 * (`/l/<endereço>`, com os links das lojas) e o calendário de posts. O autor posta pela conta dele.
 */
@Component({
  selector: 'app-marketing-page',
  imports: [TPipe, RouterLink, FormsModule, ButtonModule, InputTextModule, MessageModule, TextareaModule],
  templateUrl: './marketing-page.html',
  styleUrl: './marketing-page.scss',
})
export class MarketingPageComponent {
  private readonly api = inject(MarketingApi);
  private readonly novelaApi = inject(NovelaApi);
  private readonly toast = inject(MessageService);

  readonly bookId = input.required<string>();

  readonly limits = KIT_LIMITS;
  readonly stores = STORES;
  readonly maxLinks = MAX_LINKS;
  readonly dayOptions = [7, 14, 30];

  readonly tabs: MarketingTab[] = ['kit', 'pagina', 'posts', 'lojas'];
  readonly tab = signal<MarketingTab>('kit');
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly busy = signal<'kit' | 'save' | 'page' | 'calendar' | null>(null);
  readonly novelaOpen = signal(false);

  readonly hasKit = signal(false);
  readonly form = signal<KitForm>(kitToForm(EMPTY_KIT));
  readonly wishes = signal('');

  readonly page = signal<MarketingPage | null>(null);
  readonly slug = signal('');
  readonly links = signal<StoreLink[]>([]);
  readonly slugValid = computed(() => SLUG_PATTERN.test(this.slug()));
  readonly publicUrl = computed(() => pageUrl(window.location.origin, this.page()?.slug ?? this.slug()));

  readonly posts = signal<MarketingPost[]>([]);
  readonly days = signal(30);
  readonly postedCount = computed(() => this.posts().filter((p) => p.posted).length);

  constructor() {
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const state = await firstValueFrom(this.api.get(this.bookId()));
      this.hasKit.set(!!state.kit);
      this.form.set(kitToForm(state.kit ?? EMPTY_KIT));
      this.page.set(state.page);
      this.slug.set(state.page?.slug ?? state.suggestedSlug);
      this.links.set(state.page?.links ?? []);
      this.posts.set(state.posts);
      firstValueFrom(this.novelaApi.access()).then(
        (a) => this.novelaOpen.set(a.enabled),
        () => this.novelaOpen.set(false),
      );
    } catch (error) {
      this.loadError.set(problemMessage(error, translate('marketing.page.erroCarregar')));
    } finally {
      this.loading.set(false);
    }
  }

  tabLabel(tab: MarketingTab): string {
    return translate(`marketing.page.tabs.${tab}` as never);
  }

  // ---- Kit ----

  patch(field: keyof KitForm, value: string): void {
    this.form.update((f) => ({ ...f, [field]: value }));
  }

  setColor(index: number, value: string): void {
    this.form.update((f) => ({ ...f, palette: f.palette.map((c, i) => (i === index ? value : c)) }));
  }

  addColor(): void {
    this.form.update((f) => (f.palette.length >= 5 ? f : { ...f, palette: [...f.palette, '#888888'] }));
  }

  removeColor(index: number): void {
    this.form.update((f) => ({ ...f, palette: f.palette.filter((_, i) => i !== index) }));
  }

  async generateKit(): Promise<void> {
    this.busy.set('kit');
    try {
      const kit = await firstValueFrom(this.api.generateKit(this.bookId(), this.wishes().trim()));
      this.form.set(kitToForm(kit));
      this.hasKit.set(true);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.busy.set(null);
    }
  }

  async saveKit(): Promise<void> {
    const kit = formToKit(this.form());
    if (!kit.logline && !kit.shortSynopsis) {
      this.toast.add({ severity: 'warn', summary: translate('marketing.kit.precisaTexto') });
      return;
    }
    this.busy.set('save');
    try {
      const saved = await firstValueFrom(this.api.saveKit(this.bookId(), kit));
      this.form.set(kitToForm(saved));
      this.hasKit.set(true);
      this.toast.add({ severity: 'success', summary: translate('marketing.page.salvo') });
      // Com a página no ar, o texto novo passa pela conferência e pode tirá-la do ar
      if (this.page()?.published) {
        const state = await firstValueFrom(this.api.get(this.bookId()));
        this.page.set(state.page);
      }
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.busy.set(null);
    }
  }

  // ---- Página ----

  storeLabel(store: Store): string {
    return translate(`marketing.pagina.lojas.${store}` as never);
  }

  clickCount(store: Store): number {
    return this.page()?.clicks[store] ?? 0;
  }

  addLink(): void {
    this.links.update((l) => (l.length >= MAX_LINKS ? l : [...l, { store: 'amazon', label: null, url: 'https://' }]));
  }

  updateLink(index: number, change: Partial<StoreLink>): void {
    this.links.update((l) => l.map((link, i) => (i === index ? { ...link, ...change } : link)));
  }

  removeLink(index: number): void {
    this.links.update((l) => l.filter((_, i) => i !== index));
  }

  async savePage(published: boolean): Promise<void> {
    if (!this.slugValid()) {
      return;
    }
    this.busy.set('page');
    const wasLive = this.page()?.published ?? false;
    try {
      const links = this.links().map((l) => ({
        ...l,
        url: l.url.trim(),
        label: l.store === 'site' || l.store === 'other' ? (l.label ?? '').trim() || null : null,
      }));
      const page = await firstValueFrom(this.api.savePage(this.bookId(), this.slug(), links, published));
      this.page.set(page);
      this.links.set(page.links);
      this.toast.add({
        severity: 'success',
        summary: translate(published ? 'marketing.pagina.publicada' : wasLive ? 'marketing.pagina.tirada' : 'marketing.page.salvo'),
      });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.busy.set(null);
    }
  }

  async sharePage(): Promise<void> {
    const kit = formToKit(this.form());
    await this.notify(await shareOrCopy(kit.slogan || kit.logline, this.publicUrl()));
  }

  // ---- Posts ----

  kindLabel(kind: MarketingPost['kind']): string {
    return translate(`marketing.posts.tipos.${kind}` as never);
  }

  async generateCalendar(): Promise<void> {
    this.busy.set('calendar');
    try {
      this.posts.set(await firstValueFrom(this.api.calendar(this.bookId(), this.days())));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.busy.set(null);
    }
  }

  async clearCalendar(): Promise<void> {
    try {
      await firstValueFrom(this.api.clearCalendar(this.bookId()));
      this.posts.set([]);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }

  async togglePosted(post: MarketingPost): Promise<void> {
    try {
      const saved = await firstValueFrom(this.api.setPosted(this.bookId(), post.id, !post.posted));
      this.posts.update((list) => list.map((p) => (p.id === saved.id ? saved : p)));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }

  async copyPost(post: MarketingPost): Promise<void> {
    try {
      await navigator.clipboard.writeText(postText(post));
      this.toast.add({ severity: 'success', summary: translate('marketing.page.copiado') });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }

  async sharePost(post: MarketingPost): Promise<void> {
    const url = this.page()?.published ? this.publicUrl() : undefined;
    await this.notify(await shareOrCopy(postText(post), url));
  }

  private async notify(result: 'shared' | 'copied' | 'failed'): Promise<void> {
    if (result === 'copied') {
      this.toast.add({ severity: 'success', summary: translate('marketing.page.copiado') });
    } else if (result === 'failed') {
      this.toast.add({ severity: 'error', summary: translate('common.errors.generic') });
    }
  }
}
