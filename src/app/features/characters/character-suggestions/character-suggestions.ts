import { Component, computed, inject, input, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { firstValueFrom } from 'rxjs';

import { AssistApi } from '../../../core/api/assist.api';
import { problemMessage } from '../../../core/api/problem';
import { UniverseApi } from '../../../core/api/universe.api';
import { CharacterSheet, CharacterSuggestion } from '../../../core/models/api.models';
import { applyFieldValues } from '../appearance-ai';
import { ROLE_LABEL } from '../character-labels';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

/** Nomes que o autor dispensou, por livro, neste aparelho (não voltam a aparecer na lista). */
function dismissedKey(bookId: string): string {
  return `bs.characterSuggestions.dismissed.${bookId}`;
}

export function readDismissed(bookId: string): string[] {
  try {
    const raw = localStorage.getItem(dismissedKey(bookId));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveDismissed(bookId: string, names: string[]): void {
  try {
    localStorage.setItem(dismissedKey(bookId), JSON.stringify(names.slice(-200)));
  } catch {
    // sem armazenamento, só não lembra na próxima vez
  }
}

/** A ficha que nasce da sugestão: papel, idade, ocupação e o resumo nas anotações (o autor revisa depois). */
export function sheetOf(s: CharacterSuggestion): CharacterSheet {
  const sheet: CharacterSheet = { role: s.role };
  if (s.age) {
    sheet.age = s.age;
  }
  if (s.occupation) {
    sheet.occupation = s.occupation;
  }
  if (s.summary) {
    sheet.notes = translate('universe.characterSuggestions.doLivroSugestaoDa', { p0: s.summary });
  }
  return sheet;
}

/**
 * "Sugerir personagens do livro": o app acha os nomes que se repetem no texto e ainda não têm ficha, e a IA diz
 * quem é personagem, com papel, resumo e a aparência que o texto descreve. Cada sugestão vira ficha com um toque.
 */
@Component({
  selector: 'app-character-suggestions',
  imports: [TPipe, ButtonModule, MessageModule],
  template: `
    <section class="glass-card suggest" aria-labelledby="suggest-title">
      <div class="suggest-head">
        <div>
          <h2 id="suggest-title">{{ 'universe.characterSuggestions.personagensDoLivro' | t }}</h2>
          <p class="small muted">{{ 'universe.characterSuggestions.oAppProcuraNo' | t }}</p>
        </div>
        <p-button [label]="'universe.characterSuggestions.sugerirPersonagens' | t" icon="pi pi-sparkles" size="small" severity="secondary"
          [outlined]="true" [loading]="loading()" (onClick)="suggest()" data-characters-suggest />
      </div>
      @if (error(); as text) { <p-message severity="error" [text]="text" styleClass="block-message" /> }
      @if (done() && visible().length === 0 && !error()) {
        <p class="small muted" data-characters-none>{{ 'universe.characterSuggestions.nenhumPersonagemNovoNo' | t }}</p>
      }
      <ul class="cards">
        @for (s of visible(); track s.name) {
          <li class="card" [attr.data-suggestion]="s.name">
            <div class="card-head">
              <strong>{{ s.name }}</strong>
              <span class="status-chip">{{ roleLabel[s.role] }}</span>
              <small class="muted">{{ 'universe.characterSuggestions.noLivro' | t: { p0: s.mentions, p1: (s.mentions === 1 ? 'vez' : 'vezes') } }}</small>
            </div>
            @if (s.aliases.length) { <small class="muted">{{ 'universe.characterSuggestions.tambem' | t: { p0: s.aliases.join(', ') } }}</small> }
            @if (s.summary) { <p class="small">{{ s.summary }}</p> }
            @if (s.appearance.length) {
              <p class="small muted">{{ 'universe.characterSuggestions.aparenciaNoTexto' | t: { p0: describe(s) } }}</p>
            }
            <div class="actions">
              <p-button [label]="'universe.characterSuggestions.criarFicha' | t" icon="pi pi-plus" size="small" [loading]="creating() === s.name"
                [disabled]="creating() !== null" (onClick)="create(s)" data-suggestion-create />
              <p-button [label]="'universe.characterSuggestions.ignorar' | t" size="small" severity="secondary" [text]="true"
                [disabled]="creating() !== null" (onClick)="dismiss(s)" data-suggestion-dismiss />
            </div>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .suggest { display: flex; flex-direction: column; gap: .6rem; padding: .9rem; margin-bottom: 1rem; }
    .suggest-head { display: flex; flex-wrap: wrap; gap: .6rem; justify-content: space-between; align-items: flex-start; }
    .suggest h2 { font-size: 1rem; margin: 0 0 .2rem; }
    .suggest p { margin: 0; }
    .cards { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .5rem; }
    .card { display: flex; flex-direction: column; gap: .3rem; padding: .7rem; border: 1px solid var(--bs-border);
      border-radius: 10px; overflow-wrap: anywhere; }
    .card-head { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
    .actions { display: flex; flex-wrap: wrap; gap: .4rem; }
  `,
})
export class CharacterSuggestionsComponent {
  private readonly assist = inject(AssistApi);
  private readonly universe = inject(UniverseApi);

  readonly bookId = input.required<string>();
  readonly universeId = input.required<string>();
  /** Uma ficha foi criada: a lista de personagens recarrega. */
  readonly created = output<void>();

  readonly suggestions = signal<CharacterSuggestion[]>([]);
  readonly dismissed = signal<string[]>([]);
  readonly visible = computed(() => this.suggestions().filter((s) => !this.dismissed().includes(s.name)));
  readonly loading = signal(false);
  readonly done = signal(false);
  readonly creating = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly roleLabel = ROLE_LABEL;

  describe(s: CharacterSuggestion): string {
    return s.appearance.map((a) => a.value).join(', ');
  }

  async suggest(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.dismissed.set(readDismissed(this.bookId()));
    try {
      const result = await firstValueFrom(this.assist.suggestCharacters(this.bookId()));
      this.suggestions.set(result.suggestions);
      this.done.set(true);
    } catch (error) {
      this.error.set(problemMessage(error, translate('universe.characterSuggestions.naoFoiPossivelProcurar')));
    } finally {
      this.loading.set(false);
    }
  }

  dismiss(s: CharacterSuggestion): void {
    const next = [...this.dismissed(), s.name];
    this.dismissed.set(next);
    saveDismissed(this.bookId(), next);
  }

  async create(s: CharacterSuggestion): Promise<void> {
    this.creating.set(s.name);
    this.error.set(null);
    try {
      const form = await firstValueFrom(this.universe.appearanceForm());
      const character = await firstValueFrom(this.universe.createCharacter(this.universeId(), s.name));
      await firstValueFrom(this.universe.updateCharacter(character.id, {
        version: character.version,
        name: s.name,
        aliases: s.aliases,
        sheet: sheetOf(s),
        appearance: applyFieldValues(form, {}, s.appearance),
      }));
      this.suggestions.update((list) => list.filter((x) => x.name !== s.name));
      this.created.emit();
    } catch (error) {
      this.error.set(problemMessage(error, translate('universe.characterSuggestions.naoFoiPossivelCriar', { p0: s.name })));
    } finally {
      this.creating.set(null);
    }
  }
}
