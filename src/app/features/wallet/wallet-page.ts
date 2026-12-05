import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

import { problemMessage } from '../../core/api/problem';
import { WalletApi, WalletEntry, WalletTopup, WalletView } from '../../core/api/wallet.api';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { brl, count } from '../../core/util/money';

/** De quanto em quanto tempo a recarga em aberto é consultada até o Pix cair. */
export const TOPUP_POLL_MS = 5000;

/** O nome da linha do extrato. */
export function entryLabel(entry: WalletEntry): string {
  if (entry.kind === 'topup') return translate('account.wallet.recarga');
  if (entry.kind === 'grant') return entry.reason === 'bonus' ? translate('account.wallet.bonusEntrada') : translate('account.wallet.cortesia');
  if (entry.status === 'held') return translate('account.wallet.videoReservado');
  if (entry.status === 'released') return translate('account.wallet.videoDevolvido');
  return translate('account.wallet.videoCobrado');
}

/** Créditos da linha; a reserva devolvida não mexe nos créditos: aparece riscada, sem sinal. */
export function entryAmount(entry: WalletEntry): string {
  const value = count(Math.abs(entry.credits));
  if (entry.status === 'released') return value;
  return (entry.credits >= 0 ? '+ ' : '− ') + value;
}

/**
 * "Créditos" (`/creditos`, 05/12/2026): quantos créditos a conta tem, quanto o vídeo usa, a compra de pacotes por Pix
 * (QR code e copia e cola, que entra sozinho quando o Asaas confirma) e o extrato. Reais só no preço do pacote: o que a
 * pessoa tem é sempre em créditos.
 */
@Component({
  selector: 'app-wallet-page',
  imports: [ButtonModule, MessageModule, ProgressSpinnerModule, DatePipe, TPipe],
  template: `
    <section class="page">
      <h1>{{ 'account.wallet.titulo' | t }}</h1>
      @if (error(); as e) { <p-message severity="error" styleClass="block-message" [text]="e" /> }
      @if (wallet(); as w) {
        @if (!w.enabled) {
          <p class="muted" data-wallet-off>{{ 'account.wallet.desligado' | t }}</p>
        } @else {
          <div class="glass-card balance">
            <span class="small muted">{{ 'account.wallet.seusCreditos' | t }}</span>
            <strong class="value" data-wallet-balance>{{ 'account.wallet.creditos' | t: { p0: number(w.credits) } }}</strong>
            <p class="small muted">{{ 'account.wallet.explica' | t }}</p>
          </div>

          @if (open(); as t) {
            <div class="glass-card pix" data-wallet-pix>
              @if (t.status === 'paid') {
                <p-message severity="success" styleClass="block-message" data-wallet-paid
                  [text]="'account.wallet.pago' | t: { p0: number(t.credits + t.bonusCredits) }" />
              } @else {
                <h2>{{ 'account.wallet.pagueOPix' | t: { p0: money(t.priceCents) } }}</h2>
                <p class="small muted">{{ 'account.wallet.pagueExplica' | t }}</p>
                @if (t.pixImage) {
                  <img class="qr" [src]="'data:image/png;base64,' + t.pixImage" alt="QR code Pix" />
                }
                @if (t.pixPayload) {
                  <code class="payload" data-wallet-payload>{{ t.pixPayload }}</code>
                  <p-button [label]="'account.wallet.copiar' | t" icon="pi pi-copy" size="small" (onClick)="copy(t.pixPayload)"
                    data-wallet-copy />
                }
                @if (t.expiresAt) { <p class="small muted">{{ 'account.wallet.venceEm' | t: { p0: (t.expiresAt | date: 'short') } }}</p> }
                <p class="small muted" aria-live="polite"><i class="pi pi-spin pi-spinner"></i> {{ 'account.wallet.esperando' | t }}</p>
              }
            </div>
          }

          <h2>{{ 'account.wallet.comprar' | t }}</h2>
          @if (!w.topupOpen) {
            <p class="small muted" data-wallet-topup-closed>{{ 'account.wallet.recargaFechada' | t }}</p>
          } @else {
            <div class="packs">
              @for (p of w.packs; track p.priceCents) {
                <button type="button" class="glass-card pack" [disabled]="busy()" (click)="topup(p.priceCents)" [attr.data-wallet-pack]="p.priceCents">
                  <strong>{{ 'account.wallet.pacote' | t: { p0: number(p.credits) } }}</strong>
                  @if (p.bonusCredits) { <span class="small bonus">{{ 'account.wallet.bonus' | t: { p0: number(p.bonusCredits) } }}</span> }
                  <span class="small muted">{{ money(p.priceCents) }}</span>
                </button>
              }
            </div>
            <p class="small muted">{{ 'account.wallet.soMaiores' | t }}</p>
            <p class="small muted" data-wallet-terms>{{ 'account.wallet.semValor' | t }}</p>
          }

          <h2>{{ 'account.wallet.precos' | t }}</h2>
          <ul class="prices">
            @for (g of prices(); track g.key) {
              <li class="small"><strong>{{ g.label }}</strong>: {{ 'account.wallet.porSegundo' | t: { p0: number(g.credits) } }}
                · {{ 'account.wallet.porCena' | t: { p0: number(g.credits * 5) } }}</li>
            }
          </ul>

          <h2>{{ 'account.wallet.extrato' | t }}</h2>
          @if (!w.entries.length) {
            <p class="small muted">{{ 'account.wallet.semMovimento' | t }}</p>
          } @else {
            <ul class="entries" data-wallet-entries>
              @for (e of w.entries; track e.id) {
                <li [class.released]="e.status === 'released'" [class.plus]="e.credits > 0" [attr.data-wallet-entry]="e.kind">
                  <span>{{ label(e) }} <span class="muted small">{{ e.createdAt | date: 'short' }}</span></span>
                  <strong>{{ amount(e) }}</strong>
                </li>
              }
            </ul>
          }
        }
      } @else if (!error()) {
        <div class="center"><p-progress-spinner strokeWidth="4" /></div>
      }
    </section>
  `,
  styles: `
    .page { max-width: 640px; margin: 0 auto; padding: 1rem; display: grid; gap: 1rem; }
    .balance { display: grid; gap: .3rem; padding: 1rem; }
    .balance .value { font-size: 2rem; }
    .pix { display: grid; gap: .6rem; padding: 1rem; justify-items: start; }
    .qr { width: 220px; max-width: 100%; background: #fff; border-radius: 12px; padding: 8px; }
    .payload { display: block; width: 100%; word-break: break-all; font-size: .75rem; padding: .5rem;
      border: 1px solid var(--bs-border); border-radius: 8px; }
    .packs { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: .6rem; }
    .pack { display: grid; gap: .2rem; padding: 1rem; min-height: var(--bs-touch); cursor: pointer; text-align: center;
      color: inherit; border: 1px solid var(--bs-border); }
    .pack:disabled { opacity: .6; cursor: default; }
    .bonus { color: var(--bs-success); }
    .prices, .entries { list-style: none; padding: 0; margin: 0; display: grid; gap: .4rem; }
    .entries li { display: flex; justify-content: space-between; gap: .6rem; padding: .5rem 0;
      border-bottom: 1px solid var(--bs-border); }
    .entries li.plus strong { color: var(--bs-success); }
    .entries li.released strong { text-decoration: line-through; color: var(--bs-muted); }
    .center { display: flex; justify-content: center; padding: 2rem; }
  `,
})
export class WalletPageComponent {
  private readonly api = inject(WalletApi);
  private readonly toast = inject(MessageService);

  readonly wallet = signal<WalletView | null>(null);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  /** A recarga aberta na tela (a criada agora ou a última esperando o Pix). */
  readonly open = signal<WalletTopup | null>(null);
  readonly money = brl;
  readonly number = count;
  readonly label = entryLabel;
  readonly amount = entryAmount;
  readonly prices = computed(() => {
    const prices = this.wallet()?.prices;
    return [
      { key: 'final', label: translate('account.wallet.videoFinal'), credits: prices?.videoPerSecond ?? 0 },
      { key: 'draft', label: translate('account.wallet.videoRascunho'), credits: prices?.draftPerSecond ?? 0 },
    ].filter((g) => g.credits > 0);
  });
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      const w = await firstValueFrom(this.api.get());
      this.wallet.set(w);
      if (!this.open() && w.pending.length) {
        this.open.set(w.pending[0]);
        this.schedule();
      }
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.wallet.naoFoiPossivel')));
    }
  }

  async topup(cents: number): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.open.set(await firstValueFrom(this.api.topup(cents)));
      this.schedule();
    } catch (error) {
      this.error.set(problemMessage(error, translate('account.wallet.naoFoiPossivelRecarregar')));
    } finally {
      this.busy.set(false);
    }
  }

  async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.add({ severity: 'success', summary: translate('account.wallet.copiado'), life: 2500 });
    } catch {
      // Sem permissão de copiar: o código está na tela para copiar à mão
    }
  }

  private schedule(): void {
    this.stop();
    this.timer = setTimeout(() => void this.poll(), TOPUP_POLL_MS);
  }

  private async poll(): Promise<void> {
    this.timer = null;
    const current = this.open();
    if (!current || current.status !== 'pending') {
      return;
    }
    try {
      const t = await firstValueFrom(this.api.topupStatus(current.id));
      this.open.set(t);
      if (t.status === 'paid') {
        await this.load();
        return;
      }
      if (t.status !== 'pending') {
        this.open.set(null);
        return;
      }
    } catch {
      // Sem rede agora: tenta de novo
    }
    this.schedule();
  }

  private stop(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
