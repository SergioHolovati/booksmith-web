import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { AssistApi, PlannedChapter } from '../../../core/api/assist.api';
import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { problemMessage } from '../../../core/api/problem';
import { translate } from '../../../core/i18n/i18n';
import type { TranslationKey } from '../../../core/i18n/types';
import { TPipe } from '../../../core/i18n/t.pipe';
import { BookDetail } from '../../../core/models/api.models';

/** As estruturas oferecidas (o texto vai para a IA no idioma da pessoa); a primeira deixa a IA escolher. */
export const STRUCTURES: { key: TranslationKey; fiction: boolean }[] = [
  { key: 'books.skeleton.estruturaLivre', fiction: false },
  { key: 'books.skeleton.tresAtos', fiction: true },
  { key: 'books.skeleton.jornada', fiction: true },
  { key: 'books.skeleton.saveTheCat', fiction: true },
  { key: 'books.skeleton.kishotenketsu', fiction: true },
  { key: 'books.skeleton.romance', fiction: true },
  { key: 'books.skeleton.misterio', fiction: true },
  { key: 'books.skeleton.didatico', fiction: false },
];
export const CHAPTER_COUNTS = [6, 12, 20, 30];

/** Um capítulo proposto, com a marca de incluir ou não. */
export interface DraftChapter extends PlannedChapter {
  include: boolean;
}

/** Os que vão ser criados: marcados e com título ou plano. */
export function chosenChapters(drafts: DraftChapter[]): PlannedChapter[] {
  return drafts.filter((d) => d.include && (d.title.trim() || d.plan.trim()))
    .map((d) => ({ title: d.title.trim(), plan: d.plan.trim() }));
}

/**
 * "Montar o esqueleto com IA" (`/books/:id/esqueleto`): a pessoa conta a ideia, escolhe quantos capítulos e a
 * estrutura; o modelo mais preciso propõe os próximos capítulos com o plano de cada um. Ela edita, desmarca o que não
 * quer e cria os capítulos vazios, com o plano no topo. Só nos planos pagos (limite semanal do modelo preciso).
 */
@Component({
  selector: 'app-skeleton-builder',
  imports: [TPipe, RouterLink, FormsModule, ButtonModule, MessageModule],
  template: `
    <div class="page narrow">
      <a [routerLink]="['/books', bookId()]" class="back-link"><i class="pi pi-arrow-left"></i>
        {{ book()?.title ?? ('books.skeleton.livro' | t) }}</a>
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'books.skeleton.titulo' | t }}</h1>
          <p class="page-subtitle">{{ 'books.skeleton.subtitulo' | t }}</p>
        </div>
      </div>

      @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" /> }

      @if (quota() === 0 && drafts().length === 0) {
        <p-message severity="info" styleClass="block-message" data-skeleton-paid
          [text]="(paid() ? 'books.skeleton.semanaUsada' : 'books.skeleton.soPago') | t" />
        @if (!paid()) { <a class="p-button" routerLink="/plano">{{ 'books.skeleton.verPlanos' | t }}</a> }
      } @else if (drafts().length === 0) {
        <form class="stack" (ngSubmit)="build()">
          <label for="premise" class="field-label">{{ 'books.skeleton.premissa' | t }}</label>
          <textarea id="premise" name="premise" class="bs-input" rows="5" maxlength="3000" [(ngModel)]="premise"
            [placeholder]="'books.skeleton.premissaExemplo' | t" data-skeleton-premise></textarea>
          <p class="muted small">{{ 'books.skeleton.premissaDica' | t }}</p>

          <span class="field-label">{{ 'books.skeleton.quantos' | t }}</span>
          <div class="chips">
            @for (n of counts; track n) {
              <button type="button" class="chip" [class.on]="chapters === n" (click)="chapters = n" [attr.data-count]="n">{{ n }}</button>
            }
            <input type="number" name="chapters" class="bs-input count" min="3" max="40" [(ngModel)]="chapters"
              [attr.aria-label]="'books.skeleton.quantos' | t" />
          </div>

          <span class="field-label">{{ 'books.skeleton.estrutura' | t }}</span>
          <div class="chips">
            @for (s of structures; track s.key; let i = $index) {
              <button type="button" class="chip" [class.on]="structure === i" (click)="structure = i">{{ s.key | t }}</button>
            }
          </div>

          <label for="wishes" class="field-label">{{ 'books.skeleton.pedidos' | t }}</label>
          <textarea id="wishes" name="wishes" class="bs-input" rows="2" maxlength="500" [(ngModel)]="wishes"
            [placeholder]="'books.skeleton.pedidosExemplo' | t"></textarea>

          @if (existing() > 0) { <p class="small muted">{{ 'books.skeleton.continuar' | t: { count: existing() } }}</p> }
          @if (busy()) { <p class="small thinking" aria-live="polite">{{ 'books.skeleton.pensando' | t }}</p> }
          <p-button type="submit" [label]="'books.skeleton.montar' | t" icon="pi pi-sparkles" styleClass="full-width"
            [loading]="busy()" data-skeleton-build />
          @if (quota() !== null && quota()! > 0 && quota()! < 999) {
            <p class="small muted">{{ 'books.skeleton.restantes' | t: { count: quota()! } }}</p>
          }
          <a class="small" [routerLink]="['/books', bookId(), 'sumario']">{{ 'books.skeleton.ouPeloSumario' | t }}</a>
        </form>
      } @else {
        @if (note()) {
          <section class="glass-card note">
            <strong class="small">{{ 'books.skeleton.logica' | t }}</strong>
            <p class="small">{{ note() }}</p>
          </section>
        }
        <ol class="drafts" [start]="existing() + 1" data-skeleton-drafts>
          @for (d of drafts(); track $index; let i = $index) {
            <li class="glass-card draft" [class.off]="!d.include">
              <label class="include small"><input type="checkbox" [checked]="d.include" (change)="set(i, { include: !d.include })" />
                {{ 'books.skeleton.incluir' | t }} · {{ existing() + i + 1 }}</label>
              <input class="bs-input" maxlength="120" [ngModel]="d.title" (ngModelChange)="set(i, { title: $event })"
                [attr.aria-label]="'books.skeleton.tituloDoCapitulo' | t: { n: existing() + i + 1 }" />
              <textarea class="bs-input" rows="3" maxlength="2000" [ngModel]="d.plan" (ngModelChange)="set(i, { plan: $event })"
                [attr.aria-label]="'books.skeleton.planoDoCapitulo' | t: { n: existing() + i + 1 }"></textarea>
            </li>
          }
        </ol>
        <div class="actions">
          <p-button [label]="'books.skeleton.criar' | t: { count: chosen().length }" icon="pi pi-check" styleClass="full-width"
            [loading]="busy()" [disabled]="chosen().length === 0" (onClick)="create()" data-skeleton-create />
          <p-button [label]="'books.skeleton.montarDeNovo' | t" severity="secondary" [text]="true" [disabled]="busy() || quota() === 0"
            (onClick)="drafts.set([])" />
        </div>
      }
    </div>
  `,
  styles: `
    .narrow { max-width: 720px; }
    .back-link { display: inline-flex; align-items: center; gap: .4rem; min-height: var(--bs-touch); color: var(--bs-ember); }
    .stack { display: flex; flex-direction: column; gap: .5rem; }
    textarea.bs-input { width: 100%; font-family: inherit; line-height: 1.5; }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
    .chip { min-height: 40px; padding: .2rem .8rem; border: 1px solid var(--bs-border); border-radius: 999px; background: none;
      color: var(--bs-text); font: inherit; font-size: .85rem; cursor: pointer; }
    .chip.on { border-color: var(--bs-ember); }
    .count { width: 5rem; min-height: 40px; }
    .thinking { color: var(--bs-ember); }
    .note { padding: .8rem; margin-bottom: .8rem; }
    .note p { margin: .3rem 0 0; }
    .drafts { display: flex; flex-direction: column; gap: .6rem; margin: 0; padding: 0; list-style: none; }
    .draft { display: flex; flex-direction: column; gap: .4rem; padding: .7rem; }
    .draft.off { opacity: .55; }
    .draft .bs-input { width: 100%; }
    .include { display: flex; align-items: center; gap: .4rem; min-height: 32px; }
    .actions { display: flex; flex-direction: column; gap: .5rem; margin-top: 1rem; }
    a.p-button { text-decoration: none; }
  `,
})
export class SkeletonBuilderComponent {
  private readonly manuscripts = inject(ManuscriptApi);
  private readonly assist = inject(AssistApi);
  private readonly router = inject(Router);
  private readonly toast = inject(MessageService);

  readonly bookId = input.required<string>();
  readonly book = signal<BookDetail | null>(null);
  readonly quota = signal<number | null>(null);
  /** Conta paga: o limite existe (só acabou na semana). */
  readonly paid = signal(false);
  readonly drafts = signal<DraftChapter[]>([]);
  readonly note = signal('');
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly existing = computed(() => this.book()?.chapters.length ?? 0);
  readonly chosen = computed(() => chosenChapters(this.drafts()));
  readonly counts = CHAPTER_COUNTS;
  readonly structures = STRUCTURES;

  premise = '';
  chapters = 12;
  structure = 0;
  wishes = '';

  constructor() {
    queueMicrotask(() => void this.load());
  }

  private async load(): Promise<void> {
    try {
      const [book, quota] = await Promise.all([
        firstValueFrom(this.manuscripts.getBook(this.bookId())),
        firstValueFrom(this.assist.skeletonQuota()),
      ]);
      this.book.set(book);
      this.premise = book.synopsis ?? '';
      this.quota.set(quota.remaining);
      this.paid.set(quota.paid);
    } catch (error) {
      this.error.set(problemMessage(error, translate('books.skeleton.naoFoiPossivel')));
    }
  }

  set(position: number, change: Partial<DraftChapter>): void {
    this.drafts.update((list) => list.map((d, i) => (i === position ? { ...d, ...change } : d)));
  }

  async build(): Promise<void> {
    await this.run('books.skeleton.naoFoiPossivel', async () => {
      const structure = this.structure === 0 ? '' : translate(STRUCTURES[this.structure].key);
      const result = await firstValueFrom(this.assist.skeleton(this.bookId(), {
        premise: this.premise.trim(),
        chapters: Math.min(40, Math.max(3, Math.round(this.chapters || 12))),
        structure,
        wishes: this.wishes.trim(),
      }));
      this.note.set(result.note);
      this.quota.set(result.preciseRemaining);
      this.drafts.set(result.chapters.map((c) => ({ ...c, include: true })));
    });
  }

  async create(): Promise<void> {
    await this.run('books.skeleton.naoFoiPossivelCriar', async () => {
      const result = await firstValueFrom(this.manuscripts.createSkeleton(this.bookId(), this.chosen()));
      this.toast.add({ severity: 'success', summary: translate('books.skeleton.criados', { count: result.chapters.length }), life: 4000 });
      await this.router.navigate(['/books', this.bookId()]);
    });
  }

  private async run(fallback: TranslationKey, action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (error) {
      this.error.set(problemMessage(error, translate(fallback)));
    } finally {
      this.busy.set(false);
    }
  }
}
