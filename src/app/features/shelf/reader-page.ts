import { Component, ElementRef, HostListener, OnDestroy, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { problemMessage, problemOf } from '../../core/api/problem';
import { ChapterView, GlossaryEntry, ShelfApi, ShelfComment } from '../../core/api/shelf.api';
import { AuthService } from '../../core/auth/auth.service';
import { PurchaseRequired } from '../../core/api/shelf-sales.api';
import { BuyPanelComponent } from './buy-panel';
import { QuoteCardComponent } from './quote-card';
import { ReportFormComponent } from './report-form';
import { RATING_LABEL, readingMinutes } from './shelf-labels';
import { translate } from '../../core/i18n/i18n';
import { TranslationKey } from '../../core/i18n/types';
import { TPipe } from '../../core/i18n/t.pipe';
import { PageOrnamentsComponent, shelfOrnament } from '../../shared/page-ornaments/page-ornaments';

export type ReaderTheme = 'dark' | 'light' | 'sepia';
export type ReaderFont = 'serif' | 'sans';

export interface ReaderPrefs {
  theme: ReaderTheme;
  size: number;
  font: ReaderFont;
}

export const DEFAULT_PREFS: ReaderPrefs = { theme: 'dark', size: 1.1, font: 'serif' };
export const SIZES = [0.95, 1.1, 1.25, 1.45];
const PREFS_KEY = 'booksmith.reader';

/** Ajustes de leitura deste aparelho; sem nada guardado (ou guardado errado), o padrão. */
export function readPrefs(raw: string | null): ReaderPrefs {
  try {
    const p = raw ? (JSON.parse(raw) as Partial<ReaderPrefs>) : {};
    return {
      theme: p.theme === 'light' || p.theme === 'sepia' ? p.theme : 'dark',
      size: SIZES.includes(p.size ?? 0) ? (p.size as number) : DEFAULT_PREFS.size,
      font: p.font === 'sans' ? 'sans' : 'serif',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/** Quantos comentários cada parágrafo tem. */
export function countByBlock(comments: { blockId: string | null }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of comments) {
    if (c.blockId) {
      counts.set(c.blockId, (counts.get(c.blockId) ?? 0) + 1);
    }
  }
  return counts;
}

/** As primeiras palavras do trecho (até ~80 caracteres). */
export function shortQuote(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= 80 ? flat : flat.slice(0, 79).trimEnd() + '…';
}

/** O id do bloco do parágrafo (a classe blk-<id> que o servidor põe no texto publicado). */
export function blockOf(element: Element): string | null {
  const name = [...element.classList].find((c) => c.startsWith('blk-'));
  return name ? name.slice(4) : null;
}

/** Marca no texto os parágrafos comentados (com o número) e o selecionado. */
function decorate(element: HTMLElement, counts: Map<string, number>, selected: string | null): void {
  element.querySelectorAll<HTMLElement>('p.blk').forEach((p) => {
    const block = blockOf(p) ?? '';
    const count = counts.get(block) ?? 0;
    p.tabIndex = 0;
    p.classList.toggle('has-comments', count > 0);
    if (count > 0) {
      p.dataset['count'] = String(count);
    } else {
      delete p.dataset['count'];
    }
    p.classList.toggle('selected', block === selected);
  });
}

/** Separa o glossário em personagens e lugares, sem grupos vazios. */
export function groupGlossary(entries: GlossaryEntry[]): { kind: string; label: TranslationKey; entries: GlossaryEntry[] }[] {
  return (['character', 'place'] as const)
    .map((kind) => ({
      kind,
      label: (kind === 'character' ? 'shelf.readerPage.personagens' : 'shelf.readerPage.lugares') as TranslationKey,
      entries: entries.filter((e) => e.kind === kind),
    }))
    .filter((g) => g.entries.length);
}

/** Quanto do capítulo já passou pela tela, de 0 a 1. */
export function scrollProgress(scrollTop: number, scrollHeight: number, viewport: number): number {
  const room = scrollHeight - viewport;
  return room <= 0 ? 1 : Math.min(1, Math.max(0, scrollTop / room));
}

/**
 * Leitor da Estante (`/estante/obra/:slug/:number`): o capítulo com tema (escuro, claro, sépia), tamanho e fonte
 * ajustáveis, anterior e próximo, curtir e comentários. Com login, guarda onde a pessoa parou.
 */
@Component({
  selector: 'app-reader-page',
  imports: [TPipe, DatePipe, FormsModule, RouterLink, ButtonModule, ProgressSpinnerModule, ReportFormComponent, QuoteCardComponent,
    PageOrnamentsComponent, BuyPanelComponent],
  template: `
    <div class="reader" [attr.data-theme]="prefs().theme" [class.sans]="prefs().font === 'sans'"
      [style.--reader-size.rem]="prefs().size">
      <header class="bar">
        <a [routerLink]="['/estante/obra', slug()]" class="back" data-reader-back>
          <i class="pi pi-arrow-left" aria-hidden="true"></i>
          <span class="bar-title">{{ chapter()?.workTitle ?? ('shelf.readerPage.estante' | t) }}</span>
        </a>
        <button type="button" class="icon-button" (click)="toggleGlossary()" [attr.aria-expanded]="showGlossary()"
          [attr.aria-label]="'shelf.readerPage.glossario' | t" [title]="'shelf.readerPage.glossario' | t" data-reader-glossary>
          <i class="pi pi-users" aria-hidden="true"></i>
        </button>
        <button type="button" class="icon-button" (click)="showSettings.set(!showSettings())"
          [attr.aria-expanded]="showSettings()" [attr.aria-label]="'shelf.readerPage.ajustesDeLeitura' | t" data-reader-settings>
          <span aria-hidden="true">{{ 'shelf.readerPage.aa' | t }}</span>
        </button>
      </header>

      @if (showSettings()) {
        <div class="settings" role="group" [attr.aria-label]="'shelf.readerPage.ajustesDeLeitura' | t" data-reader-settings-panel>
          <div class="row-set">
            @for (t of themes; track t.value) {
              <button type="button" class="pick" [class.on]="prefs().theme === t.value" (click)="set({ theme: t.value })"
                [attr.data-reader-theme]="t.value">{{ t.label }}</button>
            }
          </div>
          <div class="row-set">
            <button type="button" class="pick" (click)="resize(-1)" [attr.aria-label]="'shelf.readerPage.letraMenor' | t" [disabled]="prefs().size === sizes[0]">A−</button>
            <button type="button" class="pick" (click)="resize(1)" [attr.aria-label]="'shelf.readerPage.letraMaior' | t" data-reader-bigger
              [disabled]="prefs().size === sizes[sizes.length - 1]">A+</button>
            <button type="button" class="pick" [class.on]="prefs().font === 'serif'" (click)="set({ font: 'serif' })">{{ 'shelf.readerPage.serifa' | t }}</button>
            <button type="button" class="pick" [class.on]="prefs().font === 'sans'" (click)="set({ font: 'sans' })">{{ 'shelf.readerPage.semSerifa' | t }}</button>
          </div>
        </div>
      }

      @if (showGlossary()) {
        <section class="glossary" [attr.aria-label]="'shelf.readerPage.glossario' | t" data-reader-glossary-panel>
          <p class="small muted">{{ 'shelf.readerPage.glossarioExplica' | t: { p0: chapterNumber() } }}</p>
          @if (glossary(); as entries) {
            @if (!entries.length) {
              <p class="small muted" data-reader-glossary-empty>{{ 'shelf.readerPage.glossarioVazio' | t }}</p>
            }
            @for (group of glossaryGroups(); track group.kind) {
              <h2 class="glossary-title">{{ group.label | t }}</h2>
              <dl>
                @for (e of group.entries; track e.id) {
                  <div class="glossary-entry" data-reader-glossary-entry>
                    <dt>{{ e.name }} <span class="small muted">{{ 'shelf.readerPage.desdeOCapitulo' | t: { p0: e.chapter } }}</span></dt>
                    <dd>“{{ e.excerpt }}”</dd>
                  </div>
                }
              </dl>
            }
          } @else {
            <p class="small muted">{{ 'shelf.readerPage.carregando' | t }}</p>
          }
        </section>
      }

      <main class="page-text">
        @if (chapter(); as c) {
          <article class="leaf" data-reader-chapter [attr.data-number]="c.number">
            <app-page-ornaments [ornament]="ornament()" />
            <p class="kicker">{{ 'shelf.readerPage.capituloDeMin' | t: { p0: c.number, p1: c.total, p2: minutes(c.words), p3: ratingLabel[c.rating] } }}</p>
            <h1>{{ c.title }}</h1>
            <a class="author" [routerLink]="['/estante/autor', c.authorId]">{{ c.authorName }}</a>
            <div class="prose" #prose [innerHTML]="c.html" (click)="pickParagraph($event)"
              (keydown)="pickParagraphByKey($event)" tabindex="-1" data-reader-text></div>
            <p class="small hint">{{ 'shelf.readerPage.toqueNumParagrafoPara' | t }}</p>
          </article>

          <div class="after">
            <button type="button" class="like" [class.on]="c.liked" (click)="toggleLike()" [attr.aria-pressed]="c.liked"
              data-reader-like>
              <i [class]="c.liked ? 'pi pi-heart-fill' : 'pi pi-heart'" aria-hidden="true"></i>
              {{ c.likes }} {{ c.likes === 1 ? 'curtida' : 'curtidas' }}
            </button>
            <nav class="pager" [attr.aria-label]="'shelf.readerPage.capitulos' | t">
              @if (c.number > 1) {
                <a [routerLink]="['/estante/obra', slug(), c.number - 1]" class="pager-link" data-reader-prev>
                  <i class="pi pi-chevron-left" aria-hidden="true"></i> {{ 'shelf.readerPage.anterior' | t }}</a>
              }
              @if (c.number < c.total) {
                <a [routerLink]="['/estante/obra', slug(), c.number + 1]" class="pager-link next" data-reader-next>
                  {{ 'shelf.readerPage.proximo' | t }} <i class="pi pi-chevron-right" aria-hidden="true"></i></a>
              } @else {
                <span class="small muted end" data-reader-end>{{ 'shelf.readerPage.fimDoQueJa' | t }}</span>
              }
            </nav>
          </div>

          <section class="comments" aria-labelledby="comments-title" data-reader-comments>
            <h2 id="comments-title">{{ 'shelf.readerPage.comentarios' | t: { p0: comments().length } }}</h2>
            @if (selectedBlock(); as block) {
              <div class="quote" data-selected-paragraph>
                <span class="small">{{ 'shelf.readerPage.sobreOTrecho' | t: { p0: excerpt(block) } }}</span>
                <button type="button" class="text-button" (click)="clearParagraph()" data-clear-paragraph>{{ 'shelf.readerPage.verTodos' | t }}</button>
                @if (!c.beta) {
                  <button type="button" class="text-button share-quote" (click)="openCard(block)" data-share-quote>
                    <i class="pi pi-image" aria-hidden="true"></i> {{ 'shelf.quoteCard.botao' | t }}</button>
                }
              </div>
            }
            @if (card(); as text) {
              <app-quote-card [quote]="text" [title]="c.workTitle" [author]="c.authorName" [slug]="slug()"
                [chapter]="c.number" (closed)="card.set(null)" />
            }
            @if (auth.isAuthenticated()) {
              <form class="comment-form" (ngSubmit)="sendComment()">
                <label for="comment" class="sr-only">{{ 'shelf.readerPage.seuComentario' | t }}</label>
                <textarea id="comment" name="comment" rows="3" maxlength="2000" [(ngModel)]="draft"
                  [placeholder]="selectedBlock() ? ('shelf.readerPage.oQueVoceAchou' | t) : ('shelf.readerPage.oQueVoceAchou2' | t)"
                  data-reader-comment-input></textarea>
                @if (commentError(); as text) { <p class="small error">{{ text }}</p> }
                <p-button type="submit" [label]="'shelf.readerPage.comentar' | t" size="small" [disabled]="!draft.trim()" [loading]="sending()"
                  data-reader-comment-send />
              </form>
            } @else {
              <p class="small">{{ 'shelf.readerPage.paraComentar' | t }} <a routerLink="/login">{{ 'shelf.readerPage.entre' | t }}</a> {{ 'shelf.readerPage.ou' | t }} <a routerLink="/register">{{ 'shelf.readerPage.crieUmaConta' | t }}</a>.</p>
            }
            <ul class="comment-list">
              @for (m of visibleComments(); track m.id) {
                <li class="comment" [attr.data-comment]="m.id">
                  @if (m.blockId && !selectedBlock() && excerpt(m.blockId)) {
                    <button type="button" class="quote-link small" (click)="goToParagraph(m.blockId)"
                      data-comment-quote>“{{ excerpt(m.blockId) }}”</button>
                  }
                  <div class="comment-head">
                    @if (m.authorName) {
                      <a [routerLink]="['/estante/autor', m.authorId]" class="comment-author">{{ m.authorName }}</a>
                    } @else {
                      <span class="comment-author">{{ 'shelf.readerPage.leitor' | t }}</span>
                    }
                    <small>{{ m.createdAt | date: 'dd/MM/yyyy HH:mm' }}</small>
                  </div>
                  <p class="comment-body">{{ m.body }}</p>
                  <div class="comment-actions">
                    @if (m.mine || mine()) {
                      <button type="button" class="text-button" (click)="deleteComment(m)" data-comment-delete>{{ 'shelf.readerPage.apagar' | t }}</button>
                    }
                    @if (!m.mine && auth.isAuthenticated()) {
                      <button type="button" class="text-button" (click)="reportingComment.set(m.id)" data-comment-report>{{ 'shelf.readerPage.denunciar' | t }}</button>
                    }
                  </div>
                  @if (reportingComment() === m.id) {
                    <app-report-form targetType="comment" [targetId]="m.id" (closed)="reportingComment.set(null)" />
                  }
                </li>
              }
            </ul>
          </section>
        } @else if (purchase(); as pr) {
          <h1>{{ 'shelf.sales.capituloN' | t: { p0: pr.chapter } }}</h1>
          <app-buy-panel [slug]="slug()" [chapter]="pr.chapter" [bookTotalCents]="pr.bookTotalCents"
            [chapterTotalCents]="pr.chapterTotalCents" [early]="pr.early" (paid)="load(slug(), pr.chapter)" />
          <p class="small"><a [routerLink]="['/estante/obra', slug()]">{{ 'shelf.sales.voltarAObra' | t }}</a></p>
        } @else if (error(); as text) {
          <p class="muted" data-reader-error>{{ text }}
          @if (ageLogin()) { <a routerLink="/login" data-age-login>{{ 'shelf.readerPage.entrar' | t }}</a> · }
          @if (ageDocument()) { <a routerLink="/confirmar-cpf" data-age-cpf>{{ 'account.personalData.informarCpf' | t }}</a> · }
          <a routerLink="/estante">{{ 'shelf.readerPage.voltarAEstante' | t }}</a></p>
        } @else {
          <div class="center"><p-progress-spinner strokeWidth="4" /></div>
        }
      </main>
    </div>
  `,
  styles: `
    :host { display: block; }
    .reader { --r-bg: #0f0f0f; --r-text: #e8e3da; --r-muted: #9a958c; --r-line: rgba(255,255,255,.08);
      min-height: 100dvh; background: var(--r-bg); color: var(--r-text); }
    .reader[data-theme='light'] { --r-bg: #fbfaf7; --r-text: #1d1b18; --r-muted: #6b665d; --r-line: rgba(0,0,0,.1); }
    .reader[data-theme='sepia'] { --r-bg: #f4ecd8; --r-text: #3b2f22; --r-muted: #7a6a55; --r-line: rgba(59,47,34,.15); }
    .bar { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; justify-content: space-between;
      gap: .5rem; padding: calc(.25rem + var(--bs-safe-top)) var(--bs-gutter) .25rem; background: var(--r-bg);
      border-bottom: 1px solid var(--r-line); }
    .back { display: inline-flex; align-items: center; gap: .5rem; min-height: var(--bs-touch); color: var(--r-text);
      min-width: 0; }
    .bar-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .9rem; }
    .icon-button { min-width: var(--bs-touch); min-height: var(--bs-touch); background: none; border: 0;
      color: var(--r-text); font: inherit; font-weight: 600; cursor: pointer; }
    .glossary { max-height: 60vh; overflow-y: auto; padding: .6rem var(--bs-gutter); border-bottom: 1px solid var(--r-line); }
    .glossary-title { margin: .8rem 0 .3rem; font-size: .95rem; }
    .glossary dl { margin: 0; }
    .glossary-entry { padding: .4rem 0; border-top: 1px solid var(--r-line); }
    .glossary dt { font-weight: 600; }
    .glossary dd { margin: .2rem 0 0; font-style: italic; color: var(--r-muted); }
    .settings { display: flex; flex-direction: column; gap: .5rem; padding: .6rem var(--bs-gutter);
      border-bottom: 1px solid var(--r-line); }
    .row-set { display: flex; flex-wrap: wrap; gap: .4rem; }
    .pick { min-height: 40px; padding: .2rem .8rem; border-radius: 999px; border: 1px solid var(--r-line);
      background: transparent; color: var(--r-text); font: inherit; font-size: .85rem; cursor: pointer; }
    .pick.on { border-color: var(--bs-ember); }
    .page-text { max-width: 40rem; margin: 0 auto; padding: 1rem var(--bs-gutter) calc(3rem + var(--bs-safe-bottom));
      overflow-wrap: anywhere; }
    .leaf { position: relative; padding: 2.6rem 0 2.8rem; --orn-color: var(--r-muted); --orn-size: 34px;
      --orn-inset: 0; --orn-opacity: .9; }
    @media (min-width: 768px) { .leaf { padding: 3rem 1.5rem 3.2rem; --orn-size: 44px; } }
    .kicker { color: var(--r-muted); font-size: .8rem; margin: 0; text-align: center; }
    .leaf > h1, .leaf > .author { display: block; text-align: center; }
    h1, h2 { color: var(--r-text); }
    h1 { font-family: var(--bs-font-prose); font-size: 1.6rem; margin: .3rem 0 .2rem; line-height: 1.25; }
    .author { color: var(--bs-ember); font-size: .9rem; }
    .prose { font-family: var(--bs-font-prose); font-size: var(--reader-size, 1.1rem); line-height: 1.75;
      margin-top: 1.2rem; }
    .reader.sans .prose { font-family: var(--bs-font-ui); }
    .prose ::ng-deep p { margin: 0 0 .9em; }
    .prose ::ng-deep p.scene-break { text-align: center; letter-spacing: .3em; margin: 1.5em 0; }
    .prose ::ng-deep p.stanza { margin: 0 0 1.4em; text-align: left; }
    .prose ::ng-deep .align-left { text-align: left; }
    .prose ::ng-deep .align-center { text-align: center; }
    .prose ::ng-deep .align-right { text-align: right; }
    .prose ::ng-deep h2, .prose ::ng-deep h3 { font-size: 1.15em; margin: 1.4em 0 .6em; }
    .prose ::ng-deep blockquote { margin: 1em 0; padding-left: 1em; border-left: 3px solid var(--r-line); }
    .prose ::ng-deep .callout { border: 1px solid var(--r-line); border-radius: 10px; padding: .6em .9em; margin: 1em 0; }
    .prose ::ng-deep figure { margin: 1em 0; color: var(--r-muted); font-size: .85em; text-align: center; }
    .prose ::ng-deep figure img { display: block; max-width: 100%; height: auto; margin: 0 auto .4em; border-radius: 8px; }
    .after { display: flex; flex-direction: column; gap: .8rem; margin: 2rem 0 1rem; padding-top: 1rem;
      border-top: 1px solid var(--r-line); }
    .like { align-self: flex-start; display: inline-flex; gap: .4rem; align-items: center; min-height: var(--bs-touch);
      padding: 0 1rem; border-radius: 999px; border: 1px solid var(--r-line); background: transparent;
      color: var(--r-text); font: inherit; cursor: pointer; }
    .like.on i { color: #e0565b; }
    .pager { display: flex; justify-content: space-between; gap: .5rem; }
    .pager-link { display: inline-flex; align-items: center; gap: .3rem; min-height: var(--bs-touch);
      color: var(--bs-ember); }
    .pager-link.next, .end { margin-left: auto; }
    .comments h2 { font-size: 1rem; margin: 1rem 0 .6rem; }
    .hint { color: var(--r-muted); margin: .5rem 0 0; }
    .prose ::ng-deep p.blk { cursor: pointer; border-radius: 4px; transition: background .2s; }
    .prose ::ng-deep p.selected { background: rgba(234, 152, 70, .16); }
    .prose ::ng-deep p.has-comments::after { content: attr(data-count); display: inline-flex; align-items: center;
      justify-content: center; min-width: 1.4em; height: 1.4em; margin-left: .35em; padding: 0 .3em; border-radius: 999px;
      background: var(--bs-ember); color: #1d1b18; font: 600 .65em var(--bs-font-ui); vertical-align: super; }
    .share-quote { color: var(--bs-ember); }
    .quote { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem; align-items: center; padding: .5rem .7rem;
      margin-bottom: .6rem; border-left: 3px solid var(--bs-ember); background: rgba(234, 152, 70, .08); }
    .quote-link { background: none; border: 0; padding: 0; margin-bottom: .2rem; color: var(--r-muted); font: inherit;
      font-style: italic; text-align: left; cursor: pointer; }
    .comment-form { display: flex; flex-direction: column; gap: .5rem; align-items: flex-end; margin-bottom: 1rem; }
    textarea { width: 100%; font: inherit; color: var(--r-text); background: transparent;
      border: 1px solid var(--r-line); border-radius: 10px; padding: .6rem; }
    .comment-list { list-style: none; margin: 0; padding: 0; }
    .comment { padding: .7rem 0; border-bottom: 1px solid var(--r-line); }
    .comment-head { display: flex; justify-content: space-between; gap: .5rem; color: var(--r-muted); }
    .comment-author { color: var(--r-text); font-weight: 600; font-size: .9rem; }
    .comment-body { margin: .3rem 0; white-space: pre-line; line-height: 1.5; }
    .comment-actions { display: flex; gap: .8rem; }
    .text-button { background: none; border: 0; color: var(--r-muted); font: inherit; font-size: .8rem;
      min-height: 32px; cursor: pointer; padding: 0; }
    .error { color: var(--bs-danger); }
    .center { display: flex; justify-content: center; padding: 2rem 0; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `,
})
export class ReaderPageComponent implements OnDestroy {
  private readonly api = inject(ShelfApi);
  readonly auth = inject(AuthService);
  private readonly title = inject(Title);

  readonly slug = input.required<string>();
  readonly number = input.required<string>();

  readonly chapter = signal<ChapterView | null>(null);
  /** O ornamento da diagramação do livro nos cantos do capítulo (sem escolha, o clássico). */
  readonly ornament = computed(() => shelfOrnament(this.chapter()?.ornament));
  readonly comments = signal<ShelfComment[]>([]);
  readonly error = signal<string | null>(null);
  /** 402: o capítulo é pago e a pessoa ainda não comprou. */
  readonly purchase = signal<PurchaseRequired | null>(null);
  /** A obra é acima de 12 e a pessoa não entrou: mostra o "Entrar" junto da mensagem. */
  readonly ageLogin = signal(false);
  /** Sem CPF, só obras Livre: o link para informar. */
  readonly ageDocument = signal(false);
  readonly prefs = signal<ReaderPrefs>(DEFAULT_PREFS);
  readonly showSettings = signal(false);
  /** Glossário sem spoilers: só quem já apareceu até este capítulo. */
  readonly showGlossary = signal(false);
  readonly glossary = signal<GlossaryEntry[] | null>(null);
  readonly glossaryGroups = computed(() => groupGlossary(this.glossary() ?? []));
  private glossaryFor = 0;

  /** Abre o glossário até o capítulo atual (recarrega se a pessoa mudou de capítulo). */
  async toggleGlossary(): Promise<void> {
    const open = !this.showGlossary();
    this.showGlossary.set(open);
    const upTo = this.chapterNumber();
    if (!open || (this.glossary() && this.glossaryFor === upTo)) {
      return;
    }
    this.glossary.set(null);
    this.glossaryFor = upTo;
    try {
      this.glossary.set(await firstValueFrom(this.api.glossary(this.slug(), upTo)));
    } catch {
      this.glossary.set([]);
    }
  }
  readonly sending = signal(false);
  readonly commentError = signal<string | null>(null);
  readonly reportingComment = signal<string | null>(null);
  readonly mine = signal(false);
  /** O parágrafo tocado (o id do bloco); null = comentários do capítulo inteiro. */
  readonly selectedBlock = signal<string | null>(null);
  private readonly prose = viewChild<ElementRef<HTMLElement>>('prose');
  readonly visibleComments = computed(() => {
    const block = this.selectedBlock();
    return block ? this.comments().filter((m) => m.blockId === block) : this.comments();
  });
  readonly ratingLabel = RATING_LABEL;
  readonly minutes = readingMinutes;
  readonly sizes = SIZES;
  readonly themes: { value: ReaderTheme; label: string }[] = [
    { value: 'dark', label: translate('shelf.readerPage.escuro') },
    { value: 'light', label: translate('shelf.readerPage.claro') },
    { value: 'sepia', label: translate('shelf.readerPage.sepia') },
  ];
  readonly chapterNumber = computed(() => Number(this.number()));
  draft = '';
  private progressTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    try {
      this.prefs.set(readPrefs(localStorage.getItem(PREFS_KEY)));
    } catch {
      // Sem acesso ao armazenamento: o padrão
    }
    // Contador de comentários ao lado de cada parágrafo comentado, e o parágrafo selecionado em destaque
    effect(() => {
      const counts = countByBlock(this.comments());
      const selected = this.selectedBlock();
      const element = this.prose()?.nativeElement;
      if (element) {
        queueMicrotask(() => decorate(element, counts, selected));
      }
    });
    // Trocar de capítulo (anterior/próximo) reaproveita o componente: recarrega
    effect(() => {
      const slug = this.slug();
      const number = this.chapterNumber();
      queueMicrotask(() => void this.load(slug, number));
    });
  }

  set(change: Partial<ReaderPrefs>): void {
    const next = { ...this.prefs(), ...change };
    this.prefs.set(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Só não fica lembrado
    }
  }

  resize(step: number): void {
    const index = SIZES.indexOf(this.prefs().size) + step;
    this.set({ size: SIZES[Math.min(SIZES.length - 1, Math.max(0, index))] });
  }

  /** Tocar num parágrafo do texto: seleciona (tocar de novo tira a seleção). */
  pickParagraph(event: Event): void {
    const paragraph = (event.target as HTMLElement | null)?.closest?.('p.blk');
    const block = paragraph ? blockOf(paragraph) : null;
    if (!block) {
      return;
    }
    this.selectedBlock.set(this.selectedBlock() === block ? null : block);
  }

  /** Pelo teclado: Enter ou espaço num parágrafo (cada um recebe foco). */
  pickParagraphByKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.pickParagraph(event);
    }
  }

  clearParagraph(): void {
    this.selectedBlock.set(null);
  }

  goToParagraph(block: string): void {
    this.selectedBlock.set(block);
    this.paragraph(block)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /** O trecho do card de citação aberto (null = fechado). */
  readonly card = signal<string | null>(null);

  /** Abre o card com o texto selecionado dentro do parágrafo ou, sem seleção, o parágrafo inteiro. */
  openCard(block: string): void {
    const paragraph = this.paragraph(block);
    if (!paragraph) {
      return;
    }
    const selection = globalThis.getSelection?.();
    const selected = selection && !selection.isCollapsed && paragraph.contains(selection.anchorNode)
      ? selection.toString().trim() : '';
    this.card.set(selected || (paragraph.textContent ?? '').trim());
  }

  /** O começo do parágrafo, para citar no comentário; vazio se ele não está mais no capítulo. */
  excerpt(block: string): string {
    return shortQuote(this.paragraph(block)?.textContent ?? '');
  }

  private paragraph(block: string): HTMLElement | null {
    return this.prose()?.nativeElement.querySelector<HTMLElement>('p.blk-' + CSS.escape(block)) ?? null;
  }

  async load(slug: string, number: number): Promise<void> {
    this.error.set(null);
    this.purchase.set(null);
    this.selectedBlock.set(null);
    this.chapter.set(null);
    this.comments.set([]);
    try {
      const chapter = await firstValueFrom(this.api.chapter(slug, number));
      this.chapter.set(chapter);
      this.title.setTitle(`${chapter.title} · ${chapter.workTitle}`);
      window.scrollTo({ top: 0 });
      this.comments.set(await firstValueFrom(this.api.comments(slug, number)));
      if (this.auth.isAuthenticated()) {
        this.mine.set(this.auth.user()?.id === chapter.authorId);
        this.saveProgress(0);
      }
    } catch (error) {
      const problem = problemOf(error) as { code?: string; signedIn?: boolean; needsDocument?: boolean } | null;
      this.ageDocument.set(problem?.code === 'shelf_age_restricted' && problem.needsDocument === true);
      if (problem?.code === 'shelf_purchase_required') {
        this.purchase.set(problem as unknown as PurchaseRequired);
        return;
      }
      this.ageLogin.set((problem?.code === 'shelf_age_restricted' || problem?.code === 'shelf_private') && !problem.signedIn);
      this.error.set(problemMessage(error, translate('shelf.readerPage.naoFoiPossivelAbrir')));
    }
  }

  @HostListener('window:scroll')
  onScroll(): void {
    if (!this.auth.isAuthenticated() || !this.chapter()) {
      return;
    }
    const root = document.documentElement;
    const progress = scrollProgress(root.scrollTop, root.scrollHeight, window.innerHeight);
    if (this.progressTimer) {
      clearTimeout(this.progressTimer);
    }
    this.progressTimer = setTimeout(() => this.saveProgress(progress), 1500);
  }

  private saveProgress(progress: number): void {
    const c = this.chapter();
    if (c) {
      void firstValueFrom(this.api.progress(c.workSlug, c.number, progress)).catch(() => undefined);
    }
  }

  async toggleLike(): Promise<void> {
    const c = this.chapter();
    if (!c) {
      return;
    }
    if (!this.auth.isAuthenticated()) {
      this.commentError.set(translate('shelf.readerPage.entreNaSuaConta'));
      return;
    }
    const liked = !c.liked;
    this.chapter.set({ ...c, liked, likes: c.likes + (liked ? 1 : -1) });
    try {
      await firstValueFrom(this.api.like(c.workSlug, c.number, liked));
    } catch {
      this.chapter.set(c);
    }
  }

  async sendComment(): Promise<void> {
    const c = this.chapter();
    const body = this.draft.trim();
    if (!c || !body) {
      return;
    }
    this.sending.set(true);
    this.commentError.set(null);
    try {
      const comment = await firstValueFrom(this.api.comment(c.workSlug, c.number, body, this.selectedBlock()));
      this.comments.set([...this.comments(), comment]);
      this.draft = '';
    } catch (error) {
      this.commentError.set(problemMessage(error, translate('shelf.readerPage.naoFoiPossivelComentar')));
    } finally {
      this.sending.set(false);
    }
  }

  async deleteComment(comment: ShelfComment): Promise<void> {
    await firstValueFrom(this.api.deleteComment(comment.id));
    this.comments.set(this.comments().filter((m) => m.id !== comment.id));
  }

  ngOnDestroy(): void {
    if (this.progressTimer) {
      clearTimeout(this.progressTimer);
    }
  }
}
