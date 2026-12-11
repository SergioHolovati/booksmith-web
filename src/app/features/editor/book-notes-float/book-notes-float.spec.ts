import { BookNote } from '../../../core/api/book-notes.api';
import { placeNote } from '../../books/book-notes/book-notes-store';
import { FLOAT_KEY, clampPlace, noteWithQuote, readPlace } from './book-notes-float';

const PANEL = { width: 340, height: 400 };
const VIEW = { width: 1280, height: 800 };

function note(id: string, pinned = false): BookNote {
  return { id, bookId: 'b', source: 'author', title: null, body: id, chapterId: null, pinned, createdAt: '', updatedAt: '' };
}

describe('notas do livro flutuando no editor', () => {
  it('lembra se estava aberto e onde ficou; sem nada guardado, começa fechado', () => {
    const saved = { getItem: (key: string) => (key === FLOAT_KEY ? JSON.stringify({ open: true, x: 40, y: 90 }) : null) };
    expect(readPlace(saved)).toEqual({ open: true, x: 40, y: 90 });
    expect(readPlace({ getItem: () => null })).toEqual({ open: false, x: null, y: null });
    expect(readPlace({ getItem: () => '{quebrado' })).toEqual({ open: false, x: null, y: null });
    expect(readPlace(null)).toEqual({ open: false, x: null, y: null });
  });

  it('o painel arrastado não sai da tela, nem quando a janela diminui', () => {
    expect(clampPlace({ x: -50, y: -10 }, PANEL, VIEW)).toEqual({ x: 8, y: 8 });
    expect(clampPlace({ x: 1200, y: 700 }, PANEL, VIEW)).toEqual({ x: 932, y: 392 });
    expect(clampPlace({ x: 300, y: 200 }, PANEL, VIEW)).toEqual({ x: 300, y: 200 });
  });

  it('a nota pedida pela barra leva o trecho selecionado entre aspas em cima', () => {
    expect(noteWithQuote('Lia abriu  a\nporta', ' Conferir a chave. ')).toBe('“Lia abriu a porta”\n\nConferir a chave.');
    expect(noteWithQuote(null, 'Só a nota')).toBe('Só a nota');
    expect(noteWithQuote('a'.repeat(400), 'x')).toBe(`“${'a'.repeat(300)}…”\n\nx`);
  });

  it('a nota nova entra depois das fixadas; fixar leva para o topo', () => {
    const list = [note('fixa', true), note('velha')];
    expect(placeNote(list, note('nova')).map((n) => n.id)).toEqual(['fixa', 'nova', 'velha']);
    expect(placeNote(list, note('velha', true)).map((n) => n.id)).toEqual(['velha', 'fixa']);
  });
});
