import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TextareaModule } from 'primeng/textarea';

import { BookNote, BookNoteSource } from '../../../core/api/book-notes.api';
import { since } from '../../../core/util/relative-time';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';
import { BookNotesStore } from './book-notes-store';

export type NoteFilter = 'all' | 'author' | 'ai';

/** As notas que o filtro mostra (as fixadas e mais novas já vêm primeiro da API). */
export function filterNotes(notes: BookNote[], filter: NoteFilter, query: string): BookNote[] {
  const q = query.trim().toLowerCase();
  return notes.filter((n) => (filter === 'all' || (filter === 'author') === (n.source === 'author'))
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
 * Notas do livro: o que o autor anota e cada resposta da IA sobre o texto (pergunta ao livro, revisão, ideias),
 * guardada na hora para não se perder.
 */
@Component({
  selector: 'app-book-notes',
  imports: [TPipe, RouterLink, FormsModule, ButtonModule, InputTextModule, ProgressSpinnerModule, TextareaModule],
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
  readonly filter = signal<NoteFilter>('all');
  readonly query = signal('');
  readonly editing = signal<string | null>(null);
  readonly shown = computed(() => filterNotes(this.notes(), this.filter(), this.query()));

  newTitle = '';
  newBody = '';
  editTitle = '';
  editBody = '';

  constructor() {
    queueMicrotask(() => void this.load());
  }

  load(): Promise<void> {
    return this.store.load(this.bookId());
  }

  async add(): Promise<void> {
    if (await this.store.add(this.newTitle, this.newBody)) {
      this.newTitle = '';
      this.newBody = '';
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
