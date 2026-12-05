import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Um pacote de recarga: o valor pago e o bônus que entra junto (centavos). */
export interface WalletPack {
  cents: number;
  bonusCents: number;
}

/** Uma recarga por Pix. */
export interface WalletTopup {
  id: string;
  amountCents: number;
  bonusCents: number;
  status: 'pending' | 'paid' | 'expired' | 'failed';
  /** Pix copia e cola. */
  pixPayload: string | null;
  /** QR code em PNG, base64 (null no Pix de teste). */
  pixImage: string | null;
  expiresAt: string | null;
  createdAt: string;
  paidAt: string | null;
}

/** Uma linha do extrato: positivo entra, negativo sai. */
export interface WalletEntry {
  id: string;
  kind: 'topup' | 'grant' | 'hold';
  status: 'posted' | 'held' | 'captured' | 'released';
  amountCents: number;
  reason: string;
  refId: string | null;
  note: string | null;
  createdAt: string;
}

export interface WalletView {
  enabled: boolean;
  topupOpen: boolean;
  balanceCents: number;
  packs: WalletPack[];
  /** Preço do segundo de vídeo por gerador (fal, higgsfield), em centavos. */
  videoCentsPerSecond: Record<string, number>;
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

  topup(cents: number): Observable<WalletTopup> {
    return this.http.post<WalletTopup>(`${this.base}/topups`, { cents });
  }

  topupStatus(id: string): Observable<WalletTopup> {
    return this.http.get<WalletTopup>(`${this.base}/topups/${id}`);
  }
}
