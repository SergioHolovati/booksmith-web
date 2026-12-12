import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Preço do autor + comissão + taxa = o que o leitor paga, em centavos. */
export interface SalePrice {
  authorCents: number;
  commissionCents: number;
  feeCents: number;
  totalCents: number;
  commissionPercent: number;
}

/** A venda da obra no painel do autor. Preço nulo: não vende daquele jeito. */
export interface SaleSetup {
  /** A venda de livros está aberta no app (desligada até o aval jurídico). */
  enabled: boolean;
  /** 18 anos ou mais. */
  canSell: boolean;
  hasWallet: boolean;
  bookPriceCents: number | null;
  chapterPriceCents: number | null;
  freeChapters: number;
  earlyDays: number | null;
  book: SalePrice | null;
  chapter: SalePrice | null;
  commissionPercent: number;
  feeCents: number;
}

export interface SaleSetupRequest {
  /** Vazio ou ausente: mantém a carteira já salva. */
  walletId?: string | null;
  bookPriceCents: number | null;
  chapterPriceCents: number | null;
  freeChapters: number;
  earlyDays: number | null;
}

/** O que está à venda na obra para quem lê (preços finais). */
export interface SaleOffer {
  bookTotalCents: number | null;
  chapterTotalCents: number | null;
  freeChapters: number;
  ownsBook: boolean;
  ownedChapters: number[];
  /** Capítulos que pedem compra para esta pessoa. */
  locked: number[];
  /** Capítulos no acesso antecipado (pagos agora, grátis depois). */
  early: number[];
}

export type PurchaseStatus = 'pending' | 'paid' | 'refunded';

export interface ShelfPurchase {
  id: string;
  workSlug: string;
  workTitle: string;
  /** null = o livro inteiro. */
  chapterNumber: number | null;
  chapterTitle: string | null;
  totalCents: number;
  status: PurchaseStatus;
  /** Só na fatura em aberto (no local, sem link: o pagamento de teste confirma). */
  invoiceUrl: string | null;
  createdAt: string;
  paidAt: string | null;
  /** Dá para pedir o reembolso automático (prazo e pouca leitura). */
  refundable: boolean;
}

/** 402 shelf_purchase_required: o capítulo pede compra. */
export interface PurchaseRequired {
  chapter: number;
  bookTotalCents: number | null;
  chapterTotalCents: number | null;
  early: boolean;
}

export interface SaleLine {
  id: string;
  workTitle: string;
  chapterTitle: string | null;
  authorCents: number;
  commissionCents: number;
  feeCents: number;
  totalCents: number;
  status: 'paid' | 'refunded';
  paidAt: string | null;
  refundedAt: string | null;
  refundReason: string | null;
}

export interface AuthorSalesReport {
  year: number;
  sales: number;
  authorCents: number;
  refunds: number;
  months: { month: number; sales: number; authorCents: number; refunds: number }[];
  recent: SaleLine[];
}

@Injectable({ providedIn: 'root' })
export class ShelfSalesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/shelf`;

  /** null (204) = a obra não vende nada. */
  offer(slug: string): Observable<SaleOffer | null> {
    return this.http.get<SaleOffer | null>(`${this.base}/works/${encodeURIComponent(slug)}/sale`);
  }

  /** {@code chapter} nulo = o livro inteiro. */
  buy(slug: string, chapter: number | null): Observable<ShelfPurchase> {
    return this.http.post<ShelfPurchase>(`${this.base}/works/${encodeURIComponent(slug)}/purchase`, { chapter });
  }

  purchases(): Observable<ShelfPurchase[]> {
    return this.http.get<ShelfPurchase[]>(`${this.base}/purchases`);
  }

  refund(id: string): Observable<ShelfPurchase> {
    return this.http.post<ShelfPurchase>(`${this.base}/purchases/${id}/refund`, null);
  }

  epub(slug: string): Observable<Blob> {
    return this.http.get(`${this.base}/works/${encodeURIComponent(slug)}/epub`, { responseType: 'blob' });
  }

  report(year?: number): Observable<AuthorSalesReport> {
    const params: Record<string, number> = year ? { year } : {};
    return this.http.get<AuthorSalesReport>(`${this.base}/me/sales`, { params });
  }

  setup(bookId: string): Observable<SaleSetup> {
    return this.http.get<SaleSetup>(`${environment.apiBaseUrl}/books/${bookId}/publication/sale`);
  }

  saveSetup(bookId: string, request: SaleSetupRequest): Observable<SaleSetup> {
    return this.http.put<SaleSetup>(`${environment.apiBaseUrl}/books/${bookId}/publication/sale`, request);
  }
}
