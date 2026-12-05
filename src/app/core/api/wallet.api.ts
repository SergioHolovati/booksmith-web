import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Um pacote de créditos: o preço (centavos, só para pagar), os créditos e o bônus que entra junto. */
export interface WalletPack {
  priceCents: number;
  credits: number;
  bonusCredits: number;
}

/** Uma compra de créditos por Pix. */
export interface WalletTopup {
  id: string;
  priceCents: number;
  credits: number;
  bonusCredits: number;
  status: 'pending' | 'paid' | 'expired' | 'failed';
  /** Pix copia e cola. */
  pixPayload: string | null;
  /** QR code em PNG, base64 (null no Pix de teste). */
  pixImage: string | null;
  expiresAt: string | null;
  createdAt: string;
  paidAt: string | null;
}

/** Uma linha do extrato, em créditos: positivo entra, negativo sai. */
export interface WalletEntry {
  id: string;
  kind: 'topup' | 'grant' | 'hold';
  status: 'posted' | 'held' | 'captured' | 'released';
  credits: number;
  reason: string;
  refId: string | null;
  note: string | null;
  createdAt: string;
}

export interface WalletView {
  enabled: boolean;
  topupOpen: boolean;
  /** Quantos créditos a conta tem. */
  credits: number;
  packs: WalletPack[];
  /** Créditos por segundo de vídeo: final e rascunho em 480p. */
  prices: { videoPerSecond: number; draftPerSecond: number };
  pending: WalletTopup[];
  entries: WalletEntry[];
}

@Injectable({ providedIn: 'root' })
export class WalletApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/me/wallet`;

  get(): Observable<WalletView> {
    return this.http.get<WalletView>(this.base);
  }

  /** Compra o pacote pelo preço dele (centavos). */
  topup(cents: number): Observable<WalletTopup> {
    return this.http.post<WalletTopup>(`${this.base}/topups`, { cents });
  }

  topupStatus(id: string): Observable<WalletTopup> {
    return this.http.get<WalletTopup>(`${this.base}/topups/${id}`);
  }
}
