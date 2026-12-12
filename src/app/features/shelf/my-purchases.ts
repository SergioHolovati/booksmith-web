import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { firstValueFrom } from 'rxjs';

import { problemMessage } from '../../core/api/problem';
import { PurchaseStatus, ShelfPurchase, ShelfSalesApi } from '../../core/api/shelf-sales.api';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';
import { brl } from '../../core/util/money';

/**
 * Minhas compras na Estante (na Biblioteca): o que a pessoa comprou, a fatura em aberto, o reembolso automático
 * (até 7 dias e com pouca leitura; depois, pelo suporte) e o ePub do livro comprado. Some quando não há compras.
 */
@Component({
  selector: 'app-my-purchases',
  imports: [TPipe, DatePipe, RouterLink, ButtonModule],
  template: `
    @if (purchases().length > 0) {
      <section class="purchases" aria-labelledby="purchases-title" data-my-purchases>
        <h2 id="purchases-title">{{ 'shelf.sales.minhasCompras' | t }}</h2>
        <ul>
          @for (p of purchases(); track p.id) {
            <li class="glass-card purchase" [attr.data-purchase]="p.id" [attr.data-purchase-status]="p.status">
              <a [routerLink]="p.chapterNumber ? ['/estante/obra', p.workSlug, p.chapterNumber] : ['/estante/obra', p.workSlug]">
                <strong>{{ p.workTitle }}</strong>
                @if (p.chapterNumber) { · {{ 'shelf.sales.capituloTitulo' | t: { p0: p.chapterNumber, p1: p.chapterTitle } }} }
              </a>
              <small class="muted">{{ money(p.totalCents) }} · {{ statusLabel(p.status) }}
                · {{ (p.paidAt ?? p.createdAt) | date: 'dd/MM/yyyy' }}</small>
              <div class="actions">
                @if (p.status === 'pending' && p.invoiceUrl) {
                  <a class="p-button p-button-sm" [href]="p.invoiceUrl" target="_blank" rel="noopener">{{ 'shelf.sales.pagar' | t }}</a>
                }
                @if (p.status === 'paid' && !p.chapterNumber) {
                  <p-button size="small" [text]="true" icon="pi pi-download" [label]="'shelf.sales.baixarEpub' | t"
                    (onClick)="download(p)" data-purchase-epub />
                }
                @if (p.status === 'paid') {
                  @if (confirming() === p.id) {
                    <span class="small">{{ 'shelf.sales.confirmarReembolso' | t }}</span>
                    <p-button size="small" severity="danger" [label]="'shelf.sales.sim' | t" [loading]="busy()"
                      (onClick)="refund(p)" data-purchase-refund-yes />
                    <p-button size="small" [text]="true" [label]="'shelf.sales.nao' | t" (onClick)="confirming.set(null)" />
                  } @else if (p.refundable) {
                    <p-button size="small" [text]="true" severity="secondary" [label]="'shelf.sales.pedirReembolso' | t"
                      (onClick)="confirming.set(p.id)" data-purchase-refund />
                  } @else {
                    <a class="small" routerLink="/ajuda/contato">{{ 'shelf.sales.reembolsoSuporte' | t }}</a>
                  }
                }
              </div>
            </li>
          }
        </ul>
        @if (error(); as text) { <p class="small error" role="alert">{{ text }}</p> }
      </section>
    }
  `,
  styles: `
    .purchases { margin: 1rem 0 1.5rem; }
    .purchases h2 { font-size: 1.1rem; margin: 0 0 .5rem; }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .5rem; }
    .purchase { display: flex; flex-direction: column; gap: .3rem; padding: .75rem .9rem; }
    .actions { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
    .error { color: var(--bs-danger); }
  `,
})
export class MyPurchasesComponent {
  private readonly api = inject(ShelfSalesApi);

  protected readonly purchases = signal<ShelfPurchase[]>([]);
  protected readonly confirming = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly money = brl;

  protected statusLabel(status: PurchaseStatus): string {
    switch (status) {
      case 'pending': return translate('shelf.sales.statusPendente');
      case 'paid': return translate('shelf.sales.statusPago');
      default: return translate('shelf.sales.statusReembolsado');
    }
  }

  constructor() {
    queueMicrotask(() => void this.load());
  }

  private async load(): Promise<void> {
    try {
      this.purchases.set(await firstValueFrom(this.api.purchases()));
    } catch {
      this.purchases.set([]);
    }
  }

  protected async refund(purchase: ShelfPurchase): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const updated = await firstValueFrom(this.api.refund(purchase.id));
      this.purchases.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
      this.confirming.set(null);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async download(purchase: ShelfPurchase): Promise<void> {
    try {
      const blob = await firstValueFrom(this.api.epub(purchase.workSlug));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${purchase.workSlug}.epub`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      this.error.set(problemMessage(error));
    }
  }
}
