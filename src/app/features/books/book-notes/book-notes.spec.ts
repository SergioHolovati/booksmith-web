import { BookNote } from '../../../core/api/book-notes.api';
import { filterNotes } from './book-notes';

describe('notas do livro', () => {
  const note = (id: string, source: BookNote['source'], body: string, title: string | null = null): BookNote => ({
    id, bookId: 'l', source, title, body, chapterId: null, pinned: false, createdAt: '2026-12-06T10:00:00Z',
    updatedAt: '2026-12-06T10:00:00Z',
  });
  const notes = [note('a', 'author', 'Lia precisa de um motivo'), note('b', 'ask', 'Ninguém sabe da carta', 'Quem sabe?'),
    note('c', 'review', 'Tempo verbal trocado')];

  it('separa as minhas das da IA e busca no título e no texto', () => {
    expect(filterNotes(notes, 'all', '').map((n) => n.id)).toEqual(['a', 'b', 'c']);
    expect(filterNotes(notes, 'author', '').map((n) => n.id)).toEqual(['a']);
    expect(filterNotes(notes, 'ai', '').map((n) => n.id)).toEqual(['b', 'c']);
    expect(filterNotes(notes, 'all', 'quem SABE').map((n) => n.id)).toEqual(['b']);
    expect(filterNotes(notes, 'ai', 'lia')).toEqual([]);
  });
});
