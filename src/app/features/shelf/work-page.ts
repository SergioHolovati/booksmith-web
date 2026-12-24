import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { problemMessage, problemOf } from '../../core/api/problem';
import { ShelfApi, WorkDetail } from '../../core/api/shelf.api';
import { AuthService } from '../../core/auth/auth.service';
import { ReportFormComponent } from './report-form';
import { ShelfHeaderComponent } from './shelf-header';
import { AI_USE_LABEL, RATING_LABEL, STATUS_LABEL, WARNING_LABEL, readingMinutes, wordsLabel } from './shelf-labels';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { genreLabel } from '../../shared/literary-genres';
import { PageOrnamentsComponent, shelfOrnament } from '../../shared/page-ornaments/page-ornaments';
import { SaleOffer, ShelfSalesApi } from '../../core/api/shelf-sales.api';
import { BuyPanelComponent } from './buy-panel';

/**
 * Ficha da obra (`/estante/obra/:slug`): capa, autor, classificação, avisos de conteúdo (antes de começar), uso de
 * IA, sinopse, tags e capítulos. Com login: continuar de onde parou, biblioteca, seguir o autor e denunciar.
 */
@Component({
  selector: 'app-work-page',
  imports: [TPipe, BuyPanelComponent, DatePipe, RouterLink, ButtonModule, ProgressSpinnerModule, ShelfHeaderComponent, ReportFormComponent,
    PageOrnamentsComponent],
  template: `
    <app-shelf-header />
    <main class="shelf">
      @if (detail(); as d) {
        <article class="work" data-work-page [attr.data-slug]="d.work.slug">
          <div class="head">
            @if (d.work.coverUrl) {
              <div class="book-cover">
                <img class="big-cover" [src]="d.work.coverUrl" [alt]="'shelf.workPage.capaDe' | t: { p0: d.work.title }" />
              </div>
            }
            <div class="head-text">
              <h1>{{ d.work.title }}</h1>
              <a class="author" [routerLink]="['/estante/autor', d.work.authorId]" data-work-author>{{ 'shelf.workPage.por' | t: { p0: d.work.authorName } }}</a>
              <div class="meta">
                <span class="badge rating" data-work-rating>{{ ratingLabel[d.work.rating] }}</span>
                <span class="badge">{{ statusLabel[d.work.status] }}</span>
                @if (d.work.fanfic) {
                  @if (d.work.fandom) {
                    <a class="badge link" [routerLink]="['/estante']" [queryParams]="{ fandom: d.work.fandom }"
                      [attr.aria-label]="'books.literaryGenres.verHistoriasDe' | t: { p0: d.work.fandom }"
                      data-work-fandom>{{ 'shelf.workPage.fanfic' | t: { p0: ' · ' + d.work.fandom } }}</a>
                  } @else {
                    <span class="badge">{{ 'shelf.workPage.fanfic' | t: { p0: '' } }}</span>
                  }
                }
                @for (g of d.work.literaryGenres ?? []; track g) {
                  <a class="badge link genre" [routerLink]="['/estante']" [queryParams]="{ genero: g }"
                    [attr.aria-label]="'books.literaryGenres.verHistoriasDe' | t: { p0: genreLabel(g) }"
                    [attr.data-work-genre]="g">{{ genreLabel(g) }}</a>
                }
                <span class="badge" data-work-ai><i class="pi pi-info-circle" aria-hidden="true"></i>
                  {{ aiLabel[d.work.aiUse] }}</span>
              </div>
              <p class="small muted">{{ 'shelf.workPage.cercaDeMin' | t: { p0: d.work.chapters, p1: (d.work.chapters === 1 ? ('shelf.workPage.capitulo' | t) : ('shelf.workPage.capitulos' | t)), p2: words(d.work.words), p3: minutes(d.work.words), p4: d.work.likes, p5: (d.work.likes === 1 ? 'curtida' : 'curtidas') } }}</p>
            </div>
          </div>

          @if (d.work.warnings.length > 0) {
            <section class="warnings glass-card" data-work-warnings aria-labelledby="warnings-title">
              <h2 id="warnings-title"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i> {{ 'shelf.workPage.avisosDeConteudo' | t }}</h2>
              <p class="small">{{ warningList() }}</p>
            </section>
          }

          <div class="actions">
            <p-button [label]="continueLabel()" icon="pi pi-book" [routerLink]="['/estante/obra', d.work.slug, continueAt()]"
              data-work-read />
            @if (d.reader; as r) {
              @if (!r.mine) {
                <p-button [label]="r.inLibrary ? ('shelf.workPage.naBiblioteca' | t) : ('shelf.workPage.guardarNaBiblioteca' | t)"
                  [icon]="r.inLibrary ? 'pi pi-bookmark-fill' : 'pi pi-bookmark'" severity="secondary"
                  [outlined]="!r.inLibrary" (onClick)="toggleLibrary()" data-work-library />
                <p-button [label]="r.followingAuthor ? ('shelf.workPage.seguindoOAutor' | t) : ('shelf.workPage.seguirOAutor' | t)"
                  [icon]="r.followingAuthor ? 'pi pi-check' : 'pi pi-user-plus'" severity="secondary"
                  [outlined]="!r.followingAuthor" (onClick)="toggleFollow()" data-work-follow />
              }
            } @else {
              <p class="small muted">{{ 'shelf.workPage.entreParaGuardarNa' | t }}
                <a [routerLink]="['/login']">{{ 'shelf.workPage.entrar' | t }}</a></p>
            }
          </div>

          @if (offer(); as o) {
            @if (o.ownsBook && !d.reader?.mine) {
              <p class="small" data-work-owned><i class="pi pi-check-circle" aria-hidden="true"></i> {{ 'shelf.sales.voceTemOLivro' | t }}
                <p-button size="small" [text]="true" icon="pi pi-download" [label]="'shelf.sales.baixarEpub' | t"
                  [loading]="downloading()" (onClick)="downloadEpub()" data-work-epub /></p>
            } @else if (!d.reader?.mine && o.bookTotalCents) {
              <app-buy-panel [slug]="d.work.slug" [bookTotalCents]="o.bookTotalCents" (paid)="loadOffer()" />
            }
          }

          @if (d.work.synopsis) {
            <div class="sheet" data-work-sheet>
              <app-page-ornaments [ornament]="ornament()" />
              <p class="synopsis-full" data-work-synopsis>{{ d.work.synopsis }}</p>
            </div>
          }
          @if (d.work.tags.length > 0) {
            <div class="meta tags">
              @for (t of d.work.tags; track t) {
                <a class="badge tag" [routerLink]="['/estante']" [queryParams]="{ tag: t }" [attr.data-work-tag]="t">#{{ t }}</a>
              }
            </div>
          }

          <section class="sheet contents" aria-labelledby="chapters-title">
            <app-page-ornaments [ornament]="ornament()" />
            <h2 id="chapters-title" class="section-title">{{ 'shelf.workPage.capitulos2' | t }}</h2>
            @if (d.nextChapterAt; as next) {
              <p class="next-chapter small" data-next-chapter><i class="pi pi-calendar" aria-hidden="true"></i>
                {{ 'shelf.workPage.proximoCapitulo' | t: { date: (next | date: 'EEEE, dd/MM, HH:mm') ?? '' } }}</p>
            }
            <ol class="chapters" data-work-chapters>
              @for (c of d.chapters; track c.number) {
                <li>
                  <a [routerLink]="['/estante/obra', d.work.slug, c.number]" class="chapter-link"
                    [class.read]="(d.reader?.lastChapter ?? 0) >= c.number">
                    <span>{{ c.number }}. {{ c.title }}
                      @if (offer()?.locked?.includes(c.number)) {
                        <i class="pi pi-lock lock" [attr.aria-label]="'shelf.sales.pago' | t" data-chapter-locked></i>
                      }
                      @if (offer()?.early?.includes(c.number)) {
                        <span class="badge early" data-chapter-early>{{ 'shelf.sales.antecipadoTag' | t }}</span>
                      }
                    </span>
                    <small class="muted">{{ words(c.words) }} · {{ c.updatedAt | date: 'dd/MM/yyyy' }}</small>
                  </a>
                </li>
              }
            </ol>
          </section>

          @if (d.reader && !d.reader.mine) {
            @if (reporting()) {
              <app-report-form targetType="work" [targetId]="d.work.id" (closed)="reporting.set(false)" />
            } @else {
              <button type="button" class="link-button small" (click)="reporting.set(true)" data-work-report>
                <i class="pi pi-flag" aria-hidden="true"></i> {{ 'shelf.workPage.denunciarEstaObra' | t }}
              </button>
            }
          }
        </article>
      } @else if (error(); as text) {
        <p class="muted empty" data-work-error>{{ text }}
          @if (ageLogin()) { <a routerLink="/login" data-age-login>{{ 'shelf.workPage.entrar' | t }}</a> · }
          @if (ageDocument()) { <a routerLink="/confirmar-cpf" data-age-cpf>{{ 'account.personalData.informarCpf' | t }}</a> · }
          <a routerLink="/estante">{{ 'shelf.workPage.voltarAEstante' | t }}</a></p>
      } @else {
        <div class="center"><p-progress-spinner strokeWidth="4" /></div>
      }
    </main>
  `,
  styleUrl: './shelf.scss',
  styles: `
    .work { display: flex; flex-direction: column; gap: 1rem; padding-top: 1rem; }
    .lock { font-size: 0.75rem; margin-left: 0.35rem; opacity: 0.7; }
    .badge.early { font-size: 0.65rem; margin-left: 0.35rem; }
    .head { display: flex; gap: 1rem; align-items: flex-start; }
    .book-cover { position: relative; flex: none; width: 120px; border-radius: 3px 8px 8px 3px; overflow: hidden;
      box-shadow: 0 10px 24px rgba(0, 0, 0, .45), 0 2px 4px rgba(0, 0, 0, .3); }
    .book-cover::after { content: ''; position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(90deg, rgba(0,0,0,.35) 0, rgba(255,255,255,.18) 3%, rgba(0,0,0,.12) 6%, transparent 10%); }
    .big-cover { display: block; width: 100%; aspect-ratio: 2 / 3; object-fit: cover; }
    @media (min-width: 768px) { .book-cover { width: 170px; } h1 { font-size: 2rem; } }
    h1 { font-family: var(--bs-font-prose); }
    .sheet { position: relative; padding: 2.4rem 1.6rem; border-radius: 6px; border: 1px solid var(--bs-border);
      background: linear-gradient(180deg, rgba(255, 244, 225, .045), rgba(255, 244, 225, .02));
      --orn-color: var(--bs-ember); --orn-size: 40px; --orn-opacity: .7; }
    .sheet .synopsis-full { font-family: var(--bs-font-prose); font-size: 1.05rem; text-align: center; }
    .contents .section-title { font-family: var(--bs-font-prose); text-align: center; font-size: 1.15rem; margin: 0 0 1rem;
      color: var(--bs-text); }
    .contents .chapter-link span { font-family: var(--bs-font-prose); }
    .head-text { display: flex; flex-direction: column; gap: .35rem; min-width: 0; }
    h1 { font-size: 1.5rem; margin: 0; line-height: 1.2; }
    .author { color: var(--bs-ember); min-height: 32px; display: inline-flex; align-items: center; }
    .warnings h2 { font-size: .95rem; margin: 0 0 .3rem; display: flex; gap: .4rem; align-items: center; }
    .warnings h2 i { color: var(--bs-ember); }
    .warnings p { margin: 0; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    .synopsis-full { white-space: pre-line; line-height: 1.6; margin: 0; color: var(--bs-text-soft); }
    .section-title { font-size: 1rem; color: var(--bs-text-soft); margin: .5rem 0; }
    .chapters { list-style: none; margin: 0; padding: 0; }
    .next-chapter { display: flex; align-items: center; gap: .4rem; margin: 0 0 .6rem; color: var(--bs-ember); }
    .chapter-link { display: flex; flex-direction: column; gap: .1rem; padding: .6rem 0; min-height: var(--bs-touch);
      border-bottom: 1px solid var(--bs-border); color: var(--bs-text); }
    .chapter-link.read span { color: var(--bs-muted); }
    .tag { color: var(--bs-text-soft); min-height: 32px; }
    .link-button { align-self: flex-start; background: none; border: 0; color: var(--bs-muted); cursor: pointer;
      min-height: var(--bs-touch); font: inherit; display: inline-flex; gap: .3rem; align-items: center; }
  `,
})
export class WorkPageComponent {
  private readonly api = inject(ShelfApi);
  private readonly sales = inject(ShelfSalesApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly title = inject(Title);

  readonly slug = input.required<string>();

  readonly detail = signal<WorkDetail | null>(null);
  /** O que está à venda (null: nada; a obra é toda grátis). */
  readonly offer = signal<SaleOffer | null>(null);
  readonly downloading = signal(false);
  readonly error = signal<string | null>(null);
  /** A obra é acima de 12 e a pessoa não entrou: mostra o "Entrar" junto da mensagem. */
  readonly ageLogin = signal(false);
  /** Sem CPF, só obras Livre: o link para informar. */
  readonly ageDocument = signal(false);
  readonly reporting = signal(false);
  readonly ratingLabel = RATING_LABEL;
  readonly genreLabel = genreLabel;
  readonly statusLabel = STATUS_LABEL;
  readonly aiLabel = AI_USE_LABEL;
  readonly words = wordsLabel;
  readonly minutes = readingMinutes;

  /** O ornamento da diagramação do livro (sem escolha, o clássico). */
  readonly ornament = computed(() => shelfOrnament(this.detail()?.ornament));
  readonly warningList = computed(() =>
    (this.detail()?.work.warnings ?? []).map((w) => WARNING_LABEL[w] ?? w).join(' · '));
  readonly continueAt = computed(() => Math.max(1, this.detail()?.reader?.lastChapter ?? 1));
  readonly continueLabel = computed(() => {
    const last = this.detail()?.reader?.lastChapter ?? 0;
    return last > 0 ? translate('shelf.workPage.continuarNoCapitulo', { p0: last }) : translate('shelf.workPage.comecarALer');
  });

  constructor() {
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      const detail = await firstValueFrom(this.api.work(this.slug()));
      this.detail.set(detail);
      this.title.setTitle(translate('shelf.workPage.estanteBooksmith', { p0: detail.work.title }));
      await this.loadOffer();
    } catch (error) {
      const problem = problemOf(error) as { code?: string; signedIn?: boolean; needsDocument?: boolean } | null;
      this.ageDocument.set(problem?.code === 'shelf_age_restricted' && problem.needsDocument === true);
      this.ageLogin.set((problem?.code === 'shelf_age_restricted' || problem?.code === 'shelf_private') && !problem.signedIn);
      this.error.set(problemMessage(error, translate('shelf.workPage.naoFoiPossivelAbrir')));
    }
  }

  async loadOffer(): Promise<void> {
    try {
      this.offer.set(await firstValueFrom(this.sales.offer(this.slug())));
    } catch {
      this.offer.set(null);
    }
  }

  /** O ePub do livro comprado, com a marca de quem comprou. */
  async downloadEpub(): Promise<void> {
    this.downloading.set(true);
    try {
      const blob = await firstValueFrom(this.sales.epub(this.slug()));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${this.slug()}.epub`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } finally {
      this.downloading.set(false);
    }
  }

  async toggleLibrary(): Promise<void> {
    const d = this.detail();
    if (!d?.reader) {
      return;
    }
    const add = !d.reader.inLibrary;
    await firstValueFrom(this.api.library(d.work.slug, add));
    this.detail.set({ ...d, reader: { ...d.reader, inLibrary: add } });
  }

  async toggleFollow(): Promise<void> {
    const d = this.detail();
    if (!d?.reader) {
      return;
    }
    if (!this.auth.isAuthenticated()) {
      await this.router.navigate(['/login']);
      return;
    }
    const follow = !d.reader.followingAuthor;
    await firstValueFrom(this.api.follow(d.work.authorId, follow));
    this.detail.set({ ...d, reader: { ...d.reader, followingAuthor: follow } });
  }
}
