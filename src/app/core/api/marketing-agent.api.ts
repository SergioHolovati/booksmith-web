import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export type AgentRole = 'author' | 'agent' | 'digest';
export type AgentActionKind = 'posts' | 'kit' | 'contacts' | 'launch_date';
export type AgentActionStatus = 'proposed' | 'applied' | 'dismissed';
export type ContactKind = 'club' | 'podcast' | 'event' | 'bookstore' | 'press' | 'influencer' | 'other';
export type ContactStatus = 'todo' | 'contacted' | 'done';

export const CONTACT_KINDS: ContactKind[] = ['club', 'podcast', 'event', 'bookstore', 'press', 'influencer', 'other'];
export const CONTACT_STATUSES: ContactStatus[] = ['todo', 'contacted', 'done'];
export const AGENT_MAX_TEXT = 2000;

export interface AgentSource {
  title: string;
  url: string;
}

export interface ProposedPost {
  day: number;
  kind: string;
  idea: string;
  caption: string;
  hashtags: string[];
  time: string | null;
  cardText: string | null;
}

export interface ProposedContact {
  kind: ContactKind;
  name: string;
  url?: string;
  city?: string;
  note?: string;
}

/** O que cada tipo de proposta traz. */
export interface AgentPayload {
  posts?: ProposedPost[];
  kit?: Record<string, string | string[]>;
  contacts?: ProposedContact[];
  date?: string;
}

export interface AgentAction {
  id: string;
  kind: AgentActionKind;
  payload: AgentPayload;
  status: AgentActionStatus;
}

export interface AgentMessage {
  id: string;
  role: AgentRole;
  text: string;
  sources: AgentSource[];
  actions: AgentAction[];
  createdAt: string;
}

/** O que resta nas 24 horas; -1 = sem limite. */
export interface AgentLimits {
  messagesLeft: number;
  searchesLeft: number;
}

export interface MarketingContact {
  id: string;
  kind: ContactKind;
  name: string;
  url: string | null;
  city: string | null;
  note: string | null;
  status: ContactStatus;
}

export interface AgentConversation {
  enabled: boolean;
  messages: AgentMessage[];
  limits: AgentLimits;
  contacts: MarketingContact[];
}

/** Só links https abrem (o que veio da busca e dos contatos). */
export function safeUrl(url: string | null | undefined): string | null {
  return url && /^https:\/\/[^\s]+$/.test(url) ? url : null;
}

/** A data AAAA-MM-DD como DD/MM/AAAA. */
export function brDate(date: string | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : (date ?? '');
}

/** O agente de marketing do livro: conversa, propostas e contatos. */
@Injectable({ providedIn: 'root' })
export class MarketingAgentApi {
  private readonly http = inject(HttpClient);

  private base(bookId: string): string {
    return `${environment.apiBaseUrl}/books/${bookId}/marketing/agent`;
  }

  conversation(bookId: string): Observable<AgentConversation> {
    return this.http.get<AgentConversation>(this.base(bookId));
  }

  send(bookId: string, text: string): Observable<AgentMessage> {
    return this.http.post<AgentMessage>(`${this.base(bookId)}/messages`, { text });
  }

  clear(bookId: string): Observable<void> {
    return this.http.delete<void>(`${this.base(bookId)}/messages`);
  }

  apply(bookId: string, actionId: string): Observable<AgentAction> {
    return this.http.post<AgentAction>(`${this.base(bookId)}/actions/${actionId}/apply`, {});
  }

  dismiss(bookId: string, actionId: string): Observable<AgentAction> {
    return this.http.post<AgentAction>(`${this.base(bookId)}/actions/${actionId}/dismiss`, {});
  }

  contactStatus(bookId: string, contactId: string, status: ContactStatus): Observable<MarketingContact> {
    return this.http.put<MarketingContact>(`${this.base(bookId)}/contacts/${contactId}/status`, { status });
  }

  removeContact(bookId: string, contactId: string): Observable<void> {
    return this.http.delete<void>(`${this.base(bookId)}/contacts/${contactId}`);
  }
}
