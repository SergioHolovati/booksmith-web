import { Injectable, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { firstValueFrom } from 'rxjs';

import { BookNote, BookNotesApi } from '../../../core/api/book-notes.api';
import { problemMessage } from '../../../core/api/problem';
import { translate } from '../../../core/i18n/i18n';

/** A ordem da lista: as fixadas primeiro, depois as mais novas (a mesma da API). */
export function placeNote(list: BookNote[], note: BookNote): BookNote[] {
  const rest = list.filter((n) => n.id !== note.id);
  return note.pinned ? [note, ...rest] : [...rest.filter((n) => n.pinned), note, ...rest.filter((n) => !n.pinned)];
}

/**
 * As notas de um livro e o que se faz com elas: a página de notas e o painel flutuante do editor usam a mesma
 * lógica. Um por componente (vai em `providers`).
 */
@Injectable()
export class BookNotesStore {
  private readonly api = inject(BookNotesApi);
  private readonly toast = inject(MessageService);

  readonly notes = signal<BookNote[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** O que está sendo gravado: 'new' ou o id da nota. */
  readonly busy = signal<string | null>(null);

  private bookId = '';

  async load(bookId: string): Promise<void> {
    this.bookId = bookId;
    this.loading.set(true);
    this.error.set(null);
    try {
      this.notes.set(await firstValueFrom(this.api.list(bookId)));
    } catch (error) {
      this.error.set(problemMessage(error, translate('books.bookNotes.naoFoiPossivelAbrir')));
    } finally {
      this.loading.set(false);
    }
  }

  /** Grava uma nota nova; `chapterId` liga a nota ao capítulo onde foi escrita. Devolve se deu certo. */
  async add(title: string | null, body: string, chapterId?: string | null, plot = false): Promise<boolean> {
    const text = body.trim();
    if (!text) {
      return false;
    }
    return this.run('new', async () => {
      const note = await firstValueFrom(this.api.create(this.bookId, title?.trim() || null, text, chapterId ?? null,
        plot ? 'open' : null));
      this.notes.update((list) => placeNote(list, note));
      this.toast.add({ severity: 'success', summary: translate('books.bookNotes.notaSalva'), life: 2500 });
    });
  }

  async save(note: BookNote, title: string, body: string): Promise<boolean> {
    const text = body.trim();
    if (!text) {
      return false;
    }
    return this.run(note.id, async () => {
      const saved = await firstValueFrom(this.api.update(note.id, { title: title.trim(), body: text }));
      this.notes.update((list) => list.map((n) => (n.id === saved.id ? saved : n)));
    });
  }

  async togglePin(note: BookNote): Promise<boolean> {
    return this.run(note.id, async () => {
      const saved = await firstValueFrom(this.api.update(note.id, { pinned: !note.pinned }));
      this.notes.update((list) => placeNote(list, saved));
    });
  }

  /** Plot em aberto, resolvido ou nota comum ('none'). */
  async setPlot(note: BookNote, plot: 'open' | 'resolved' | 'none'): Promise<boolean> {
    return this.run(note.id, async () => {
      const saved = await firstValueFrom(this.api.update(note.id, { plot }));
      this.notes.update((list) => list.map((n) => (n.id === saved.id ? saved : n)));
      this.toast.add({ severity: 'success', life: 2500, summary: translate(plot === 'open'
        ? 'books.bookNotes.plotAberto' : plot === 'resolved' ? 'books.bookNotes.plotResolvido' : 'books.bookNotes.plotTirado') });
    });
  }

  async remove(note: BookNote): Promise<boolean> {
    return this.run(note.id, async () => {
      await firstValueFrom(this.api.delete(note.id));
      this.notes.update((list) => list.filter((n) => n.id !== note.id));
    });
  }

  /** Primeiro toque em "Limpar notas da IA" pede confirmação na própria tela. */
  readonly confirmingClear = signal(false);

  /** Apaga de uma vez as notas da IA (fixadas também); as do autor ficam. */
  async clearAi(): Promise<boolean> {
    const done = await this.run('clear-ai', async () => {
      await firstValueFrom(this.api.deleteAi(this.bookId));
      this.notes.update((list) => list.filter((n) => n.source === 'author'));
      this.toast.add({ severity: 'success', summary: translate('books.bookNotes.notasIaApagadas'), life: 2500 });
    });
    this.confirmingClear.set(false);
    return done;
  }

  async copy(note: BookNote): Promise<void> {
    try {
      await navigator.clipboard.writeText(note.title ? `${note.title}\n\n${note.body}` : note.body);
      this.toast.add({ severity: 'success', summary: translate('books.bookNotes.copiada'), life: 2000 });
    } catch {
      this.toast.add({ severity: 'error', summary: translate('books.bookNotes.naoFoiPossivelCopiar') });
    }
  }

  private async run(key: string, work: () => Promise<void>): Promise<boolean> {
    this.busy.set(key);
    try {
      await work();
      return true;
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
      return false;
    } finally {
      this.busy.set(null);
    }
  }
}
