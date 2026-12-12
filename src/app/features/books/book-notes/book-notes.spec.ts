import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';

import { BookNote, BookNotesApi } from '../../../core/api/book-notes.api';
import { filterNotes, noteOwner } from './book-notes';
import { BookNotesStore } from './book-notes-store';

describe('notas do livro', () => {
  const note = (id: string, source: BookNote['source'], body: string, title: string | null = null): BookNote => ({
    id, bookId: 'l', source, title, body, chapterId: null, pinned: false, createdAt: '2026-12-06T10:00:00Z',
    updatedAt: '2026-12-06T10:00:00Z',
  });
  const notes = [note('a', 'author', 'Lia precisa de um motivo'), note('b', 'ask', 'Ninguém sabe da carta', 'Quem sabe?'),
    note('c', 'review', 'Tempo verbal trocado')];

  it('minhas e da IA nunca se misturam; a busca olha título e texto dentro de cada uma', () => {
    expect(notes.map(noteOwner)).toEqual(['author', 'ai', 'ai']);
    expect(filterNotes(notes, 'author', '').map((n) => n.id)).toEqual(['a']);
    expect(filterNotes(notes, 'ai', '').map((n) => n.id)).toEqual(['b', 'c']);
    expect(filterNotes(notes, 'ai', 'quem SABE').map((n) => n.id)).toEqual(['b']);
    expect(filterNotes(notes, 'author', 'quem sabe')).toEqual([]);
    expect(filterNotes(notes, 'ai', 'lia')).toEqual([]);
  });

  it('limpar as notas da IA apaga todas de uma vez e deixa as do autor', async () => {
    const api = { list: vi.fn(() => of(notes)), deleteAi: vi.fn(() => of({ deleted: 2 })) };
    TestBed.configureTestingModule({
      providers: [BookNotesStore, { provide: BookNotesApi, useValue: api }, { provide: MessageService, useValue: { add: vi.fn() } }],
    });
    const store = TestBed.inject(BookNotesStore);
    await store.load('l');
    store.confirmingClear.set(true);
    expect(await store.clearAi()).toBe(true);
    expect(api.deleteAi).toHaveBeenCalledWith('l');
    expect(store.notes().map((n) => n.id)).toEqual(['a']);
    expect(store.confirmingClear()).toBe(false);
  });
});
