import { RELEASES } from './news-content';

/** O que cada conta já viu das novidades (no aparelho). Fica fora do popup para o cadastro não carregar a tela. */
const SEEN_PREFIX = 'bs-news-seen:';

const NEW_ACCOUNT_KEY = 'bs-news-new-account';

/** Quem acabou de criar a conta não recebe as novidades de antes: marca a versão atual como vista. */
export function markNewsSeen(userId: string): void {
  writeSeen(userId, RELEASES[0]?.id ?? null);
}

/** No cadastro (a conta ainda não entrou): a primeira entrada marca as novidades de antes como vistas. */
export function flagNewAccount(): void {
  try {
    localStorage.setItem(NEW_ACCOUNT_KEY, '1');
  } catch {
    // Sem armazenamento: a pessoa só vê as novidades da versão atual uma vez
  }
}

/** Consome a marca do cadastro: true se esta é a primeira entrada da conta nova neste aparelho. */
export function takeNewAccountFlag(): boolean {
  try {
    const flagged = localStorage.getItem(NEW_ACCOUNT_KEY) === '1';
    localStorage.removeItem(NEW_ACCOUNT_KEY);
    return flagged;
  } catch {
    return false;
  }
}

export function readSeen(userId: string): string | null {
  try {
    return localStorage.getItem(SEEN_PREFIX + userId);
  } catch {
    return null;
  }
}

export function writeSeen(userId: string, id: string | null): void {
  if (!id) {
    return;
  }
  try {
    localStorage.setItem(SEEN_PREFIX + userId, id);
  } catch {
    // Sem armazenamento (modo privado): o popup só não lembra
  }
}

