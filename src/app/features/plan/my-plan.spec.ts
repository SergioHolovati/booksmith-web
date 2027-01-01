import { aiWindow } from '../../shared/assist/ai-window.pipe';
import { MyPlan } from '../../core/api/plan.api';
import { ROWS, buyable, canSubscribe, count, sourceLabel } from './my-plan';

describe('meu plano', () => {
  const free = {
    books: 1, universes: 1, charactersPerUniverse: 15, aiUses: 3, aiWindowHours: 168,
    illustrationsPerWeek: 0, epub: false, print: false, writerTools: false, aiCover: false,
  };
  const author = { ...free, books: -1, universes: -1, charactersPerUniverse: -1, aiUses: 10, aiWindowHours: 24,
    illustrationsPerWeek: 12, epub: true, print: true, writerTools: true, aiCover: true };

  it('mostra os limites de cada plano em palavras', () => {
    expect(ROWS.map((r) => r.value(free))).toEqual(['1', '1', '15', '3 por semana', '—', '—', '—', '—', '—', '—']);
    expect(ROWS.map((r) => r.value(author))).toEqual(
      ['Ilimitados', 'Ilimitados', 'Ilimitados', '10 por dia', '12 por semana', 'Sim', 'Sim', 'Sim', 'Sim', '—']);
    // O Autor+ é o Autor com o Divulgar e o agente de marketing
    expect(ROWS.at(-1)?.value({ ...author, marketing: true })).toBe('Sim');
    expect(count(-1)).toBe('Ilimitados');
  });

  it('diz se o plano é de fundador ou cortesia', () => {
    const base: Omit<MyPlan, 'source' | 'founder'> = {
      plan: 'AUTOR', label: 'Autor', expiresAt: null, limits: author, plans: [], offers: [],
    };
    expect(sourceLabel({ ...base, source: 'founder', founder: true })).toBe('Fundador');
    expect(sourceLabel({ ...base, source: 'courtesy', founder: false })).toBe('Cortesia');
    expect(sourceLabel({ ...base, source: null, founder: false })).toBeNull();
  });

  it('a janela da IA acompanha o plano', () => {
    expect(aiWindow(24, 'nas')).toBe('nas últimas 24 horas');
    expect(aiWindow(168, 'nas')).toBe('nos últimos 7 dias');
    expect(aiWindow(168, 'das')).toBe('dos últimos 7 dias');
    expect(aiWindow(undefined, 'das')).toBe('das últimas 24 horas');
  });

  it('mostra só as ofertas com link, na ordem da API', () => {
    const offer = (key: string, _anual: boolean, url: string | null) =>
      ({ key, plan: 'ESCRITOR' as const, price: 'R$ 1', period: 'por mês', url });
    expect(buyable([offer('mensal', false, 'https://a'), offer('anual', true, 'https://b'), offer('sem-link', false, null)])
      .map((o) => o.key)).toEqual(['mensal', 'anual']);
    expect(buyable(undefined)).toEqual([]);
  });

  it('com a assinatura pelo app, toda oferta pode ser assinada (sem precisar de link)', () => {
    const offer = (key: string, _anual: boolean, url: string | null) =>
      ({ key, plan: 'ESCRITOR' as const, price: 'R$ 1', period: 'por mês', url });
    expect(buyable([offer('mensal', false, null), offer('anual', true, null)], true).map((o) => o.key))
      .toEqual(['mensal', 'anual']);
    expect(buyable([offer('mensal', false, null)], false)).toEqual([]);
    // venda fechada: todas aparecem (indisponíveis), mesmo sem link
    expect(buyable([offer('mensal', false, null), offer('anual', true, null)], false, false).map((o) => o.key))
      .toEqual(['mensal', 'anual']);
  });

  it('com uma assinatura aberta, as ofertas somem (para trocar, cancela primeiro)', () => {
    const base = { plan: 'ESCRITOR', label: 'Escritor', source: 'asaas', founder: false, expiresAt: null,
      limits: author, plans: [], offers: [], checkout: true } as MyPlan;
    const recurring = (status: 'pending' | 'active' | 'canceled') => ({ ...base, recurring: {
      offer: 'escritor-mensal', plan: 'ESCRITOR' as const, cycle: 'MONTHLY' as const, price: 'R$ 29,90', status,
      checkoutUrl: null, paidUntil: null, canceledAt: null } });
    expect(canSubscribe(recurring('active'))).toBe(false);
    expect(canSubscribe(recurring('pending'))).toBe(false);
    expect(canSubscribe(recurring('canceled'))).toBe(true);
    expect(canSubscribe({ ...base, recurring: null })).toBe(true);
    expect(canSubscribe(null)).toBe(true);
  });
});
