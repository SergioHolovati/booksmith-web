import { Component, computed, effect, inject, input, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { AssistApi } from '../../core/api/assist.api';
import { problemMessage } from '../../core/api/problem';
import { UniverseApi } from '../../core/api/universe.api';
import { TimelineEventUpdate, TimelineSuggestion } from '../../core/models/api.models';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

export interface BookOption {
  id: string;
  title: string;
}

/** O evento completo a partir da sugestão (o app cria o evento e preenche com isto). */
export function eventUpdateOf(s: TimelineSuggestion, version: number): TimelineEventUpdate {
  return {
    version,
    title: s.title,
    whenLabel: s.whenLabel || null,
    description: s.description || null,
    chapterId: s.chapterId,
    placeId: s.placeId,
    characterIds: s.characterIds,
    kind: null,
    date: null,
    loreIds: [],
  };
}

/**
 * Linha do tempo pela IA: lê o livro (todo, ou só os trechos de um personagem) e propõe os acontecimentos, com o
 * capítulo de onde vieram. Os que já estão na linha do tempo não se repetem: pedir de novo depois de escrever mais
 * atualiza a linha. O autor marca o que entra; nada é criado sem ele escolher.
 */
@Component({
  selector: 'app-timeline-suggestions',
  imports: [TPipe, FormsModule, ButtonModule, CheckboxModule, DialogModule, MessageModule],
  template: `
    <p-dialog [visible]="visible()" (visibleChange)="visible.set($event)" [modal]="true" [dismissableMask]="true"
      [header]="(characterName() ? 'universe.timelineAi.tituloPersonagem' : 'universe.timelineAi.titulo') | t: { nome: characterName() }"
      [style]="{ width: 'min(620px, calc(100vw - 24px))' }">
      <p class="small muted">{{ (characterName() ? 'universe.timelineAi.explicaPersonagem' : 'universe.timelineAi.explica') | t: { nome: characterName() } }}</p>

      @if (books().length > 1) {
        <label for="tl-book">{{ 'universe.timelineAi.livro' | t }}</label>
        <select id="tl-book" class="tl-select" [ngModel]="bookId()" (ngModelChange)="bookId.set($event); suggestions.set(null)">
          @for (b of books(); track b.id) { <option [value]="b.id">{{ b.title }}</option> }
        </select>
      }
      @if (books().length === 0) {
        <p-message severity="info" [text]="'universe.timelineAi.semLivro' | t" />
      }

      <div class="tl-ask">
        <p-button [label]="'universe.timelineAi.pedir' | t" icon="pi pi-sparkles" [loading]="loading()"
          [disabled]="!bookId() || loading() || adding()" (onClick)="ask()" data-timeline-ai-ask />
        @if (remaining() !== null) {
          <span class="small muted">{{ 'universe.timelineAi.usosRestantes' | t: { n: remaining() } }}</span>
        }
      </div>

      @if (error(); as text) { <p-message severity="error" [text]="text" /> }

      @if (suggestions(); as list) {
        @if (partial()) { <p-message severity="warn" [text]="'universe.timelineAi.parcial' | t" /> }
        @if (list.length === 0) {
          <p class="muted" data-timeline-ai-none>{{ (analyzed() === 0 ? 'universe.timelineAi.naoAparece' : 'universe.timelineAi.nadaNovo') | t: { nome: characterName() } }}</p>
        } @else {
          <ul class="tl-list">
            @for (s of list; track $index) {
              <li>
                <div class="tl-head">
                  <p-checkbox [inputId]="'tl-' + $index" [binary]="true" [ngModel]="chosen().has($index)" (ngModelChange)="toggle($index, $event)" />
                  <label [for]="'tl-' + $index"><strong>{{ s.title }}</strong></label>
                </div>
                <p class="tl-meta small muted">
                  @if (s.chapter) { <span>{{ 'universe.timelineAi.capitulo' | t: { n: s.chapter, titulo: s.chapterTitle } }}</span> }
                  @if (s.whenLabel) { <span>· {{ s.whenLabel }}</span> }
                  @if (s.placeName) { <span>· {{ s.placeName }}</span> }
                  @if (s.characterNames.length) { <span>· {{ s.characterNames.join(', ') }}</span> }
                </p>
                @if (s.description) { <p class="tl-desc">{{ s.description }}</p> }
              </li>
            }
          </ul>
        }
      }

      <ng-template #footer>
        <p-button [label]="'universe.timelineAi.adicionar' | t: { n: chosen().size }" icon="pi pi-plus" data-timeline-ai-add
          [disabled]="chosen().size === 0 || adding()" [loading]="adding()" (onClick)="add()" />
      </ng-template>
    </p-dialog>
  `,
  styles: `
    .tl-select { width: 100%; margin: .25rem 0 .5rem; padding: .5rem; border-radius: 8px; background: var(--p-inputtext-background); color: inherit; border: 1px solid var(--p-inputtext-border-color); }
    .tl-ask { display: flex; align-items: center; gap: .75rem; flex-wrap: wrap; margin: .5rem 0; }
    .tl-list { list-style: none; padding: 0; margin: .5rem 0 0; display: grid; gap: .75rem; max-height: 50vh; overflow-y: auto; }
    .tl-head { display: flex; align-items: center; gap: .5rem; }
    .tl-head label { cursor: pointer; }
    .tl-meta { margin: .15rem 0 0 1.9rem; display: flex; flex-wrap: wrap; gap: .25rem; }
    .tl-desc { margin: .25rem 0 0 1.9rem; overflow-wrap: anywhere; }
  `,
})
export class TimelineSuggestionsComponent {
  private readonly assist = inject(AssistApi);
  private readonly universe = inject(UniverseApi);
  private readonly toast = inject(MessageService);

  readonly universeId = input.required<string>();
  readonly books = input<BookOption[]>([]);
  /** Só a linha do tempo deste personagem. */
  readonly characterId = input<string | null>(null);
  readonly characterName = input<string>('');
  readonly visible = model(false);
  /** Quantos eventos entraram na linha do tempo. */
  readonly added = output<number>();

  readonly bookId = signal<string | null>(null);
  readonly suggestions = signal<TimelineSuggestion[] | null>(null);
  readonly chosen = signal<ReadonlySet<number>>(new Set());
  readonly analyzed = signal(0);
  readonly partial = signal(false);
  readonly loading = signal(false);
  readonly adding = signal(false);
  readonly error = signal<string | null>(null);
  readonly remaining = computed(() => this.assist.status()?.remaining ?? null);

  constructor() {
    void this.assist.ensureStatus();
    effect(() => {
      const books = this.books();
      if (!this.bookId() || !books.some((b) => b.id === this.bookId())) {
        this.bookId.set(books[0]?.id ?? null);
      }
    });
  }

  async ask(): Promise<void> {
    const bookId = this.bookId();
    if (!bookId) {
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const result = await firstValueFrom(this.assist.suggestTimeline(bookId, this.characterId()));
      this.suggestions.set(result.suggestions);
      this.analyzed.set(result.analyzedChapters);
      this.partial.set(result.partial);
      this.chosen.set(new Set(result.suggestions.map((_, i) => i)));
    } catch (error) {
      this.error.set(problemMessage(error, translate('universe.timelineAi.falhou')));
    } finally {
      this.loading.set(false);
    }
  }

  toggle(index: number, on: boolean): void {
    const next = new Set(this.chosen());
    if (on) {
      next.add(index);
    } else {
      next.delete(index);
    }
    this.chosen.set(next);
  }

  /** Cria os escolhidos no fim da linha do tempo, na ordem da história. */
  async add(): Promise<void> {
    const list = this.suggestions() ?? [];
    const picked = list.filter((_, i) => this.chosen().has(i));
    this.adding.set(true);
    let count = 0;
    try {
      for (const s of picked) {
        const created = await firstValueFrom(this.universe.createEvent(this.universeId(), s.title));
        await firstValueFrom(this.universe.updateEvent(created.id, eventUpdateOf(s, created.version)));
        count++;
      }
      this.toast.add({ severity: 'success', summary: translate('universe.timelineAi.adicionados', { n: count }) });
      this.suggestions.set(null);
      this.chosen.set(new Set());
      this.visible.set(false);
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('universe.timelineAi.adicionarFalhou', { n: count })) });
    } finally {
      this.adding.set(false);
      if (count > 0) {
        this.added.emit(count);
      }
    }
  }
}
