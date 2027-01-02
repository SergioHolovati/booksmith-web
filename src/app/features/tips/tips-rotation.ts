import { Tip } from '../../core/api/tips.api';

/** A cada quantas dicas entra uma de outro plano. */
export const OTHER_PLAN_EVERY = 4;
/** A cada quantas aberturas o popup convida para a newsletter (se a pessoa ainda não assina). */
export const NEWSLETTER_EVERY = 3;

const SEEN_PREFIX = 'bs-tips-seen:';
const SESSION_KEY = 'bs-tips-shown';

/** O que o aparelho lembra: as dicas já mostradas e quantas vezes o popup abriu. */
export interface TipsMemory {
  seen: string[];
  shows: number;
}

/**
 * A próxima dica: a primeira ainda não vista do plano da pessoa; a cada {@link OTHER_PLAN_EVERY} aberturas, uma de
 * outro plano. Quando já viu todas, recomeça do começo (as mais antigas primeiro).
 */
export function nextTip(tips: Tip[], memory: TipsMemory, skip: string[] = []): Tip | null {
  const available = tips.filter((t) => !skip.includes(t.id));
  if (available.length === 0) {
    return null;
  }
  const wantOther = memory.shows > 0 && memory.shows % OTHER_PLAN_EVERY === OTHER_PLAN_EVERY - 1;
  const mine = available.filter((t) => t.mine);
  const others = available.filter((t) => !t.mine);
  const pool = wantOther && others.length > 0 ? others : mine.length > 0 ? mine : others;
  const fresh = pool.find((t) => !memory.seen.includes(t.id));
  if (fresh) {
    return fresh;
  }
  // Todas vistas: a que foi vista há mais tempo
  return [...pool].sort((a, b) => memory.seen.indexOf(a.id) - memory.seen.indexOf(b.id))[0];
}

/** Marca a dica como vista (vai para o fim da fila). */
export function remember(memory: TipsMemory, id: string): TipsMemory {
  return { seen: [...memory.seen.filter((s) => s !== id), id].slice(-200), shows: memory.shows };
}

export function readMemory(userId: string): TipsMemory {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_PREFIX + userId) ?? 'null');
    if (raw && Array.isArray(raw.seen) && typeof raw.shows === 'number') {
      return { seen: raw.seen.filter((s: unknown) => typeof s === 'string'), shows: raw.shows };
    }
  } catch {
    // Sem armazenamento ou lixo: começa do zero
  }
  return { seen: [], shows: 0 };
}

export function writeMemory(userId: string, memory: TipsMemory): void {
  try {
    localStorage.setItem(SEEN_PREFIX + userId, JSON.stringify(memory));
  } catch {
    // Sem armazenamento: a rotação recomeça na próxima vez
  }
}

/** Uma vez por sessão (aba): true se o popup já abriu nesta. */
export function shownThisSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function markShownThisSession(): void {
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // Sem armazenamento: no pior caso abre de novo ao recarregar
  }
}
