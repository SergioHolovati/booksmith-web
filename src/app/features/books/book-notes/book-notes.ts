import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';

import { BookNote, BookNoteSource } from '../../../core/api/book-notes.api';
import { since } from '../../../core/util/relative-time';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';
import { BookNotesStore } from './book-notes-store';

/** De quem é a nota: as que o autor escreve ficam separadas das respostas guardadas da IA. */
export type NoteOwner = 'author' | 'ai';

export function noteOwner(note: BookNote): NoteOwner {
  return note.source === 'author' ? 'author' : 'ai';
}

/** As notas de um dono que casam com a busca (as fixadas e mais novas já vêm primeiro da API). */
export function filterNotes(notes: BookNote[], owner: NoteOwner, query: string): BookNote[] {
  const q = query.trim().toLowerCase();
  return notes.filter((n) => noteOwner(n) === owner
    && (!q || `${n.title ?? ''} ${n.body}`.toLowerCase().includes(q)));
}

/** "Minha", "Pergunta ao livro", "Revisão" ou "Ideias". */
export function noteSourceLabel(source: BookNoteSource): string {
  switch (source) {
    case 'ask': return translate('books.bookNotes.origemPergunta');
    case 'review': return translate('books.bookNotes.origemRevisao');
    case 'ideas': return translate('books.bookNotes.origemIdeias');
    default: return translate('books.bookNotes.origemAutor');
  }
}

/**
 * Notas do livro, em duas abas separadas: as que o autor escreve e as respostas da IA sobre o texto (pergunta ao
 * livro, revisão, ideias), guardadas na hora para não se perder.
 */
@Component({
  selector: 'app-book-notes',
  imports: [TPipe, RouterLink, FormsModule, ButtonModule, InputTextModule, ProgressSpinnerModule, TextareaModule,
    TooltipModule],
  providers: [BookNotesStore],
  templateUrl: './book-notes.html',
  styleUrl: './book-notes.scss',
})
export class BookNotesComponent {
  private readonly store = inject(BookNotesStore);

  readonly bookId = input.required<string>();

  readonly notes = this.store.notes;
  readonly loading = this.store.loading;
  readonly error = this.store.error;
  readonly busy = this.store.busy;
  readonly confirmingClear = this.store.confirmingClear;
  /** Minhas notas ou as da IA: nunca misturadas. */
  readonly tab = signal<NoteOwner>('author');
  readonly query = signal('');
  readonly editing = signal<string | null>(null);
  readonly shown = computed(() => filterNotes(this.notes(), this.tab(), this.query()));
  readonly mineCount = computed(() => this.notes().filter((n) => noteOwner(n) === 'author').length);
  readonly aiCount = computed(() => this.notes().length - this.mineCount());

  newTitle = '';
  newBody = '';
  newPlot = false;
  editTitle = '';
  editBody = '';

  constructor() {
    queueMicrotask(() => void this.load());
  }

  load(): Promise<void> {
    return this.store.load(this.bookId());
  }

  async add(): Promise<void> {
    if (await this.store.add(this.newTitle, this.newBody, null, this.newPlot)) {
      this.newTitle = '';
      this.newBody = '';
      this.newPlot = false;
    }
  }

  startEdit(note: BookNote): void {
    this.editing.set(note.id);
    this.editTitle = note.title ?? '';
    this.editBody = note.body;
  }

  async saveEdit(note: BookNote): Promise<void> {
    if (await this.store.save(note, this.editTitle, this.editBody)) {
      this.editing.set(null);
    }
  }

  togglePin(note: BookNote): Promise<boolean> {
    return this.store.togglePin(note);
  }

  setPlot(note: BookNote, plot: 'open' | 'resolved' | 'none'): Promise<boolean> {
    return this.store.setPlot(note, plot);
  }

  clearAi(): Promise<boolean> {
    return this.store.clearAi();
  }

  remove(note: BookNote): Promise<boolean> {
    return this.store.remove(note);
  }

  copy(note: BookNote): Promise<void> {
    return this.store.copy(note);
  }

  sourceLabel(source: BookNoteSource): string {
    return noteSourceLabel(source);
  }

  ago(note: BookNote): string {
    return since(new Date(note.createdAt));
  }
}
