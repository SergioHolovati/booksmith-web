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
  LAUNCH_LIMITS,
  LAUNCH_PHASES,
  LAUNCH_TASKS,
  LaunchTexts,
  Lead,
  MAX_LINKS,
  MarketingApi,
  MarketingPage,
  MarketingPost,
  PRAISE_LIMITS,
  Praise,
  SLUG_PATTERN,
  STORES,
  Store,
  StoreLink,
  daysUntil,
  leadsCsv,
  pageUrl,
  postText,
  storeHtml,
} from '../../core/api/marketing.api';
import { NovelaApi } from '../../core/api/novela.api';
import { problemMessage } from '../../core/api/problem';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { MarketingAgentComponent } from './marketing-agent';
import { PostCardComponent } from './post-card';

export type MarketingTab = 'agente' | 'kit' | 'pagina' | 'posts' | 'lancamento' | 'lojas';

/** Os textos do lançamento como o formulário edita: as listas viram texto, uma por linha. */
export interface LaunchForm {
  storeDescription: string;
  keywords: string;
  categories: string;
  pressRelease: string;
  influencerMessage: string;
  readerMessage: string;
}

export function launchToForm(texts: LaunchTexts): LaunchForm {
  return { ...texts, keywords: texts.keywords.join('\n'), categories: texts.categories.join('\n') };
}

export function formToLaunch(form: LaunchForm): LaunchTexts {
  const lines = (text: string, max: number) =>
    text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l)
      .slice(0, max);
  return {
    storeDescription: form.storeDescription.trim(),
    keywords: lines(form.keywords, LAUNCH_LIMITS.keywords),
    categories: lines(form.categories, LAUNCH_LIMITS.categories),
    pressRelease: form.pressRelease.trim(),
    influencerMessage: form.influencerMessage.trim(),
    readerMessage: form.readerMessage.trim(),
  };
}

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
 * Divulgar o livro (`/books/:id/divulgar`): o agente de marketing (conversa e propostas), o kit da marca (a IA monta, o autor edita), a página pública do livro
 * (`/l/<endereço>`, com os links das lojas) e o calendário de posts. O autor posta pela conta dele.
 */
@Component({
  selector: 'app-marketing-page',
  imports: [TPipe, RouterLink, FormsModule, ButtonModule, InputTextModule, MessageModule, TextareaModule, PostCardComponent, MarketingAgentComponent],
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

  readonly praiseLimits = PRAISE_LIMITS;
  readonly launchLimits = LAUNCH_LIMITS;
  readonly phases = LAUNCH_PHASES;

  readonly tabs: MarketingTab[] = ['agente', 'kit', 'pagina', 'posts', 'lancamento', 'lojas'];
  readonly tab = signal<MarketingTab>('agente');
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly busy = signal<'kit' | 'save' | 'page' | 'calendar' | 'launch' | 'launchSave' | null>(null);
  readonly title = signal('');
  readonly coverUrl = signal<string | null>(null);
  readonly novelaOpen = signal(false);

  readonly hasKit = signal(false);
  readonly form = signal<KitForm>(kitToForm(EMPTY_KIT));
  readonly wishes = signal('');

  readonly page = signal<MarketingPage | null>(null);
  readonly slug = signal('');
  readonly links = signal<StoreLink[]>([]);
  readonly sample = signal(false);
  readonly praise = signal<Praise[]>([]);
  readonly leadsOpen = signal(false);
  readonly leadsEnabled = signal(false);
  readonly leadList = signal<Lead[] | null>(null);
  readonly slugValid = computed(() => SLUG_PATTERN.test(this.slug()));
  readonly publicUrl = computed(() => pageUrl(window.location.origin, this.page()?.slug ?? this.slug()));

  readonly posts = signal<MarketingPost[]>([]);
  readonly days = signal(30);
  readonly postedCount = computed(() => this.posts().filter((p) => p.posted).length);
  readonly cardPost = signal<MarketingPost | null>(null);
  /** O endereço que vai escrito na imagem dos posts: a página do livro no ar, ou o do app. */
  readonly cardLink = computed(() =>
    (this.page()?.published ? this.publicUrl() : window.location.origin).replace(/^https?:\/\//, ''),
  );

  readonly launchDate = signal('');
  readonly done = signal<string[]>([]);
  readonly launchForm = signal<LaunchForm | null>(null);
  readonly doneCount = computed(() => this.done().filter((d) => LAUNCH_TASKS.includes(d)).length);
  readonly totalTasks = LAUNCH_TASKS.length;
  readonly countdown = computed(() => (this.launchDate() ? daysUntil(this.launchDate()) : null));

  constructor() {
    queueMicrotask(() => void this.load());
  }

  /** @param quiet recarrega sem o carregando (o agente aplicou uma proposta: a conversa fica na tela) */
  async load(quiet = false): Promise<void> {
    this.loading.set(!quiet);
    this.loadError.set(null);
    try {
      const state = await firstValueFrom(this.api.get(this.bookId()));
      this.hasKit.set(!!state.kit);
      this.form.set(kitToForm(state.kit ?? EMPTY_KIT));
      this.page.set(state.page);
      this.slug.set(state.page?.slug ?? state.suggestedSlug);
      this.links.set(state.page?.links ?? []);
      this.sample.set(state.page?.sample ?? false);
      this.praise.set(state.page?.praise ?? []);
      this.leadsOpen.set(state.page?.leadsOpen ?? false);
      this.leadsEnabled.set(state.leadsEnabled);
      this.posts.set(state.posts);
      this.title.set(state.title);
      this.coverUrl.set(state.coverUrl);
      this.launchDate.set(state.launch.launchDate ?? '');
      this.done.set(state.launch.done);
      this.launchForm.set(state.launch.texts ? launchToForm(state.launch.texts) : null);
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
      const praise = this.praise()
        .map((p) => ({ text: p.text.trim(), name: (p.name ?? '').trim() || null }))
        .filter((p) => p.text);
      const page = await firstValueFrom(
        this.api.savePage(this.bookId(), {
          slug: this.slug(),
          links,
          published,
          sample: this.sample(),
          praise,
          leadsOpen: this.leadsOpen(),
        }),
      );
      this.page.set(page);
      this.links.set(page.links);
      this.praise.set(page.praise);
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

  addPraise(): void {
    this.praise.update((l) => (l.length >= PRAISE_LIMITS.count ? l : [...l, { text: '', name: null }]));
  }

  updatePraise(index: number, change: Partial<Praise>): void {
    this.praise.update((l) => l.map((p, i) => (i === index ? { ...p, ...change } : p)));
  }

  removePraise(index: number): void {
    this.praise.update((l) => l.filter((_, i) => i !== index));
  }

  async showLeads(): Promise<void> {
    try {
      this.leadList.set(await firstValueFrom(this.api.leads(this.bookId())));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }

  async removeLead(lead: Lead): Promise<void> {
    try {
      await firstValueFrom(this.api.removeLead(this.bookId(), lead.id));
      this.leadList.update((l) => (l ?? []).filter((x) => x.id !== lead.id));
      this.page.update((p) => (p ? { ...p, leads: Math.max(0, p.leads - 1) } : p));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }

  downloadLeads(): void {
    const blob = new Blob(['\ufeff' + leadsCsv(this.leadList() ?? [])], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `avisos-${this.page()?.slug ?? 'livro'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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

  cardSaved(post: MarketingPost): void {
    this.posts.update((list) => list.map((p) => (p.id === post.id ? post : p)));
    this.cardPost.set(post);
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

  // ---- Lançamento ----

  phaseLabel(phase: string): string {
    return translate(`marketing.lancamento.fases.${phase}` as never);
  }

  taskLabel(task: string): string {
    return translate(`marketing.lancamento.tarefas.${task}` as never);
  }

  isDone(task: string): boolean {
    return this.done().includes(task);
  }

  async toggleTask(task: string): Promise<void> {
    const before = this.done();
    this.done.set(before.includes(task) ? before.filter((t) => t !== task) : [...before, task]);
    await this.saveLaunch(before);
  }

  async setLaunchDate(date: string): Promise<void> {
    const before = this.launchDate();
    this.launchDate.set(date);
    await this.saveLaunch(this.done(), before);
  }

  private async saveLaunch(doneBefore: string[], dateBefore = this.launchDate()): Promise<void> {
    try {
      const plan = await firstValueFrom(this.api.saveLaunch(this.bookId(), this.launchDate() || null, this.done()));
      this.done.set(plan.done);
      this.launchDate.set(plan.launchDate ?? '');
    } catch (error) {
      this.done.set(doneBefore);
      this.launchDate.set(dateBefore);
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }

  patchLaunch(field: keyof LaunchForm, value: string): void {
    this.launchForm.update((f) => (f ? { ...f, [field]: value } : f));
  }

  async generateLaunch(): Promise<void> {
    this.busy.set('launch');
    try {
      this.launchForm.set(launchToForm(await firstValueFrom(this.api.generateLaunch(this.bookId()))));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.busy.set(null);
    }
  }

  async saveLaunchTexts(): Promise<void> {
    const form = this.launchForm();
    if (!form) {
      return;
    }
    const texts = formToLaunch(form);
    if (!texts.storeDescription) {
      this.toast.add({ severity: 'warn', summary: translate('marketing.lancamento.precisaDescricao') });
      return;
    }
    this.busy.set('launchSave');
    try {
      this.launchForm.set(launchToForm(await firstValueFrom(this.api.saveLaunchTexts(this.bookId(), texts))));
      this.toast.add({ severity: 'success', summary: translate('marketing.page.salvo') });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.busy.set(null);
    }
  }

  async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.add({ severity: 'success', summary: translate('marketing.page.copiado') });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }

  copyStoreHtml(): Promise<void> {
    return this.copy(storeHtml(this.launchForm()?.storeDescription ?? ''));
  }

  private async notify(result: 'shared' | 'copied' | 'failed'): Promise<void> {
    if (result === 'copied') {
      this.toast.add({ severity: 'success', summary: translate('marketing.page.copiado') });
    } else if (result === 'failed') {
      this.toast.add({ severity: 'error', summary: translate('common.errors.generic') });
    }
  }
}
