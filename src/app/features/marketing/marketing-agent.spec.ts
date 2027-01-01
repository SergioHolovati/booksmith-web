import { describe, expect, it } from 'vitest';

import { AgentAction, brDate, safeUrl } from '../../core/api/marketing-agent.api';
import { actionSummary, limitsText } from './marketing-agent';

const action = (kind: AgentAction['kind'], payload: AgentAction['payload']): AgentAction => ({
  id: 'a1',
  kind,
  payload,
  status: 'proposed',
});

describe('agente de marketing', () => {
  it('resume cada tipo de proposta para o cartão', () => {
    const posts = actionSummary(
      action('posts', {
        posts: [{ day: 3, kind: 'image', idea: '', caption: 'Legenda', hashtags: [], time: null, cardText: null }],
      }),
    );
    expect(posts.title).toContain('1');
    expect(posts.lines[0]).toContain('Legenda');

    const kit = actionSummary(action('kit', { kit: { slogan: 'Nova luz', hooks: ['a', 'b'] } }));
    expect(kit.lines).toHaveLength(2);
    expect(kit.lines[0]).toContain('Nova luz');
    expect(kit.lines[1]).toContain('a · b');

    const contacts = actionSummary(
      action('contacts', { contacts: [{ kind: 'podcast', name: 'Papo de Livro', city: 'Campinas' }] }),
    );
    expect(contacts.lines[0]).toContain('Papo de Livro');
    expect(contacts.lines[0]).toContain('Campinas');

    expect(actionSummary(action('launch_date', { date: '2027-03-10' })).title).toContain('10/03/2027');
  });

  it('mostra o que resta ou que não tem limite', () => {
    expect(limitsText({ messagesLeft: 28, searchesLeft: 9 })).toContain('28');
    expect(limitsText({ messagesLeft: -1, searchesLeft: -1 })).not.toContain('-1');
  });

  it('só abre link https e formata a data', () => {
    expect(safeUrl('https://exemplo.com.br/a')).toBe('https://exemplo.com.br/a');
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('http://exemplo.com')).toBeNull();
    expect(safeUrl(null)).toBeNull();
    expect(brDate('2027-01-05')).toBe('05/01/2027');
  });
});
