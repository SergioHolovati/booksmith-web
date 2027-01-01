import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** O que um plano libera. `-1` = sem limite. */
export interface PlanLimits {
  books: number;
  universes: number;
  charactersPerUniverse: number;
  aiUses: number;
  /** 24 nos planos pagos; 168 (7 dias) no Grátis. */
  aiWindowHours: number;
  illustrationsPerWeek: number;
  epub: boolean;
  print: boolean;
  writerTools?: boolean;
  aiCover?: boolean;
  /** Divulgar e o agente de marketing (só o Autor+, desde 01/01/2027). */
  marketing?: boolean;
}

export type PlanName = 'GRATIS' | 'ESCRITOR' | 'AUTOR' | 'AUTOR_PLUS';

export interface MyPlan {
  plan: PlanName;
  label: string;
  /** courtesy (cortesia), founder (fundador) ou asaas; null = o plano padrão. */
  source: string | null;
  founder: boolean;
  /** null = sem prazo. */
  expiresAt: string | null;
  limits: PlanLimits;
  plans: { plan: PlanName; label: string; limits: PlanLimits }[];
  /** Mensais e anuais (a oferta de fundador saiu em 12/12/2026). */
  offers: PlanOffer[];
  /** A assinatura pelo app está ligada: "Assinar" abre a fatura do Asaas e o plano entra sozinho quando pago. */
  checkout?: boolean;
  /** false: os planos pagos aparecem, mas indisponíveis (a venda ainda não abriu). */
  salesOpen?: boolean;
  /** A assinatura automática (a aberta, ou a última encerrada); null = nunca assinou pelo app. */
  recurring?: PlanRecurring | null;
}

/** Uma assinatura automática. */
export interface PlanRecurring {
  offer: string;
  plan: PlanName;
  cycle: 'MONTHLY' | 'YEARLY';
  price: string | null;
  /** pending = esperando o 1º pagamento; active; canceled. */
  status: 'pending' | 'active' | 'canceled';
  /** A fatura do 1º pagamento, enquanto pending. */
  checkoutUrl: string | null;
  /** Fim do período pago. */
  paidUntil: string | null;
  canceledAt: string | null;
  /** Até quando "Cancelar e receber o dinheiro de volta" vale (7 dias do 1º pagamento); null = não vale mais. */
  refundableUntil?: string | null;
  /** user, regret (reembolso por arrependimento), refund, unpaid, provider, banned. */
  cancelReason?: string | null;
}

/** Uma oferta à venda. `url` null: o link de pagamento ainda não existe (não mostra o botão). */
export interface PlanOffer {
  key: string;
  plan: PlanName;
  price: string;
  period: string;
  url: string | null;
}

@Injectable({ providedIn: 'root' })
export class PlanApi {
  private readonly http = inject(HttpClient);

  mine(): Observable<MyPlan> {
    return this.http.get<MyPlan>(`${environment.apiBaseUrl}/me/plan`);
  }

  /** Assina a oferta: devolve a fatura do Asaas onde a pessoa paga. */
  startSubscription(offer: string): Observable<{ url: string }> {
    return this.http.post<{ url: string }>(`${environment.apiBaseUrl}/me/plan/subscribe`, { offer });
  }

  /** Arrependimento (7 dias do 1º pagamento): cancela e devolve o dinheiro na hora; a conta volta ao Grátis. */
  refund(): Observable<MyPlan> {
    return this.http.post<MyPlan>(`${environment.apiBaseUrl}/me/plan/refund`, {});
  }

  /** Cancela a assinatura (o período pago continua valendo). */
  cancel(): Observable<MyPlan> {
    return this.http.post<MyPlan>(`${environment.apiBaseUrl}/me/plan/cancel`, {});
  }
}
