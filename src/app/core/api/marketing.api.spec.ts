import { describe, expect, it } from 'vitest';

import { LAUNCH_PHASES, LAUNCH_TASKS, daysUntil, leadsCsv, storeHtml } from './marketing.api';

describe('marketing.api', () => {
  it('conta os dias até o lançamento pelo calendário, não pela hora', () => {
    const today = new Date(2026, 11, 30, 23, 50);
    expect(daysUntil('2026-12-31', today)).toBe(1);
    expect(daysUntil('2026-12-30', today)).toBe(0);
    expect(daysUntil('2027-01-29', today)).toBe(30);
    expect(daysUntil('2026-12-20', today)).toBe(-10);
  });

  it('monta a descrição da loja em parágrafos, sem deixar HTML do autor passar', () => {
    expect(storeHtml('Primeiro <b>parágrafo</b>.\n\nSegundo\nlinha dois.\n\n\n')).toBe(
      '<p>Primeiro &lt;b&gt;parágrafo&lt;/b&gt;.</p>\n<p>Segundo<br>linha dois.</p>',
    );
  });

  it('a planilha não roda fórmula vinda de quem preencheu', () => {
    const csv = leadsCsv([
      { id: '1', email: 'ana@x.com', createdAt: '2026-12-30T10:00:00Z' },
      { id: '2', email: '=HYPERLINK("x")@y.com', createdAt: '2026-12-29T10:00:00Z' },
    ]);
    expect(csv.split('\n')).toEqual(['email,data', 'ana@x.com,2026-12-30', `"'=HYPERLINK(""x"")@y.com",2026-12-29`]);
  });

  it('as tarefas do lançamento têm códigos únicos e no formato que o servidor aceita', () => {
    expect(new Set(LAUNCH_TASKS).size).toBe(LAUNCH_TASKS.length);
    expect(LAUNCH_TASKS.every((t) => /^[a-z0-9-]{1,40}$/.test(t))).toBe(true);
    expect(LAUNCH_PHASES.map((p) => p.phase)).toEqual(['antes', 'semana', 'depois']);
  });
});
