import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { ManuscriptApi } from '../../core/api/manuscript.api';
import { problemMessage, problemOf } from '../../core/api/problem';
import { AiUse, AuthorGlossaryEntry, Publication, Rating, RatingSuggestion, ReaderComment, ShelfApi, Visibility, WorkStatus } from '../../core/api/shelf.api';
import { BookDetail, ChapterSummary } from '../../core/models/api.models';
import { BookRatingGateComponent } from '../books/book-rating-gate/book-rating-gate';
import { ChapterScheduleComponent } from './chapter-schedule';
import { WorkStatsComponent } from './work-stats';
import { BetaReadersComponent } from './beta-readers';
import { SaleSetupComponent } from './sale-setup';
import { AI_USE_LABEL, RATINGS, RATING_LABEL, STATUS_LABEL, WARNINGS, WARNING_LABEL } from './shelf-labels';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

/** "slow burn, Dragões , #magia" → ["slow burn", "dragões", "magia"] (o servidor confere o limite). */
export function parseTags(text: string): string[] {
  const seen = new Set<string>();
  for (const raw of text.split(',')) {
    const tag = raw.trim().replace(/^#/, '').trim().toLowerCase();
    if (tag) {
      seen.add(tag);
    }
  }
  return [...seen];
}

/** O capítulo mudou depois da última publicação dele? (Republicar leva a versão nova aos leitores.) */
export function changedSince(chapter: ChapterSummary, publication: Publication | null): boolean {
  const published = publication?.chapters.find((c) => c.chapterId === chapter.id);
  return !!published && new Date(chapter.updatedAt).getTime() > new Date(published.updatedAt).getTime();
}

/**
 * Publicar na Estante (`/books/:bookId/estante`): a ficha da obra (classificação, avisos, tags, uso de IA, situação,
 * visibilidade) e quais capítulos vão. Os leitores veem a cópia publicada; editar o rascunho não muda nada até
 * republicar.
 */
@Component({
  selector: 'app-publication',
  imports: [TPipe, ChapterScheduleComponent, WorkStatsComponent, BetaReadersComponent, SaleSetupComponent, BookRatingGateComponent, DatePipe, FormsModule, RouterLink, ButtonModule, MessageModule, ProgressSpinnerModule],
  template: `
    <div class="page narrow">
      <a [routerLink]="['/books', bookId()]" class="back-link"><i class="pi pi-arrow-left"></i> {{ 'shelf.publication.livro' | t }}</a>
      @if (book(); as b) {
        @if (!b.ageRating) { <app-book-rating-gate [bookId]="b.id" (saved)="onRated($event)" /> }
      }
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'shelf.publication.naEstante' | t }}</h1>
          <p class="page-subtitle">{{ 'shelf.publication.publiqueParaLeitoresDe' | t }}</p>
        </div>
      </div>

      @if (book(); as b) {
        @if (publication(); as p) {
          @if (p.removedAt) {
            <p-message severity="error" styleClass="block-message" data-publication-removed
              [text]="('shelf.publication.tiradaDaEstantePela' | t) + (p.removedReason ?? '') + ('shelf.publication.faleComOSuporte' | t)" />
          } @else {
            <section class="glass-card status" data-publication-status>
              <span><i class="pi pi-check-circle" aria-hidden="true"></i> {{ 'shelf.publication.publicada' | t: { p0: p.chapters.length, p1: (p.chapters.length === 1 ? ('shelf.publication.capitulo' | t) : ('shelf.publication.capitulos' | t)), p2: (p.visibility === 'public' ? ('shelf.publication.publica' | t) : p.visibility === 'private' ? ('shelf.publication.emLeituraBeta' | t) : ('shelf.publication.soComOLink' | t)) } }}</span>
              <a [routerLink]="['/estante/obra', p.slug]" data-publication-link>{{ 'shelf.publication.verNaEstante' | t }}</a>
            </section>
            @if (p.visibility === 'private') { <app-beta-readers [bookId]="b.id" [title]="b.title" /> }
            <app-chapter-schedule [bookId]="b.id" [chapters]="unpublished()" />
            <app-work-stats [bookId]="b.id" />
          }
        }

        <form class="stack" (ngSubmit)="publish()">
          <fieldset class="glass-card">
            <legend>{{ 'shelf.publication.classificacaoIndicativa' | t }}</legend>
            <div class="chips">
              @for (r of ratings; track r) {
                <label class="chip" [class.on]="rating === r">
                  <input type="radio" name="rating" [value]="r" [(ngModel)]="rating" [attr.data-rating]="r" />
                  {{ ratingLabel[r] }}
                </label>
              }
            </div>
            <p class="small muted">{{ 'shelf.publication.obras18AindaNao' | t }}</p>
          </fieldset>

          <fieldset class="glass-card">
            <legend>{{ 'shelf.publication.avisosDeConteudo' | t }}</legend>
            <div class="chips">
              @for (w of warnings; track w) {
                <label class="chip" [class.on]="chosenWarnings().has(w)">
                  <input type="checkbox" [checked]="chosenWarnings().has(w)" (change)="toggleWarning(w)"
                    [attr.data-warning]="w" />
                  {{ warningLabel[w] }}
                </label>
              }
            </div>
            <p class="small muted">{{ 'shelf.publication.oLeitorVeOs' | t }}</p>
          </fieldset>

          <fieldset class="glass-card">
            <legend>{{ 'shelf.publication.usoDeIaNo' | t }}</legend>
            @for (a of aiUses; track a) {
              <label class="option"><input type="radio" name="aiUse" [value]="a" [(ngModel)]="aiUse" [attr.data-ai-use]="a" />
                {{ aiLabel[a] }}</label>
            }
            <p class="small muted">{{ 'shelf.publication.apareceNaFichaDa' | t }}</p>
          </fieldset>

          <fieldset class="glass-card">
            <legend>{{ 'shelf.publication.situacaoEVisibilidade' | t }}</legend>
            <div class="chips">
              @for (s of statuses; track s) {
                <label class="chip" [class.on]="status === s">
                  <input type="radio" name="status" [value]="s" [(ngModel)]="status" [attr.data-status]="s" />
                  {{ statusLabel[s] }}
                </label>
              }
            </div>
            <label class="option"><input type="radio" name="visibility" value="public" [(ngModel)]="visibility" />
              {{ 'shelf.publication.publicaApareceNaVitrine' | t }}</label>
            <label class="option"><input type="radio" name="visibility" value="unlisted" [(ngModel)]="visibility"
              data-visibility-unlisted /> {{ 'shelf.publication.soComOLink2' | t }}</label>
            <label class="option"><input type="radio" name="visibility" value="private" [(ngModel)]="visibility"
              data-visibility-private /> {{ 'shelf.publication.leituraBeta' | t }}</label>
          </fieldset>

          <fieldset class="glass-card">
            <legend>{{ 'shelf.publication.tags' | t }}</legend>
            <label for="tags" class="small muted">{{ 'shelf.publication.ate10SeparadasPor' | t }}</label>
            <input id="tags" name="tags" class="text" [(ngModel)]="tagsText" data-publication-tags />
          </fieldset>

          <fieldset class="glass-card">
            <legend>{{ 'shelf.publication.capitulos2' | t }}</legend>
            <ul class="chapter-list">
              @for (c of b.chapters; track c.id) {
                <li>
                  <label class="option">
                    <input type="checkbox" [checked]="chosen().has(c.id)" (change)="toggleChapter(c.id)"
                      [attr.data-chapter]="c.position" />
                    <span>{{ c.title || ('shelf.publication.capitulo2' | t) + (c.position + 1) }}
                      @if (isPublished(c.id)) {
                        <small class="muted">{{ 'shelf.publication.publicado' | t }}
                          @if (changed(c)) { <strong class="changed">{{ 'shelf.publication.editadoDepois' | t }}</strong> }</small>
                      }
                    </span>
                  </label>
                  @if (isPublished(c.id)) {
                    <button type="button" class="text-button" (click)="unpublishChapter(c)">{{ 'shelf.publication.tirar' | t }}</button>
                  }
                </li>
              }
            </ul>
            <p class="small muted">{{ 'shelf.publication.osMarcadosSaoPublicados' | t }}</p>
          </fieldset>

          @if (!publication()) {
            <label class="option rights">
              <input type="checkbox" name="rights" [(ngModel)]="rights" data-publication-rights />
              <span class="small">{{ 'shelf.publication.confirmoQueOTexto' | t }}</span>
            </label>
          }

          @if (suggestion(); as s) {
            <section class="glass-card suggestion" role="alert" data-rating-suggestion>
              <p><strong>{{ 'shelf.publication.aRevisaoAutomaticaIndicou' | t: { p0: ratingLabel[s.suggestedRating] } }}</strong> {{ 'shelf.publication.paraEstaObraAcima' | t }}</p>
              @if (s.reasons.length) {
                <ul class="small">
                  @for (reason of s.reasons; track reason) { <li>{{ reason }}</li> }
                </ul>
              }
              <p class="small muted">{{ 'shelf.publication.aObraNaoVai' | t }}</p>
              <div class="suggestion-actions">
                <p-button type="button" [label]="('shelf.publication.publicarComo' | t) + ratingLabel[s.suggestedRating]" size="small"
                  [loading]="saving()" (onClick)="acceptSuggestion(s)" data-rating-accept />
                <p-button type="button" [label]="'shelf.publication.discordoPublicarEPedir' | t" severity="secondary" [outlined]="true"
                  size="small" [disabled]="saving()" (onClick)="contestSuggestion()" data-rating-contest />
              </div>
            </section>
          }
          @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" /> }

          <div class="actions">
            <p-button type="submit" [label]="publication() ? ('shelf.publication.atualizarNaEstante' | t) : ('shelf.publication.publicarNaEstante' | t)"
              icon="pi pi-send" [loading]="saving()" [disabled]="!canPublish()" data-publication-submit />
            @if (publication() && !publication()?.removedAt) {
              <p-button type="button" [label]="'shelf.publication.tirarDaEstante' | t" severity="danger" [text]="true" (onClick)="unpublish()"
                data-publication-remove />
            }
          </div>
        </form>

        @if (publication() && glossary().length) {
          <section class="feedback" aria-labelledby="glossary-title" data-author-glossary>
            <h2 id="glossary-title">{{ 'shelf.publication.glossarioSemSpoilers' | t }}</h2>
            <p class="small muted">{{ 'shelf.publication.glossarioExplica' | t }}</p>
            <ul class="feedback-list">
              @for (e of glossary(); track e.id) {
                <li class="glass-card feedback-item" [attr.data-glossary-entry]="e.name">
                  <label class="check small glossary-check">
                    <input type="checkbox" [checked]="!e.hidden" (change)="toggleGlossary(e.id, !e.hidden)"
                      [attr.aria-label]="('shelf.publication.mostrarNoGlossario' | t) + ' ' + e.name" data-glossary-show />
                    <strong>{{ e.name }}</strong>
                    <span class="muted">{{ 'shelf.publication.desdeOCapitulo' | t: { p0: e.chapter } }}</span>
                  </label>
                  <p class="feedback-quote small">“{{ e.excerpt }}”</p>
                </li>
              }
            </ul>
          </section>
        }

        @if (publication() && !publication()?.removedAt) {
          <app-sale-setup [bookId]="b.id" />
        }

        @if (publication(); as p) {
          <section class="feedback" aria-labelledby="feedback-title" data-reader-feedback>
            <h2 id="feedback-title">{{ 'shelf.publication.oQueOsLeitores' | t }}</h2>
            @if (commentEmails() !== null) {
              <label class="check small">
                <input type="checkbox" [checked]="commentEmails()" (change)="toggleCommentEmails()" data-comment-emails />
                {{ 'shelf.publication.avisarPorEMail' | t }}
              </label>
            }
            @if (comments().length === 0) {
              <p class="small muted">{{ 'shelf.publication.nenhumComentarioAindaCompartilhe' | t }}</p>
            }
            <ul class="feedback-list">
              @for (m of comments(); track m.id) {
                <li class="glass-card feedback-item" [class.fresh]="m.fresh" [attr.data-feedback]="m.id">
                  @if (m.fresh) { <span class="fresh-tag" data-fresh>{{ 'shelf.publication.novo' | t }}</span> }
                  <a class="small" [routerLink]="['/estante/obra', p.slug, m.chapterNumber]">{{ 'shelf.publication.cap' | t: { p0: m.chapterNumber, p1: m.chapterTitle } }}</a>
                  @if (m.quote) { <p class="feedback-quote small">“{{ m.quote }}”</p> }
                  <p class="feedback-body">{{ m.body }}</p>
                  <small class="muted">{{ m.authorName ?? ('shelf.publication.leitor' | t) }} · {{ m.createdAt | date: 'dd/MM/yyyy HH:mm' }}</small>
                </li>
              }
            </ul>
          </section>
        }
      } @else if (error(); as text) {
        <p class="muted">{{ text }}</p>
      } @else {
        <div class="center"><p-progress-spinner strokeWidth="4" /></div>
      }
    </div>
  `,
  styles: `
    fieldset { border: 1px solid var(--bs-border); margin: 0; display: flex; flex-direction: column; gap: .5rem; }
    legend { font-weight: 600; padding: 0 .3rem; }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; }
    .chip { display: inline-flex; align-items: center; gap: .3rem; min-height: 40px; padding: .2rem .8rem;
      border: 1px solid var(--bs-border); border-radius: 999px; font-size: .85rem; cursor: pointer; }
    .chip.on { border-color: var(--bs-accent); }
    .chip input { position: absolute; opacity: 0; pointer-events: none; }
    .option { display: flex; align-items: flex-start; gap: .5rem; min-height: 40px; padding-top: .5rem; }
    .text { width: 100%; min-height: var(--bs-touch); padding: .5rem .7rem; font: inherit; color: var(--bs-text);
      background: var(--bs-surface); border: 1px solid var(--bs-border); border-radius: var(--bs-radius-sm); }
    .chapter-list { list-style: none; margin: 0; padding: 0; }
    .chapter-list li { display: flex; justify-content: space-between; align-items: center; gap: .5rem;
      border-bottom: 1px solid var(--bs-border); }
    .changed { color: var(--bs-ember); font-weight: 600; }
    .text-button { background: none; border: 0; color: var(--bs-muted); font: inherit; font-size: .85rem;
      min-height: var(--bs-touch); cursor: pointer; }
    .status { display: flex; justify-content: space-between; align-items: center; gap: .5rem; flex-wrap: wrap;
      margin-bottom: 1rem; }
    .status i { color: var(--bs-success); }
    .rights { padding: 0; }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
    .center { display: flex; justify-content: center; }
    .suggestion { display: flex; flex-direction: column; gap: .5rem; padding: .9rem; margin-bottom: .8rem;
      border-color: var(--bs-ember); }
    .suggestion p, .suggestion ul { margin: 0; }
    .suggestion ul { padding-left: 1.1rem; }
    .suggestion-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
    .feedback { margin-top: 1.5rem; }
    .feedback h2 { font-size: 1.05rem; margin: 0 0 .6rem; }
    .feedback-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .6rem; }
    .feedback-item.fresh { border-color: var(--bs-ember); }
    .fresh-tag { align-self: flex-start; font-size: .7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em;
      color: var(--bs-ember); }
    .check { display: flex; align-items: center; gap: .5rem; margin: 0 0 .8rem; }
    .glossary-check { flex-wrap: wrap; margin: 0; }
    .feedback-item { display: flex; flex-direction: column; gap: .3rem; padding: .8rem; overflow-wrap: anywhere; }
    .feedback-quote { margin: 0; padding-left: .6rem; border-left: 3px solid var(--bs-ember); color: var(--bs-text-soft);
      font-style: italic; }
    .feedback-body { margin: 0; white-space: pre-line; }
  `,
})
export class PublicationComponent {
  private readonly shelf = inject(ShelfApi);
  private readonly manuscripts = inject(ManuscriptApi);

  readonly bookId = input.required<string>();

  readonly book = signal<BookDetail | null>(null);
  readonly publication = signal<Publication | null>(null);
  /** Capítulos do livro que ainda não estão na Estante (os que dá para agendar). */
  readonly unpublished = computed(() => {
    const published = new Set((this.publication()?.chapters ?? []).map((c) => c.chapterId));
    return (this.book()?.chapters ?? []).filter((c) => !published.has(c.id))
      .map((c) => ({ id: c.id, position: c.position + 1, title: c.title }));
  });
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly chosen = signal<Set<string>>(new Set());
  readonly chosenWarnings = signal<Set<string>>(new Set());
  readonly comments = signal<ReaderComment[]>([]);
  /** A revisão automática pediu uma classificação maior: o autor aceita ou contesta. */
  readonly suggestion = signal<RatingSuggestion | null>(null);
  readonly commentEmails = signal<boolean | null>(null);
  /** Glossário sem spoilers da obra: o autor esconde o que entregaria a história. */
  readonly glossary = signal<AuthorGlossaryEntry[]>([]);

  readonly ratings = RATINGS;
  readonly ratingLabel = RATING_LABEL;
  readonly warnings = WARNINGS;
  readonly warningLabel = WARNING_LABEL;
  readonly aiUses: AiUse[] = ['none', 'assisted', 'generated'];
  readonly aiLabel = AI_USE_LABEL;
  readonly statuses: WorkStatus[] = ['ongoing', 'complete', 'hiatus'];
  readonly statusLabel = STATUS_LABEL;

  rating: Rating | null = null;
  aiUse: AiUse | null = null;
  status: WorkStatus = 'ongoing';
  visibility: Visibility = 'public';
  tagsText = '';
  rights = false;

  readonly canPublish = computed(() => this.chosen().size > 0);

  constructor() {
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      const [book, publication] = await Promise.all([
        firstValueFrom(this.manuscripts.getBook(this.bookId())),
        firstValueFrom(this.shelf.publication(this.bookId())),
      ]);
      this.book.set(book);
      this.show(publication, book);
      if (publication) {
        const [comments, preferences] = await Promise.all([
          firstValueFrom(this.shelf.readerComments(this.bookId())),
          firstValueFrom(this.shelf.preferences()),
        ]);
        this.comments.set(comments);
        this.commentEmails.set(preferences.commentEmails);
        // Abriu: o que chegou até agora deixa de ser novo (a marca "Novo" fica até sair da tela)
        if (comments.some((m) => m.fresh)) {
          void firstValueFrom(this.shelf.markCommentsSeen(this.bookId())).catch(() => undefined);
        }
      }
    } catch (error) {
      this.error.set(problemMessage(error, translate('shelf.publication.naoFoiPossivelAbrir')));
    }
  }

  private async loadGlossary(): Promise<void> {
    try {
      this.glossary.set(await firstValueFrom(this.shelf.authorGlossary(this.bookId())));
    } catch {
      this.glossary.set([]);
    }
  }

  /** Mostra ou esconde a entrada para os leitores. */
  async toggleGlossary(entityId: string, hidden: boolean): Promise<void> {
    try {
      this.glossary.set(await firstValueFrom(this.shelf.setGlossaryHidden(this.bookId(), entityId, hidden)));
    } catch {
      await this.loadGlossary();
    }
  }

  async toggleCommentEmails(): Promise<void> {
    const next = !this.commentEmails();
    this.commentEmails.set(next);
    try {
      await firstValueFrom(this.shelf.savePreferences({ commentEmails: next }));
    } catch {
      this.commentEmails.set(!next);
    }
  }

  /** Classificação escolhida no aviso: vira a prévia, se a obra ainda não foi publicada. */
  onRated(book: BookDetail): void {
    this.book.set(book);
    this.rating ??= book.ageRating;
  }

  private show(p: Publication | null, book: BookDetail): void {
    this.publication.set(p);
    if (p) {
      void this.loadGlossary();
      this.rating = p.rating;
      this.aiUse = p.aiUse;
      this.status = p.status;
      this.visibility = p.visibility;
      this.tagsText = p.tags.join(', ');
      this.chosenWarnings.set(new Set(p.warnings));
      // Já publicada: marcados só os capítulos novos ou editados depois
      this.chosen.set(new Set(book.chapters.filter((c) => !this.isPublished(c.id) || changedSince(c, p)).map((c) => c.id)));
    } else {
      this.status = book.status === 'COMPLETE' ? 'complete' : 'ongoing';
      // A classificação do livro já vem como prévia; o autor confere antes de publicar
      this.rating = book.ageRating;
      this.chosen.set(new Set(book.chapters.filter((c) => c.wordCount > 0).map((c) => c.id)));
    }
  }

  isPublished(chapterId: string): boolean {
    return !!this.publication()?.chapters.some((c) => c.chapterId === chapterId);
  }

  changed(chapter: ChapterSummary): boolean {
    return changedSince(chapter, this.publication());
  }

  toggleChapter(id: string): void {
    const next = new Set(this.chosen());
    if (!next.delete(id)) {
      next.add(id);
    }
    this.chosen.set(next);
  }

  toggleWarning(warning: string): void {
    const next = new Set(this.chosenWarnings());
    if (!next.delete(warning)) {
      next.add(warning);
    }
    this.chosenWarnings.set(next);
  }

  async acceptSuggestion(s: RatingSuggestion): Promise<void> {
    this.rating = s.suggestedRating;
    for (const warning of s.warnings) {
      this.chosenWarnings.update((set) => new Set(set).add(warning));
    }
    await this.publish();
  }

  async contestSuggestion(): Promise<void> {
    await this.publish(true);
  }

  async publish(contestRating = false): Promise<void> {
    if (!this.rating || !this.aiUse) {
      this.error.set(translate('shelf.publication.escolhaAClassificacaoIndicativa'));
      return;
    }
    if (!this.publication() && !this.rights) {
      this.error.set(translate('shelf.publication.confirmeQueOTexto'));
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      const book = this.book() as BookDetail;
      const publication = await firstValueFrom(this.shelf.publish(this.bookId(), {
        rating: this.rating,
        warnings: [...this.chosenWarnings()],
        tags: parseTags(this.tagsText),
        aiUse: this.aiUse,
        status: this.status,
        visibility: this.visibility,
        chapterIds: [...this.chosen()],
        contestRating,
      }));
      this.suggestion.set(null);
      this.show(publication, book);
    } catch (error) {
      const problem = problemOf(error) as (RatingSuggestion & { code?: string }) | null;
      if (problem?.code === 'shelf_rating_too_low') {
        this.suggestion.set({ suggestedRating: problem.suggestedRating, reasons: problem.reasons ?? [],
          warnings: problem.warnings ?? [] });
        return;
      }
      this.suggestion.set(null);
      this.error.set(problemMessage(error, translate('shelf.publication.naoFoiPossivelPublicar')));
    } finally {
      this.saving.set(false);
    }
  }

  async unpublishChapter(chapter: ChapterSummary): Promise<void> {
    await firstValueFrom(this.shelf.unpublishChapter(this.bookId(), chapter.id));
    this.show(await firstValueFrom(this.shelf.publication(this.bookId())), this.book() as BookDetail);
  }

  async unpublish(): Promise<void> {
    if (!confirm(translate('shelf.publication.tirarAObraDa'))) {
      return;
    }
    await firstValueFrom(this.shelf.unpublish(this.bookId()));
    this.show(null, this.book() as BookDetail);
  }
}
