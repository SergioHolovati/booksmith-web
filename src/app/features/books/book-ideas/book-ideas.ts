import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';

import { AssistApi } from '../../../core/api/assist.api';
import { BookTypesApi, localized } from '../../../core/api/book-types.api';
import { BookGenre } from '../../../core/models/api.models';
import { AiSuggestComponent } from '../../../shared/assist/ai-suggest';
import { TPipe } from '../../../core/i18n/t.pipe';

/**
 * "Ideias da IA" do tipo do livro, no lugar das ideias de enredo da ficção: na biografia, perguntas para entrevistas e
 * o que falta pesquisar; no didático, exercícios e perguntas de revisão; nas receitas, variações… O pedido de cada uma
 * fica no catálogo do servidor. Nada vai para o texto: as ideias ficam nas notas do livro.
 */
@Component({
  selector: 'app-book-ideas',
  imports: [TPipe, AiSuggestComponent],
  template: `
    @if (enabled() && ideas().length) {
      <section class="glass-card book-ideas" aria-labelledby="book-ideas-title" data-book-ideas>
        <button type="button" class="head" [attr.aria-expanded]="open()" (click)="open.set(!open())">
          <i class="pi pi-lightbulb" aria-hidden="true"></i>
          <span class="text">
            <strong id="book-ideas-title">{{ 'books.bookIdeas.titulo' | t }}</strong>
            <small class="muted">{{ 'books.bookIdeas.explica' | t }}</small>
          </span>
          <i class="pi muted" [class.pi-chevron-down]="!open()" [class.pi-chevron-up]="open()" aria-hidden="true"></i>
        </button>
        @if (open()) {
          <div class="body">
            <div class="fields" role="group" [attr.aria-label]="'books.bookIdeas.sobreOQue' | t">
              @for (i of ideas(); track i.id) {
                <button type="button" class="chip" [class.on]="field() === i.id" [attr.aria-pressed]="field() === i.id"
                  (click)="field.set(i.id)" [attr.data-book-idea]="i.id">{{ i.label }}</button>
              }
            </div>
            @if (current(); as c) {
              @for (f of [c.id]; track f) {
                <app-ai-suggest kind="book" [field]="c.id" [fieldLabel]="c.label" [bookId]="bookId()"
                  [defaultMode]="c.mode" [appendable]="false" [startOpen]="true" />
              }
            }
          </div>
        }
      </section>
    }
  `,
  styles: `
    .book-ideas { padding: 0; overflow: hidden; }
    .head {
      display: flex; align-items: center; gap: .85rem; width: 100%; min-height: 64px; padding: .85rem 1rem;
      border: none; background: none; color: var(--bs-text); font: inherit; text-align: left; cursor: pointer;
    }
    .head > .pi-lightbulb { color: var(--bs-accent-light); font-size: 1.1rem; }
    .text { display: flex; flex: 1; flex-direction: column; gap: .15rem; min-width: 0; }
    .body { display: flex; flex-direction: column; gap: .6rem; padding: 0 1rem 1rem; }
    .fields { display: flex; flex-wrap: wrap; gap: .4rem; }
    .chip {
      min-height: 40px; padding: 0 .85rem; border: 1px solid var(--bs-border); border-radius: 999px;
      background: var(--bs-surface); color: var(--bs-text-soft); font: inherit; font-size: .85rem; cursor: pointer;
    }
    .chip.on { border-color: var(--bs-ember); background: var(--bs-sand-soft); color: var(--bs-text); }
  `,
})
export class BookIdeasComponent {
  private readonly api = inject(AssistApi);
  private readonly types = inject(BookTypesApi);

  readonly bookId = input.required<string>();
  readonly genre = input.required<BookGenre>();

  readonly open = signal(false);
  readonly ideas = computed(() => (this.types.of(this.genre())?.ideas ?? []).map((i) => ({
    id: i.id,
    label: localized(i.label),
    mode: i.mode ?? 'ideas',
  })));
  readonly field = linkedSignal(() => this.ideas()[0]?.id ?? '');
  readonly current = computed(() => this.ideas().find((i) => i.id === this.field()) ?? null);
  readonly enabled = computed(() => this.api.status()?.enabled === true);

  constructor() {
    void this.api.ensureStatus();
    void this.types.ensure();
  }
}
