/** Suporte: as conversas com a equipe. */

// ===== Suporte =====

export type SupportCategory =
  | 'lost_text'
  | 'account'
  | 'import_export'
  | 'universe'
  | 'bug'
  | 'suggestion'
  | 'privacy'
  | 'other';

/** Contexto técnico do pedido. Nunca o texto do livro. */
export interface SupportContext {
  route: string | null;
  appVersion: string;
  userAgent: string;
  online: boolean;
  screen: string;
  language: string;
  traceIds: string[];
  chapterId: string | null;
  autosaveStatus: string | null;
}

export interface SupportRequest {
  id: string;
  /** Número curto para citar ("BS-3F9A2C71"). */
  protocol: string;
  category: SupportCategory;
  message: string;
  priority: 'high' | 'normal';
  /** open: esperando a equipe; waiting_user: a equipe respondeu; resolved: resolvido. */
  status: 'open' | 'waiting_user' | 'resolved';
  /** Para onde vai a resposta. */
  email: string;
  createdAt: string;
  lastActivityAt: string;
}

/** Uma mensagem da conversa do pedido: da pessoa (user) ou da equipe (staff). */
export interface SupportMessage {
  id: string;
  author: 'user' | 'staff';
  body: string;
  createdAt: string;
}

export interface SupportConversation {
  request: SupportRequest;
  messages: SupportMessage[];
}
