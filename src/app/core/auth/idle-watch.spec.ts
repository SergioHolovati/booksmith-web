import { describe, expect, it } from 'vitest';

import { DEFAULT_IDLE_MS, idleFor } from './idle-watch';

describe('idleFor', () => {
  const now = 1_000_000_000;

  it('fecha só depois de 30 minutos sem uso', () => {
    expect(DEFAULT_IDLE_MS).toBe(30 * 60_000);
    expect(idleFor(now - 29 * 60_000, now, DEFAULT_IDLE_MS)).toBe(false);
    expect(idleFor(now - 30 * 60_000, now, DEFAULT_IDLE_MS)).toBe(true);
  });

  it('sem horário guardado não fecha', () => {
    expect(idleFor(0, now, DEFAULT_IDLE_MS)).toBe(false);
  });
});
