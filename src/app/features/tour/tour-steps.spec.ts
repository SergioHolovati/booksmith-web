import { TOUR_PAGES_EN, TOUR_PAGES_PT, tourFor } from './tour-steps';

describe('tour das telas', () => {
  it('português e inglês têm as mesmas telas, os mesmos passos e os mesmos alvos', () => {
    const shape = (pages: typeof TOUR_PAGES_PT) => pages.map((p) => [p.key, String(p.route), p.steps.map((s) => s.target ?? null)]);
    expect(shape(TOUR_PAGES_EN)).toEqual(shape(TOUR_PAGES_PT));
  });

  it('acha a tela pelo caminho, sem a busca', () => {
    expect(tourFor('/home', TOUR_PAGES_PT)?.key).toBe('home');
    expect(tourFor('/books', TOUR_PAGES_PT)?.key).toBe('books');
    expect(tourFor('/books/abc?x=1', TOUR_PAGES_PT)?.key).toBe('book');
    expect(tourFor('/books/abc/characters', TOUR_PAGES_PT)).toBeUndefined();
    expect(tourFor('/write/abc#b_1', TOUR_PAGES_PT)?.key).toBe('editor');
    expect(tourFor('/books/new', TOUR_PAGES_PT)).toBeUndefined();
  });

  it('todo alvo é um seletor válido', () => {
    for (const step of TOUR_PAGES_PT.flatMap((p) => p.steps)) {
      if (step.target) {
        expect(() => document.querySelectorAll(step.target!)).not.toThrow();
      }
    }
  });
});
