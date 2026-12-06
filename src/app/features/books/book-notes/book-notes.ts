import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TextareaModule } from 'primeng/textarea';
import { firstValueFrom } from 'rxjs';

import { BookNote, BookNoteSource, BookNotesApi } from '../../../core/api/book-notes.api';
import { problemMessage } from '../../../core/api/problem';
import { since } from '../../../core/util/relative-time';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';

export type NoteFilter = 'all' | 'author' | 'ai';

/** As notas que o filtro mostra (as fixadas e mais novas já vêm primeiro da API). */
export function filterNotes(notes: BookNote[], filter: NoteFilter, query: string): BookNote[] {
  const q = query.trim().toLowerCase();
  return notes.filter((n) => (filter === 'all' || (filter === 'author') === (n.source === 'author'))
    && (!q || `${n.title ?? ''} ${n.body}`.toLowerCase().includes(q)));
}

/**
 * Notas do livro: o que o autor anota e cada resposta da IA sobre o texto (pergunta ao livro, revisão, ideias),
 * guardada na hora para não se perder.
 */
@Component({
  selector: 'app-book-notes',
  imports: [TPipe, RouterLink, FormsModule, ButtonModule, InputTextModule, ProgressSpinnerModule, TextareaModule],
  templateUrl: './book-notes.html',
  styleUrl: './book-notes.scss',
})
export class BookNotesComponent {
  private readonly api = inject(BookNotesApi);
  private readonly toast = inject(MessageService);

  readonly bookId = input.required<string>();

  readonly notes = signal<BookNote[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly busy = signal<string | null>(null);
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

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.notes.set(await firstValueFrom(this.api.list(this.bookId())));
    } catch (error) {
      this.error.set(problemMessage(error, translate('books.bookNotes.naoFoiPossivelAbrir')));
    } finally {
      this.loading.set(false);
    }
  }

  async add(): Promise<void> {
    const body = this.newBody.trim();
    if (!body) {
      return;
    }
    await this.run('new', async () => {
      const note = await firstValueFrom(this.api.create(this.bookId(), this.newTitle.trim() || null, body));
      this.notes.update((list) => [...list.filter((n) => n.pinned), note, ...list.filter((n) => !n.pinned)]);
      this.newTitle = '';
      this.newBody = '';
      this.toast.add({ severity: 'success', summary: translate('books.bookNotes.notaSalva'), life: 2500 });
    });
  }

  startEdit(note: BookNote): void {
    this.editing.set(note.id);
    this.editTitle = note.title ?? '';
    this.editBody = note.body;
  }

  async saveEdit(note: BookNote): Promise<void> {
    const body = this.editBody.trim();
    if (!body) {
      return;
    }
    await this.run(note.id, async () => {
      const saved = await firstValueFrom(this.api.update(note.id, { title: this.editTitle.trim(), body }));
      this.replace(saved);
      this.editing.set(null);
    });
  }

  async togglePin(note: BookNote): Promise<void> {
    await this.run(note.id, async () => {
      const saved = await firstValueFrom(this.api.update(note.id, { pinned: !note.pinned }));
      this.notes.update((list) => {
        const rest = list.filter((n) => n.id !== saved.id);
        return saved.pinned ? [saved, ...rest] : [...rest.filter((n) => n.pinned), saved, ...rest.filter((n) => !n.pinned)];
      });
    });
  }

  async remove(note: BookNote): Promise<void> {
    await this.run(note.id, async () => {
      await firstValueFrom(this.api.delete(note.id));
      this.notes.update((list) => list.filter((n) => n.id !== note.id));
    });
  }

  async copy(note: BookNote): Promise<void> {
    try {
      await navigator.clipboard.writeText(note.title ? `${note.title}\n\n${note.body}` : note.body);
      this.toast.add({ severity: 'success', summary: translate('books.bookNotes.copiada'), life: 2000 });
    } catch {
      this.toast.add({ severity: 'error', summary: translate('books.bookNotes.naoFoiPossivelCopiar') });
    }
  }

  sourceLabel(source: BookNoteSource): string {
    switch (source) {
      case 'ask': return translate('books.bookNotes.origemPergunta');
      case 'review': return translate('books.bookNotes.origemRevisao');
      case 'ideas': return translate('books.bookNotes.origemIdeias');
      default: return translate('books.bookNotes.origemAutor');
    }
  }

  ago(note: BookNote): string {
    return since(new Date(note.createdAt));
  }

  private replace(saved: BookNote): void {
    this.notes.update((list) => list.map((n) => (n.id === saved.id ? saved : n)));
  }

  private async run(key: string, work: () => Promise<void>): Promise<void> {
    this.busy.set(key);
    try {
      await work();
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.busy.set(null);
    }
  }
}
