import { RELEASES_EN, RELEASES_PT, Release, splitByPlan, unseen } from './news-content';

const R: Release = {
  id: '2026-12-22',
  items: [
    { title: 'Todos', text: 't', plans: ['GRATIS', 'ESCRITOR', 'AUTOR'] },
    { title: 'Pagos', text: 'p', plans: ['ESCRITOR', 'AUTOR'] },
    { title: 'Autor', text: 'a', plans: ['AUTOR'] },
  ],
};

describe('novidades', () => {
  it('separa o que é do plano da pessoa e o que é dos outros', () => {
    expect(splitByPlan(R, 'GRATIS').mine.map((i) => i.title)).toEqual(['Todos']);
    expect(splitByPlan(R, 'GRATIS').others.map((i) => i.title)).toEqual(['Pagos', 'Autor']);
    expect(splitByPlan(R, 'AUTOR').others).toEqual([]);
  });

  it('mostra só a versão mais nova, e só se ainda não foi vista', () => {
    const older: Release = { id: '2026-12-01', items: [] };
    expect(unseen([R, older], null)).toBe(R);
    expect(unseen([R, older], '2026-12-01')).toBe(R);
    expect(unseen([R, older], '2026-12-22')).toBeNull();
    expect(unseen([], null)).toBeNull();
  });

  it('português e inglês têm as mesmas versões, itens e planos', () => {
    expect(RELEASES_EN.map((r) => r.id)).toEqual(RELEASES_PT.map((r) => r.id));
    RELEASES_PT.forEach((r, i) => {
      expect(RELEASES_EN[i].items.map((x) => [x.plans, x.help])).toEqual(r.items.map((x) => [x.plans, x.help]));
    });
    // A mais nova vem primeiro
    const ids = RELEASES_PT.map((r) => r.id);
    expect([...ids].sort().reverse()).toEqual(ids);
  });
});
