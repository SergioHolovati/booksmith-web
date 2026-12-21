import { HELP_ARTICLES_SOURCE } from '../help/help-articles';
import { MANUAL_EN } from './manual-content.en';
import { MANUAL_PT, includedIn, searchManual } from './manual-content';

describe('manual do usuário', () => {
  const shape = (m: typeof MANUAL_PT) =>
    m.sections.map((s) => ({ id: s.id, features: s.features.map((f) => [f.id, f.access, f.help ?? null]) }));

  it('português e inglês têm as mesmas funcionalidades, nos mesmos planos e com os mesmos links', () => {
    expect(shape(MANUAL_EN)).toEqual(shape(MANUAL_PT));
    expect(MANUAL_EN.plans.map((p) => p.plan)).toEqual(MANUAL_PT.plans.map((p) => p.plan));
  });

  it('todo link da ajuda leva a um artigo que existe', () => {
    const slugs = new Set(HELP_ARTICLES_SOURCE.map((a) => a.slug));
    const missing = MANUAL_PT.sections.flatMap((s) => s.features).filter((f) => f.help && !slugs.has(f.help));
    expect(missing.map((f) => f.id)).toEqual([]);
  });

  it('ids únicos', () => {
    const ids = MANUAL_PT.sections.flatMap((s) => s.features.map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('o plano de cima tem o que o de baixo tem; créditos valem em todos', () => {
    expect(includedIn('GRATIS', 'GRATIS')).toBe(true);
    expect(includedIn('ESCRITOR', 'GRATIS')).toBe(false);
    expect(includedIn('ESCRITOR', 'AUTOR')).toBe(true);
    expect(includedIn('AUTOR', 'ESCRITOR')).toBe(false);
    expect(includedIn('credits', 'GRATIS')).toBe(true);
  });

  it('busca sem acento e por várias palavras', () => {
    const found = searchManual(MANUAL_PT.sections, 'grafica lombada');
    expect(found.flatMap((s) => s.features.map((f) => f.id))).toEqual(['grafica']);
    expect(searchManual(MANUAL_PT.sections, '   ')).toBe(MANUAL_PT.sections);
    expect(searchManual(MANUAL_PT.sections, 'xyzzy')).toEqual([]);
  });
});
