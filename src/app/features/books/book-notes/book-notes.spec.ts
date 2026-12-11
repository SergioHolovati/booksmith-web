import { BookNote } from '../../../core/api/book-notes.api';
import { filterNotes, noteOwner } from './book-notes';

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
});
